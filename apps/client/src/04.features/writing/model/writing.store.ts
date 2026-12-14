import type { CharacterData } from '@dao-of-ink/data'
import type {
  DrawnStroke,
  RecognitionReason,
  RecognizedMatch,
  RecognizerOptions,
  WritingPracticeMode,
  WritingRecognition,
} from '@dao-of-ink/domain'
import type { WritingWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters, getChapterNumber, strokeData } from '@dao-of-ink/data'
import {
  DEFAULT_RECOGNIZER_OPTIONS,
  evaluateWritingAttempt,
  getDueSrsCharacterIds,
  getWritingInkCost,
  reviewSrsCard,
} from '@dao-of-ink/domain'
import { scheduleFsrsRecall } from '@dao-of-ink/infrastructure'
import WritingWorker from '@dao-of-ink/infrastructure/src/workers/writing-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'

export type WritingOutcomeStatus
  = | 'memory'
    | 'free'
    | 'epiphany'
    | 'wrong-char'
    | 'unknown-char'
    | 'not-found'
    | 'insufficient-ink'

export interface WritingOutcome {
  status: WritingOutcomeStatus
  reason: RecognitionReason | 'insufficient-ink' | 'wrong-char' | 'unknown-char'
  char?: string
  expectedChar?: string
  pinyin?: string
  translation?: string
  score?: number
  tabletsEarned: number
  inkSpent: number
  reputationEarned: number
  nextIntervalDays?: number
  inputStrokeCount: number
  candidates: RecognizedMatch[]
}

export interface WritingDebugEntry {
  id: number
  timestamp: string
  mode: 'create' | 'inspect'
  strokeCount: number
  found: boolean
  reason: RecognitionReason
  char: string | null
  topScore: number | null
  durationMs: number
}

const MAX_DEBUG_HISTORY = 12

function formatTimestamp(date: Date): string {
  return date.toTimeString().slice(0, 8)
}

export const useWritingStore = defineStore('writing', () => {
  const worker = new WritingWorker()
  const inventoryStore = useInventoryStore()
  const onboarding = useOnboardingStore()
  const catalogById = new Map(allCharacters.map(character => [character.id, character]))
  const writableIds = strokeData.map(item => item.id)

  const rpc = createBirpc<WritingWorkerAPI>({}, {
    post: data => worker.postMessage(data),
    on: data => worker.addEventListener('message', e => data(e.data)),
  })

  onScopeDispose(() => {
    rpc.$close()
    worker.terminate()
  })

  const mode = ref<WritingPracticeMode>('srs')
  const activeSrsTargetId = ref<string | null>(null)
  const revealedSrsIds = ref<string[]>([])
  const skippedSrsIds = ref<string[]>([])
  const draftStrokeCount = ref(0)
  const isReviewOpen = ref(false)
  /** Выбранный образец для прописи по трафарету: общий для экрана и подсказок обучения. */
  const freeTargetId = ref<string | null>(null)
  const isRecognizing = ref(false)
  const lastOutcome = ref<WritingOutcome | null>(null)
  const lastRecognition = ref<WritingRecognition | null>(null)
  const lastDurationMs = ref<number | null>(null)
  const debugHistory = ref<WritingDebugEntry[]>([])
  const debugOptions = ref<RecognizerOptions>({ ...DEFAULT_RECOGNIZER_OPTIONS })

  let historySeq = 0
  let practiceSession = 0

  const unlockedStrokes = computed(() => {
    const unlockedIds = new Set(inventoryStore.unlockedCharacters)

    return strokeData.filter(stroke => unlockedIds.has(stroke.id))
  })

  const isSrsExhausted = computed(() => inventoryStore.writingHearts === 0)

  const dueCharacterIds = computed(() => {
    if (!inventoryStore.isLoaded || !onboarding.isMemoryWritingUnlocked)
      return []

    if (isSrsExhausted.value) {
      const targetId = activeSrsTargetId.value

      // Сохранение ошибки может обнулить сердечки до открытия образца.
      return targetId && !skippedSrsIds.value.includes(targetId)
        && (isRecognizing.value || revealedSrsIds.value.includes(targetId))
        ? [targetId]
        : []
    }

    if (onboarding.isFirstRecallPending)
      return ['R-shui']

    return getDueSrsCharacterIds(
      inventoryStore.dailyStudyCharacters,
      writableIds,
      inventoryStore.srsProgress,
      inventoryStore.day,
    ).filter(id => !skippedSrsIds.value.includes(id))
  })

  const reviewContinuation = computed(() => {
    if (onboarding.isFirstRecallPending && !isSrsExhausted.value)
      return { mode: 'srs', label: 'К письму по памяти', text: 'Вспомните 水 по значению и пиньиню.' } as const

    if (inventoryStore.characterLessonOffers.length > 0)
      return { mode: 'shop', label: 'К прилавку', text: 'За новыми знаками загляните к прилавку. Странствующий каллиграф приходит в некоторые дни.' } as const

    if (dueCharacterIds.value.length > 0)
      return { mode: 'srs', label: 'К письму по памяти', text: 'В очереди ещё есть знаки для письма по памяти.' } as const

    return { mode: 'shop', label: 'В Лавку', text: 'В лавке можно обслужить гостей или открыть новый день после смены.' } as const
  })

  const activeSrsCharacter = computed<CharacterData | null>(() => {
    if (!activeSrsTargetId.value)
      return null

    return catalogById.get(activeSrsTargetId.value) ?? null
  })

  const activeSrsCard = computed(() => {
    if (!activeSrsTargetId.value)
      return undefined

    return inventoryStore.srsProgress[activeSrsTargetId.value]
  })

  const isSrsRetry = computed(() => mode.value === 'srs' && activeSrsTargetId.value !== null && revealedSrsIds.value.includes(activeSrsTargetId.value))
  /** Глава идёт от учебных шагов: день остался календарём для SRS и экономики. */
  const chapter = computed(() => inventoryStore.progressionStep?.chapter ?? (inventoryStore.isLoaded ? getChapterNumber(inventoryStore.day) : 1))
  const isGuidedFreeWriting = computed(() => mode.value === 'free'
    && (onboarding.isWritingFreeInk || Boolean(onboarding.guidedTraceTargetId)))
  const currentInkCost = computed(() => getWritingInkCost(
    mode.value,
    isSrsRetry.value,
    isGuidedFreeWriting.value,
    chapter.value,
  ))

  const canAffordInk = computed(() => inventoryStore.ink >= currentInkCost.value)

  watch(() => onboarding.isMemoryWritingUnlocked, (unlocked, wasUnlocked) => {
    if (!unlocked) {
      mode.value = 'free'
      isReviewOpen.value = false
    }
    else if (unlocked && (wasUnlocked === false || onboarding.isFirstRecallPending) && dueCharacterIds.value.length > 0) {
      mode.value = 'srs'
      renewMemoryChallenge()
    }
  }, { immediate: true })

  watch(dueCharacterIds, (dueIds) => {
    if (dueIds.length === 0) {
      activeSrsTargetId.value = null

      return
    }

    if (!activeSrsTargetId.value || !dueIds.includes(activeSrsTargetId.value)) {
      activeSrsTargetId.value = dueIds[0]
    }
  }, { immediate: true })

  watch(() => inventoryStore.day, () => {
    revealedSrsIds.value = []
    skippedSrsIds.value = []
  })

  function pushDebugEntry(entryMode: 'create' | 'inspect', result: WritingRecognition, durationMs: number) {
    historySeq += 1
    const entry: WritingDebugEntry = {
      id: historySeq,
      timestamp: formatTimestamp(new Date()),
      mode: entryMode,
      strokeCount: result.diagnostics.inputStrokeCount,
      found: result.found,
      reason: result.reason,
      char: result.match?.char ?? result.candidates[0]?.char ?? null,
      topScore: result.diagnostics.topScore,
      durationMs,
    }

    debugHistory.value = [entry, ...debugHistory.value].slice(0, MAX_DEBUG_HISTORY)
  }

  function setMode(nextMode: WritingPracticeMode) {
    if (nextMode === 'srs' && !onboarding.isMemoryWritingUnlocked)
      return

    if (mode.value === nextMode)
      return

    mode.value = nextMode

    if (nextMode === 'srs')
      renewMemoryChallenge()
    else
      resetPracticeAttempt()
  }

  function resetPracticeAttempt() {
    practiceSession += 1
    lastOutcome.value = null
  }

  function renewMemoryChallenge() {
    resetPracticeAttempt()
    isReviewOpen.value = false

    const dueIds = dueCharacterIds.value

    if (!activeSrsTargetId.value || !dueIds.includes(activeSrsTargetId.value))
      activeSrsTargetId.value = dueIds[0] ?? null
  }

  function retryFromMemory() {
    const targetId = activeSrsTargetId.value

    if (isRecognizing.value || !isSrsRetry.value || !onboarding.isFirstRecallPending || !targetId)
      return

    revealedSrsIds.value = revealedSrsIds.value.filter(id => id !== targetId)
    resetPracticeAttempt()
  }

  function skipRevealedSrsTarget() {
    const targetId = activeSrsTargetId.value

    if (!targetId || !isSrsRetry.value || (onboarding.isFirstRecallPending && !isSrsExhausted.value) || isRecognizing.value)
      return false

    skippedSrsIds.value = [...skippedSrsIds.value, targetId]
    activeSrsTargetId.value = dueCharacterIds.value[0] ?? null
    resetPracticeAttempt()

    return true
  }

  async function revealUnknownSrsTarget() {
    const targetId = activeSrsTargetId.value

    if (mode.value !== 'srs' || !targetId || isSrsRetry.value || isSrsExhausted.value || isRecognizing.value)
      return false

    isRecognizing.value = true
    const session = practiceSession
    const day = inventoryStore.day

    try {
      const recorded = await inventoryStore.recordWritingOutcome({
        characterId: null,
        tabletsEarned: 0,
        inkCost: 0,
        reputationEarned: 0,
        memoryAttempt: { day, failed: true },
        srsCard: reviewSrsCard(
          inventoryStore.srsProgress[targetId],
          targetId,
          'again',
          day,
          scheduleFsrsRecall,
        ),
      })

      if (!recorded || session !== practiceSession || day !== inventoryStore.day)
        return false

      revealedSrsIds.value = [...revealedSrsIds.value, targetId]

      resetPracticeAttempt()

      return true
    }
    finally {
      isRecognizing.value = false
    }
  }

  async function inspect(strokes: DrawnStroke[], options?: Partial<RecognizerOptions>, recordHistory = false): Promise<WritingRecognition> {
    const startedAt = performance.now()
    const mergedOptions: Partial<RecognizerOptions> = { ...debugOptions.value, ...options }
    const result = await rpc.recognize(strokes, mergedOptions)
    const durationMs = Math.round((performance.now() - startedAt) * 10) / 10

    lastRecognition.value = result
    lastDurationMs.value = durationMs

    if (recordHistory)
      pushDebugEntry('inspect', result, durationMs)

    return result
  }

  async function recognize(strokes: DrawnStroke[], freeTargetId: string | null = null, options?: Partial<RecognizerOptions>): Promise<WritingOutcome | null> {
    if (isRecognizing.value || (isSrsRetry.value && onboarding.isFirstRecallPending && !isSrsExhausted.value))
      return null

    isRecognizing.value = true

    const practiceMode = mode.value
    const session = practiceSession

    function publishOutcome(outcome: WritingOutcome) {
      if (session !== practiceSession)
        return null

      lastOutcome.value = outcome

      return outcome
    }

    try {
      await inventoryStore.load()

      if (session !== practiceSession)
        return null

      const targetId = practiceMode === 'srs' ? activeSrsTargetId.value : freeTargetId

      if (practiceMode === 'srs' && (!targetId || (isSrsExhausted.value && !isSrsRetry.value)))
        return null

      const day = inventoryStore.day
      const guidedTarget = onboarding.isWritingFreeInk ? 'R-shui' : onboarding.guidedTraceTargetId
      const waiveInk = practiceMode === 'free' && guidedTarget === targetId && targetId !== null

      if (practiceMode === 'free' && guidedTarget && !waiveInk)
        return null

      const usedEpiphany = isSrsRetry.value
      const requiredInk = getWritingInkCost(
        practiceMode,
        usedEpiphany,
        waiveInk,
        chapter.value,
      )

      if (inventoryStore.ink < requiredInk) {
        return publishOutcome({
          status: 'insufficient-ink',
          reason: 'insufficient-ink',
          tabletsEarned: 0,
          inkSpent: 0,
          reputationEarned: 0,
          inputStrokeCount: strokes.length,
          candidates: [],
        })
      }

      const startedAt = performance.now()
      const mergedOptions: Partial<RecognizerOptions> = { ...debugOptions.value, ...options }
      const unlockedIds = [...inventoryStore.unlockedCharacters]
      const result = await rpc.recognize(strokes, mergedOptions, { unlockedIds, targetId: targetId ?? undefined })
      const durationMs = Math.round((performance.now() - startedAt) * 10) / 10

      lastRecognition.value = result
      lastDurationMs.value = durationMs
      pushDebugEntry('create', result, durationMs)

      if (session !== practiceSession)
        return null

      if (day !== inventoryStore.day)
        return null

      const recognizedId = result.found && result.match ? result.match.id : null
      const evaluation = evaluateWritingAttempt({
        mode: practiceMode,
        chapter: chapter.value,
        targetCharacterId: targetId,
        recognizedCharacterId: recognizedId,
        usedEpiphany,
        currentInk: inventoryStore.ink,
        knownCharacterIds: unlockedIds,
        waiveInk,
      })

      const recognitionUncertain = result.reason === 'ambiguous' || result.reason === 'empty-input'
      const srsCard = !recognitionUncertain && evaluation.srsQuality && targetId
        ? reviewSrsCard(
            inventoryStore.srsProgress[targetId],
            targetId,
            evaluation.srsQuality,
            day,
            scheduleFsrsRecall,
          )
        : null

      const tabletsEarned = waiveInk && evaluation.accepted
        ? onboarding.guidedTraceTablets
        : evaluation.tabletsEarned
      const recorded = evaluation.kind !== 'insufficient-ink' && await inventoryStore.recordWritingOutcome({
        characterId: evaluation.rewardedCharacterId,
        tabletsEarned,
        inkCost: evaluation.inkCost,
        reputationEarned: evaluation.reputationEarned,
        srsCard,
        memoryAttempt: practiceMode === 'srs' && !(usedEpiphany && isSrsExhausted.value)
          ? { day, failed: !evaluation.accepted && !recognitionUncertain }
          : undefined,
        learningAction: evaluation.accepted
          ? (evaluation.kind === 'memory' ? 'recall' : 'trace')
          : undefined,
      })

      if (!recorded) {
        return publishOutcome({
          status: 'insufficient-ink',
          reason: 'insufficient-ink',
          tabletsEarned: 0,
          inkSpent: 0,
          reputationEarned: 0,
          inputStrokeCount: result.diagnostics.inputStrokeCount,
          candidates: [],
        })
      }

      const expectedInfo = targetId ? catalogById.get(targetId) : undefined

      if (!evaluation.accepted) {
        if (srsCard && targetId && session === practiceSession && day === inventoryStore.day)
          revealedSrsIds.value = [...revealedSrsIds.value, targetId]

        const unlockedSet = new Set(inventoryStore.unlockedCharacters)
        const visibleCandidates = result.candidates.filter(candidate => unlockedSet.has(candidate.id))

        if (evaluation.kind === 'unknown-char') {
          return publishOutcome({
            status: 'unknown-char',
            reason: 'unknown-char',
            expectedChar: expectedInfo?.char,
            tabletsEarned: 0,
            inkSpent: evaluation.inkCost,
            reputationEarned: 0,
            inputStrokeCount: result.diagnostics.inputStrokeCount,
            candidates: [],
          })
        }

        const isRecognizedKnown = Boolean(recognizedId && unlockedSet.has(recognizedId))
        const recognizedInfo = isRecognizedKnown && recognizedId ? catalogById.get(recognizedId) : undefined
        const status: WritingOutcomeStatus = evaluation.kind === 'wrong-char' ? 'wrong-char' : 'not-found'

        return publishOutcome({
          status,
          reason: status === 'wrong-char' ? 'wrong-char' : result.reason,
          char: recognizedInfo?.char,
          expectedChar: expectedInfo?.char,
          translation: recognizedInfo?.translation,
          tabletsEarned: 0,
          inkSpent: evaluation.inkCost,
          reputationEarned: 0,
          inputStrokeCount: result.diagnostics.inputStrokeCount,
          candidates: visibleCandidates,
        })
      }

      if (practiceMode === 'srs' && isSrsExhausted.value && activeSrsTargetId.value === targetId && day === inventoryStore.day)
        activeSrsTargetId.value = null

      if (evaluation.kind === 'memory')
        void onboarding.markHintSeen('writing-memory')

      const rewardedInfo = evaluation.rewardedCharacterId ? catalogById.get(evaluation.rewardedCharacterId) : undefined

      return publishOutcome({
        status: usedEpiphany ? 'epiphany' : evaluation.kind === 'memory' ? 'memory' : 'free',
        reason: result.reason,
        char: rewardedInfo?.char ?? result.match?.char,
        pinyin: rewardedInfo?.pinyin,
        translation: rewardedInfo?.translation,
        score: result.match?.score,
        tabletsEarned,
        inkSpent: evaluation.inkCost,
        reputationEarned: evaluation.reputationEarned,
        nextIntervalDays: srsCard?.intervalDays,
        inputStrokeCount: result.diagnostics.inputStrokeCount,
        candidates: result.candidates,
      })
    }
    finally {
      isRecognizing.value = false
    }
  }

  function setFreeTarget(id: string | null) {
    freeTargetId.value = id
  }

  function resetDebugOptions() {
    debugOptions.value = { ...DEFAULT_RECOGNIZER_OPTIONS }
  }

  function clearDebugHistory() {
    debugHistory.value = []
  }

  function clearOutcome() {
    lastOutcome.value = null
  }

  function resetSession() {
    resetPracticeAttempt()
    isReviewOpen.value = false
    revealedSrsIds.value = []
    skippedSrsIds.value = []
    mode.value = onboarding.isMemoryWritingUnlocked ? 'srs' : 'free'
    activeSrsTargetId.value = dueCharacterIds.value[0] ?? null
  }

  return {
    mode,
    activeSrsTargetId,
    activeSrsCharacter,
    activeSrsCard,
    draftStrokeCount,
    isReviewOpen,
    freeTargetId,
    dueCharacterIds,
    reviewContinuation,
    unlockedStrokes,
    isSrsRetry,
    currentInkCost,
    isGuidedFreeWriting,
    canAffordInk,
    isRecognizing,
    lastOutcome,
    lastRecognition,
    lastDurationMs,
    debugHistory,
    debugOptions,
    setMode,
    renewMemoryChallenge,
    isSrsExhausted,
    retryFromMemory,
    skipRevealedSrsTarget,
    revealUnknownSrsTarget,
    inspect,
    recognize,
    setFreeTarget,
    resetDebugOptions,
    clearDebugHistory,
    clearOutcome,
    resetSession,
  }
})
