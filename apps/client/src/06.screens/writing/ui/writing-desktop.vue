<script setup lang="ts">
import type { DrawnStroke, WritingPracticeMode } from '@dao-of-ink/domain'
import type { WorkbenchDrawerSide } from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import type { WritingDebugBridge } from '~/04.features/dev-tools/model/dev-tools.store'
import { allCharacters } from '@dao-of-ink/data'
import { getSrsMasteryLabel, mediansToScreenStrokes } from '@dao-of-ink/domain'
import { storeToRefs } from 'pinia'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import KitWorkbenchLayout from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useStrokeProfiles } from '~/02.shared/lib/stroke-profiles'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useDevToolsStore } from '~/04.features/dev-tools/model/dev-tools.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useInkCanvas } from '~/04.features/writing/lib/use-ink-canvas'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import WritingActionBar from './writing-action-bar.vue'
import WritingBackground from './writing-background.vue'
import WritingChallengeBanner from './writing-challenge-banner.vue'
import WritingCompendium from './writing-compendium.vue'
import WritingHearts from './writing-hearts.vue'
import WritingInkGauge from './writing-ink-gauge.vue'
import WritingPromptBar from './writing-prompt-bar.vue'
import WritingReview from './writing-review.vue'

const uiStore = useUiStore()
const devToolsStore = useDevToolsStore()
const inventoryStore = useInventoryStore()
const onboarding = useOnboardingStore()
const writingStore = useWritingStore()
const vfx = useVfx()
const { profiles: strokeProfiles, loadStrokeProfiles } = useStrokeProfiles()
const { isCompact, isShortLandscape, isNarrow } = useViewportLayout()
const {
  containerRef,
  canvasRef,
  canvasSize,
  dpr,
  strokes,
  isDrawing,
  showGrid,
  showGuide,
  guideStrokes,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  undo,
  clear,
  loadStrokes,
} = useInkCanvas({
  onBrushMove: (brush) => {
    if (uiStore.currentScreen !== 'writing')
      return

    if (brush.isEnd || Math.hypot(brush.vx, brush.vy) > 90) {
      vfx.calligraphyStroke({
        x: brush.clientX,
        y: brush.clientY,
        vx: brush.vx,
        vy: brush.vy,
        isEnd: brush.isEnd,
      })
    }
  },
})

const { isReviewOpen } = storeToRefs(writingStore)
const activeDrawer = ref<WorkbenchDrawerSide>(null)
const frameFeedback = ref<'idle' | 'success' | 'miss'>('idle')
const outcomeTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const feedbackTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const catalogById = new Map(allCharacters.map(item => [item.id, item]))
const debugBridge: WritingDebugBridge = {
  getStrokes: () => serializeStrokes(),
  getCanvasSize: () => canvasSize.value,
  getDpr: () => dpr.value,
  getSelectedCharacterId: getActiveGuideCharacterId,
  runInspect,
  injectStrokes: handleInjectStrokes,
}

/** Выбранный образец живёт в сторовом состоянии: его же читают подсказки обучения. */
const selectedCharacterId = computed<string | null>({
  get: () => writingStore.freeTargetId,
  set: id => writingStore.setFreeTarget(id),
})
const totalMeaningReviewsCount = computed(() =>
  inventoryStore.overdueMeaningReviewIds.length + inventoryStore.dueWordReviewIds.length)
const hasMeaningReviews = computed(() => totalMeaningReviewsCount.value > 0)
const isSrsMode = computed(() => writingStore.mode === 'srs')
const isPracticeMode = computed(() => writingStore.mode === 'practice')
const isSplitDrawer = computed(() => isCompact.value && !isNarrow.value && !isShortLandscape.value)
const mainContainerClass = computed(() => {
  if (isShortLandscape.value)
    return 'max-w-none'

  if (isCompact.value)
    return 'max-w-[36rem]'

  return isReviewOpen.value ? 'max-w-[34rem]' : 'max-w-[28rem]'
})
const isWritingDebugActive = computed(() => {
  return import.meta.env.DEV && devToolsStore.isOpen && devToolsStore.activeSection === 'writing-debug'
})
const isGuidedRetry = computed(() => onboarding.isFirstRecallPending && writingStore.isSrsRetry && !writingStore.isSrsExhausted)
const srsCharacter = computed(() => writingStore.activeSrsCharacter)
const isCanvasLocked = computed(() => {
  if (writingStore.lastRushResult || writingStore.examCompletedResult)
    return true

  return !writingStore.hasActiveChallenge && isSrsMode.value && writingStore.isSrsExhausted && !srsCharacter.value
})
const srsMasteryLabel = computed(() => getSrsMasteryLabel(writingStore.activeSrsCard))
const selectedFreeCharacter = computed(() => {
  const id = selectedCharacterId.value

  if (!id || !writingStore.unlockedStrokes.some(stroke => stroke.id === id))
    return null

  return catalogById.get(id) ?? null
})
const activeGuideCharacterId = computed(() => {
  if (writingStore.hasActiveChallenge)
    return null

  return isSrsMode.value
    ? writingStore.isSrsRetry ? writingStore.activeSrsTargetId : null
    : selectedFreeCharacter.value?.id ?? null
})
const hasMatchingStrokeCount = computed(() => {
  if (strokes.value.length === 0)
    return true

  const tolerance = writingStore.debugOptions.strokeTolerance

  return writingStore.unlockedStrokes.some(item => Math.abs(item.medians.length - strokes.value.length) <= tolerance)
})
const isSuccessOutcome = computed(() => {
  const status = writingStore.lastOutcome?.status

  return status === 'memory' || status === 'epiphany' || status === 'free' || status === 'practice'
})
const outcomeFailureMessage = computed(() => {
  const outcome = writingStore.lastOutcome

  if (!outcome || isSuccessOutcome.value)
    return ''

  const inkSuffix = outcome.inkSpent > 0 ? ` (−${outcome.inkSpent} туши)` : ''

  if (outcome.status === 'insufficient-ink') {
    const refill = hasMeaningReviews.value ? 'Пройдите карточки в «Повторении».' : 'Запас пополнится на рассвете.'

    return `Недостаточно туши (нужно ${writingStore.currentInkCost}). ${refill}`
  }

  if (isSrsMode.value && writingStore.isSrsExhausted && !writingStore.isSrsRetry)
    return 'Сердечки закончились. Практика по памяти продолжится на рассвете.'

  if (isGuidedRetry.value)
    return 'Посмотрите на образец и попробуйте снова по памяти.'

  if (writingStore.isSrsRetry)
    return 'Перепишите знак по трафарету.'

  if (outcome.status === 'unknown-char')
    return `Этот знак ещё не открыт — изучайте новые знаки в Свитках и Книге Дао${inkSuffix}.`

  if (outcome.status === 'wrong-char') {
    const drawn = outcome.char ? `«${outcome.char}»` : 'другой знак'

    return `Получился ${drawn}, но нужен другой иероглиф${inkSuffix}.`
  }

  if (outcome.reason === 'no-stroke-count-match')
    return `Среди открытых знаков нет варианта из ${outcome.inputStrokeCount} черт${inkSuffix}.`

  if (outcome.reason === 'ambiguous' && outcome.candidates.length >= 2)
    return `Неоднозначно: похоже на ${outcome.candidates[0].char} и ${outcome.candidates[1].char}. Уточните пропорции.`

  if (outcome.candidates[0])
    return `Ближайший кандидат: ${outcome.candidates[0].char} (${Math.round(outcome.candidates[0].score * 100)}%). Выведите черты точнее.`

  return 'Не удалось распознать иероглиф. Попробуйте вывести черты точнее.'
})
const canSubmitCanvas = computed(() => {
  if (strokes.value.length === 0 || writingStore.isRecognizing || isDrawing.value)
    return false

  if (writingStore.hasActiveChallenge)
    return !writingStore.lastRushResult && !writingStore.examCompletedResult

  if (isSrsMode.value && (!srsCharacter.value || isGuidedRetry.value))
    return false

  return writingStore.canAffordInk
})

watch(() => uiStore.currentScreen, (screen, previousScreen) => {
  if (screen === 'writing')
    inventoryStore.refreshSrsClock()

  if (previousScreen === 'writing' && screen !== 'writing' && isSrsMode.value) {
    writingStore.renewMemoryChallenge()
    resetPracticeCanvas()
  }
}, { flush: 'sync' })
watch(() => writingStore.lastOutcome, (outcome) => {
  clearTimeout(outcomeTimer.value)

  if (outcome) {
    outcomeTimer.value = setTimeout(() => writingStore.clearOutcome(), 6500)
  }
})
watch(isSrsMode, (srs) => {
  if (srs && activeDrawer.value === 'right')
    activeDrawer.value = null
})
watch(() => writingStore.hasActiveChallenge, (active) => {
  if (active) {
    activeDrawer.value = null
    showGuide.value = false
    resetPracticeCanvas()
  }
})
watch(() => writingStore.examStepIndex, () => {
  if (writingStore.activeExam)
    resetPracticeCanvas()
})
watch(selectedFreeCharacter, (character) => {
  if (!character)
    selectedCharacterId.value = null
})
watch([
  () => onboarding.isWritingFreeInk,
  () => uiStore.currentScreen,
  () => onboarding.hasSeenHint('ch0-writing-panel'),
], ([isWritingFreeInk, screen, panelExplained]) => {
  if (isWritingFreeInk && screen === 'writing' && !writingStore.freeTargetId)
    activeDrawer.value = panelExplained ? null : 'right'
}, { immediate: true })
watch([() => onboarding.guidedTraceTargetId, () => uiStore.currentScreen], ([id, screen]) => {
  if (id && screen === 'writing') {
    writingStore.setMode('free')
    handleSelectCharacter(id)
    resetPracticeCanvas()
  }
}, { immediate: true })
watch([activeGuideCharacterId, strokeProfiles], ([id]) => {
  const entry = id ? strokeProfiles.value.find(item => item.id === id) : undefined
  guideStrokes.value = entry ? mediansToScreenStrokes(entry.medians) : null

  if (isSrsMode.value)
    showGuide.value = writingStore.isSrsRetry
}, { immediate: true })
watch([() => uiStore.currentScreen, () => uiStore.writingTargetId], ([screen, target]) => {
  if (screen !== 'writing' || !target)
    return

  handleSelectCharacter(uiStore.takeWritingTarget())
}, { immediate: true })
watch([() => strokes.value.length, isWritingDebugActive], ([count, active]) => {
  writingStore.draftStrokeCount = count

  if (active && devToolsStore.liveInspect && count > 0)
    void runInspect(false)
}, { immediate: true })

function getActiveGuideCharacterId(): string | null {
  return activeGuideCharacterId.value
}
function serializeStrokes(): DrawnStroke[] {
  return strokes.value.map(stroke => stroke.map(p => ({ x: p.x, y: p.y })))
}
async function runInspect(recordHistory = true) {
  const plain = serializeStrokes()

  if (plain.length === 0)
    return

  await writingStore.inspect(plain, undefined, recordHistory)
}
function triggerFrameFeedback(state: 'success' | 'miss', duration: number) {
  frameFeedback.value = state
  clearTimeout(feedbackTimer.value)
  feedbackTimer.value = setTimeout(() => {
    frameFeedback.value = 'idle'
  }, duration)
}
function handlePointerDown(e: PointerEvent) {
  if (isCanvasLocked.value || writingStore.isRecognizing)
    return

  writingStore.clearOutcome()
  onPointerDown(e)
}
function handleUndo() {
  if (strokes.value.length === 0)
    return

  undo()
  playUiSound('remove')

  const center = getElementCenter(containerRef.value)

  if (center) {
    vfx.inkMist({
      x: center.x,
      y: center.y,
      radius: 42,
      tone: 'ink',
    })
  }
}
function handleClear() {
  if (strokes.value.length === 0)
    return

  clear()
  writingStore.clearOutcome()
  playUiSound('remove')

  const center = getElementCenter(containerRef.value)

  if (center) {
    vfx.inkMist({
      x: center.x,
      y: center.y,
      radius: 74,
      tone: 'ink',
    })
  }
}
function openReview() {
  activeDrawer.value = null
  writingStore.clearOutcome()
  isReviewOpen.value = true
  playUiSound('select')
}
function continueAfterReview() {
  const { mode } = writingStore.reviewContinuation

  if (mode === 'shop') {
    isReviewOpen.value = false
    goToShop()

    return
  }

  handleModeChange(mode)
}
function handleModeChange(nextMode: WritingPracticeMode) {
  isReviewOpen.value = false

  if (writingStore.mode === nextMode)
    return

  writingStore.setMode(nextMode)
  resetPracticeCanvas()
  playUiSound('select')
}
async function handleDontKnow() {
  if (!await writingStore.revealUnknownSrsTarget())
    return

  resetPracticeCanvas()
  playUiSound('remove')
}
function handleSkipSrsTarget() {
  if (!writingStore.skipRevealedSrsTarget())
    return

  resetPracticeCanvas()
  playUiSound('select')
}
function handleRetryMemory() {
  writingStore.retryFromMemory()
  resetPracticeCanvas()
  playUiSound('select')
}
function resetPracticeCanvas() {
  clearTimeout(feedbackTimer.value)
  frameFeedback.value = 'idle'
  clear()
}
function handleSelectCharacter(id: string | null) {
  if (onboarding.guidedTraceTargetId && id !== onboarding.guidedTraceTargetId)
    return

  if (id)
    isReviewOpen.value = false

  if (id && isSrsMode.value) {
    writingStore.setMode('free')
    resetPracticeCanvas()
  }

  selectedCharacterId.value = id

  if (id) {
    showGuide.value = true
    activeDrawer.value = null
    playUiSound('select')
  }
}
function handleInjectStrokes(nextStrokes: DrawnStroke[]) {
  writingStore.clearOutcome()
  loadStrokes(nextStrokes)
  void runInspect(true)
}
function toggleCompendium() {
  activeDrawer.value = activeDrawer.value === 'right' ? null : 'right'
}
function goToShop() {
  playUiSound('select')
  uiStore.setScreen('shop')
}
async function create() {
  if (!canSubmitCanvas.value)
    return

  const center = getElementCenter(containerRef.value)

  // Активный срочный заказ («Спешка vs. Качество»)
  if (writingStore.activeRushOrder) {
    const result = await writingStore.submitUrgentOrderStrokes(serializeStrokes())

    if (!result)
      return

    if (result.passed) {
      playUiSound('place')
      triggerFrameFeedback('success', 720)

      if (center) {
        vfx.calligraphyComplete({
          x: center.x,
          y: center.y,
          char: writingStore.activeRushOrder.targetChar,
          label: `+${result.copperReward} меди · ×2`,
        })
      }
    }
    else {
      playUiSound('remove')
      triggerFrameFeedback('miss', 520)

      if (center) {
        vfx.inkMist({
          x: center.x,
          y: center.y,
          radius: 82,
          tone: 'crimson',
        })
      }
    }

    clear()

    return
  }

  // Активный экзамен гильдии каллиграфов (строгий порядок и направление черт)
  if (writingStore.activeExam) {
    const examChar = writingStore.activeExamCharacter
    const evaluation = await writingStore.submitExamStrokes(serializeStrokes())

    if (!evaluation)
      return

    if (evaluation.passed) {
      playUiSound('place')
      triggerFrameFeedback('success', 720)

      if (center && examChar) {
        vfx.calligraphyComplete({
          x: center.x,
          y: center.y,
          char: examChar.char,
          label: writingStore.examCompletedResult ? 'Печать Мастера 印' : 'Верный порядок!',
          scorePercent: Math.round(evaluation.score * 100),
        })
      }
    }
    else {
      playUiSound('remove')
      triggerFrameFeedback('miss', 460)

      if (center) {
        vfx.inkMist({
          x: center.x,
          y: center.y,
          radius: 64,
          tone: 'crimson',
        })
      }
    }

    clear()

    return
  }

  const outcome = await writingStore.recognize(serializeStrokes(), activeGuideCharacterId.value)

  if (!outcome)
    return

  if (outcome.status === 'memory' || outcome.status === 'epiphany' || outcome.status === 'free' || outcome.status === 'practice') {
    playUiSound('place')
    triggerFrameFeedback('success', 720)

    if (center && outcome.char) {
      const target = getElementCenter(`[data-compendium-char="${outcome.char}"]`)
        ?? getElementCenter('[data-writing-compendium]')
        ?? getElementCenter('.writing-top-pill')

      const repPart = outcome.reputationEarned > 0 ? ` · +${outcome.reputationEarned} Дао` : ''
      const label = outcome.status === 'practice' ? 'Тренировка' : `+${outcome.tabletsEarned} табл.${repPart}`

      vfx.calligraphyComplete({
        x: center.x,
        y: center.y,
        char: outcome.char,
        label,
        scorePercent: outcome.score !== undefined ? Math.round(outcome.score * 100) : undefined,
        target,
      })
    }

    clear()
  }
  else {
    playUiSound('remove')
    triggerFrameFeedback('miss', 420)

    if (isSrsMode.value && outcome.status !== 'insufficient-ink')
      clear()

    if (center) {
      vfx.inkMist({
        x: center.x,
        y: center.y,
        radius: 64,
        tone: 'crimson',
      })
    }
  }
}
function handleKeydown(event: KeyboardEvent) {
  if (uiStore.currentScreen !== 'writing' || event.defaultPrevented)
    return

  if (isReviewOpen.value) {
    if (event.key === 'Escape')
      handleModeChange(writingStore.mode)

    return
  }

  const target = event.target

  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)
    return

  if (import.meta.env.DEV && event.key === 'F9' && !event.repeat) {
    event.preventDefault()
    devToolsStore.toggleSection('writing-debug')

    return
  }

  if (event.key === 'Escape' && activeDrawer.value) {
    event.preventDefault()
    activeDrawer.value = null

    return
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
    event.preventDefault()
    handleUndo()

    return
  }

  if (event.key === 'Enter' && !event.repeat && !(target instanceof HTMLButtonElement)) {
    event.preventDefault()
    void create()

    return
  }

  if (event.key === 'Escape' && !event.repeat) {
    event.preventDefault()
    handleClear()
  }
}

void loadStrokeProfiles()

onMounted(() => {
  if (import.meta.env.DEV)
    devToolsStore.registerWritingDebug(debugBridge)

  window.addEventListener('keydown', handleKeydown)
})
onBeforeUnmount(() => {
  clearTimeout(outcomeTimer.value)
  clearTimeout(feedbackTimer.value)

  if (import.meta.env.DEV)
    devToolsStore.unregisterWritingDebug(debugBridge)

  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <KitWorkbenchLayout
    v-model:active-drawer="activeDrawer"
    :compact="isCompact"
    :docked-right="isShortLandscape"
    :split-drawer="isSplitDrawer"
    :main-class="mainContainerClass"
    drawer-backdrop-label="Закрыть прописи"
    class="writing-desktop bg-[#07152e] text-stone-200"
  >
    <template #backdrop>
      <WritingBackground />
    </template>

    <template #header>
      <div class="flex flex-col items-center gap-1.5">
        <KitSectionHeader
          v-if="!isShortLandscape"
          seal="书"
          title="Каллиграфия"
          :subtitle="isReviewOpen
            ? 'Вспоминайте значения, пиньинь и тоны изученных знаков и слов'
            : isSrsMode
              ? 'Утренняя практика по памяти — закрепляйте знаки за повышенную награду'
              : isPracticeMode
                ? 'Бесплатная пропись без траты туши и выдачи табличек'
                : 'Свободное письмо тушью и прописи для пополнения полок'"
          placement="flow"
        />

        <div
          v-if="!writingStore.hasActiveChallenge"
          class="inline-flex rounded-full border border-amber-200/20 bg-[#211b14]/92 p-0.5 shadow-lg backdrop-blur"
          role="group"
          aria-label="Режим каллиграфии"
        >
          <button
            v-if="onboarding.isMemoryWritingUnlocked"
            type="button"
            data-coach="writing-mode-memory"
            :aria-pressed="isSrsMode && !isReviewOpen"
            class="writing-mode-toggle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
            :class="isSrsMode && !isReviewOpen ? 'bg-amber-400/24 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
            @click="handleModeChange('srs')"
          >
            <span
              class="i-mdi-brain text-sm"
              :class="isSrsMode && !isReviewOpen ? 'text-amber-300' : 'text-stone-400'"
              aria-hidden="true"
            />
            <span>Память</span>
            <span
              v-if="writingStore.dueCharacterIds.length > 0"
              class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400/28 px-1 font-mono text-[10px] font-bold leading-none text-amber-100"
            >
              {{ writingStore.dueCharacterIds.length }}
            </span>
          </button>

          <button
            type="button"
            :aria-pressed="(writingStore.mode === 'free' || isPracticeMode) && !isReviewOpen"
            class="writing-mode-toggle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
            :class="(writingStore.mode === 'free' || isPracticeMode) && !isReviewOpen ? 'bg-amber-400/24 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
            data-coach="writing-mode-free"
            @click="handleModeChange('free')"
          >
            <span
              class="i-mdi-brush-variant text-sm"
              :class="(writingStore.mode === 'free' || isPracticeMode) && !isReviewOpen ? 'text-amber-300' : 'text-stone-400'"
              aria-hidden="true"
            />
            <span>Свободно</span>
          </button>
          <button
            v-if="onboarding.isMemoryWritingUnlocked"
            type="button"
            data-coach="writing-mode-review"
            :aria-pressed="isReviewOpen"
            class="writing-mode-toggle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-amber-300"
            :class="isReviewOpen ? 'bg-amber-400/24 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
            @click="openReview"
          >
            <span class="i-mdi-cards-outline text-sm" aria-hidden="true" />
            <span>Повторение</span>
            <span
              v-if="hasMeaningReviews"
              class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-400/25 px-1 font-mono text-[10px] font-bold leading-none text-sky-100"
              :aria-label="`Карточек на сегодня: ${totalMeaningReviewsCount}`"
            >
              {{ totalMeaningReviewsCount }}
            </span>
          </button>
        </div>
      </div>
    </template>

    <template #actions>
      <button
        v-if="isCompact && !isSrsMode && !isShortLandscape && !isReviewOpen"
        type="button"
        class="writing-top-pill inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur transition-colors"
        :class="activeDrawer === 'right'
          ? 'border-amber-300/65 bg-amber-400/22 text-amber-50'
          : 'border-amber-200/20 bg-[#211b14]/90 text-amber-100 hover:border-amber-200/45'"
        :aria-expanded="activeDrawer === 'right'"
        data-coach="writing-compendium-toggle"
        aria-controls="writing-compendium-panel"
        @click="toggleCompendium"
      >
        <span class="i-mdi-book-open-variant text-sm text-amber-300" aria-hidden="true" />
        <span>Прописи</span>
      </button>
    </template>

    <template v-if="!isReviewOpen" #docked-left>
      <div class="mr-5 flex items-center gap-2.5">
        <!-- В мобильном ландшафте туша стоит рядом с инструментами, чтобы холст занял всю ширину центра -->
        <WritingInkGauge
          v-if="isShortLandscape"
          data-coach="writing-ink"
          class="relative"
          :unlimited="writingStore.isGuidedFreeWriting"
          :ink="inventoryStore.ink"
          :capacity="inventoryStore.inkCapacity"
        />

        <div
          class="writing-side-rail inline-flex flex-col items-center gap-1 rounded-2xl border border-amber-200/18 bg-[#18130e]/84 p-1.5 shadow-[0_12px_30px_rgba(3,8,20,0.45)] backdrop-blur-md"
          role="toolbar"
          aria-orientation="vertical"
          aria-label="Инструменты холста"
        >
          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-stone-200 transition-all hover:border-amber-200/25 hover:bg-white/6 hover:text-amber-100 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
            aria-label="Назад"
            aria-keyshortcuts="Control+Z Meta+Z"
            :disabled="strokes.length === 0"
            @click="handleUndo"
          >
            <span class="i-mdi-undo text-base" aria-hidden="true" />
          </button>

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-stone-200 transition-all hover:border-rose-400/35 hover:bg-rose-950/40 hover:text-rose-200 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
            aria-label="Стереть"
            aria-keyshortcuts="Escape"
            :disabled="strokes.length === 0"
            @click="handleClear"
          >
            <span class="i-mdi-eraser text-base" aria-hidden="true" />
          </button>

          <span class="my-0.5 h-px w-5 bg-white/10" aria-hidden="true" />

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-all active:scale-95"
            :class="showGrid
              ? 'border-amber-300/35 bg-amber-400/18 text-amber-100'
              : 'border-transparent text-stone-400 hover:bg-white/6 hover:text-stone-200'"
            aria-label="Сетка"
            :aria-pressed="showGrid"
            @click="showGrid = !showGrid"
          >
            <span class="i-mdi-grid text-base" aria-hidden="true" />
          </button>

          <button
            v-if="!isSrsMode && Boolean(activeGuideCharacterId)"
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-all active:scale-95"
            :class="showGuide
              ? 'border-amber-300/35 bg-amber-400/18 text-amber-100'
              : 'border-transparent text-stone-400 hover:bg-white/6 hover:text-stone-200'"
            aria-label="Трафарет"
            :aria-pressed="showGuide"
            @click="showGuide = !showGuide"
          >
            <span
              class="text-base"
              :class="showGuide ? 'i-mdi-eye-outline' : 'i-mdi-eye-off-outline'"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </template>

    <div
      class="relative grid h-full min-h-0 w-full grid-rows-[minmax(0,1fr)] items-center"
      :class="isCompact && !isShortLandscape
        ? 'grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] gap-x-2 sm:grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] sm:gap-x-4'
        : 'grid-cols-[minmax(0,1fr)]'"
    >
      <WritingInkGauge
        v-if="!isShortLandscape"
        data-coach="writing-ink"
        :unlimited="writingStore.isGuidedFreeWriting"
        :ink="inventoryStore.ink"
        :capacity="inventoryStore.inkCapacity"
        :class="isCompact ? 'relative col-start-1 row-start-1' : 'absolute right-full top-1/2 mr-4 -translate-y-1/2'"
      />
      <WritingReview
        v-if="isReviewOpen"
        class="row-start-1"
        :class="isCompact && !isShortLandscape ? 'col-start-2' : 'col-start-1'"
        :continue-label="writingStore.reviewContinuation.label"
        @continue="continueAfterReview"
      />
      <section
        v-show="!isReviewOpen"
        aria-label="Стол каллиграфии"
        class="writing-desk row-start-1 grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)] justify-items-center gap-y-3 sm:gap-y-3.5"
        :class="[isCompact && !isShortLandscape ? 'col-start-2' : 'col-start-1', { 'is-docked-landscape': isShortLandscape, 'has-hearts': isSrsMode }]"
      >
        <!-- Compact Floating Prompt / Mode Context (hidden in mobile landscape where it lives in right dock) -->
        <div v-if="!isShortLandscape" class="pointer-events-auto row-start-1 w-full max-w-[28rem] self-end">
          <WritingChallengeBanner v-if="writingStore.hasActiveChallenge" />
          <template v-else>
            <WritingHearts
              v-if="isSrsMode"
              :hearts="inventoryStore.writingHearts"
              :visible="uiStore.currentScreen === 'writing' && !isReviewOpen"
              class="mb-3"
            />
            <div class="flex items-stretch gap-2">
              <WritingPromptBar
                class="min-w-0 flex-1"
                :is-srs-mode="isSrsMode"
                :is-practice-mode="isPracticeMode"
                :is-shift-bonus="writingStore.isShiftBonusMode"
                :shift-bonus-count="writingStore.shiftBonusCharacterIds.length"
                :srs-character="srsCharacter"
                :is-srs-retry="writingStore.isSrsRetry"
                :is-guided-retry="isGuidedRetry"
                :has-next-srs-character="writingStore.dueCharacterIds.length > 1"
                :is-recognizing="writingStore.isRecognizing"
                :srs-mastery-label="srsMasteryLabel"
                :hearts="inventoryStore.writingHearts"
                :selected-free-character="selectedFreeCharacter"
                :waive-ink="writingStore.isGuidedFreeWriting"
                :guided-tablets="onboarding.guidedTraceTablets"
                :show-shop-cta="onboarding.isFirstSalePending"
                @dont-know="handleDontKnow"
                @skip="handleSkipSrsTarget"
                @go-to-shop="goToShop"
                @switch-to-free="handleModeChange('free')"
                @start-bonus-srs="writingStore.startShiftBonusPractice()"
                @clear-selection="handleSelectCharacter(null)"
              />
              <button
                v-if="!isSrsMode && !onboarding.isWritingFreeInk && !onboarding.guidedTraceTargetId"
                type="button"
                :aria-pressed="isPracticeMode"
                aria-label="Режим тренировки (без траты туши)"
                title="Режим тренировки: пропись без траты туши и без создания табличек"
                class="inline-flex w-11 shrink-0 items-center justify-center rounded-2xl border backdrop-blur-md transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-300"
                :class="isPracticeMode
                  ? 'border-emerald-400/55 bg-emerald-500/22 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.22)]'
                  : 'border-amber-200/18 bg-[#211b14]/88 text-stone-300 hover:border-amber-200/35 hover:text-amber-100'"
                @click="handleModeChange(isPracticeMode ? 'free' : 'practice')"
              >
                <span class="i-mdi-school-outline text-xl" aria-hidden="true" />
              </button>
            </div>
          </template>
        </div>

        <!-- Hero Square Rice-Paper Sheet -->
        <div class="writing-canvas-stage row-start-2 flex items-center justify-center">
          <div
            data-coach="writing-canvas"
            class="writing-frame pointer-events-auto relative flex aspect-square items-center justify-center rounded-2xl border bg-gradient-to-b from-[#342317] via-[#241810] to-[#17100b] p-2.5 shadow-[0_22px_54px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,220,160,0.16)] transition-[border-color,box-shadow] duration-200"
            :class="frameFeedback === 'success'
              ? 'writing-frame-success border-amber-300/80 shadow-[0_0_42px_rgba(246,196,91,0.42),0_22px_54px_rgba(0,0,0,0.72)]'
              : frameFeedback === 'miss'
                ? 'writing-frame-miss border-rose-500/75 shadow-[0_0_32px_rgba(225,75,60,0.34),0_22px_54px_rgba(0,0,0,0.72)]'
                : isDrawing
                  ? 'border-amber-300/45 shadow-[0_0_26px_rgba(246,196,91,0.18),0_22px_54px_rgba(0,0,0,0.72)]'
                  : 'border-amber-300/24'"
          >
            <div
              ref="containerRef"
              class="relative h-full w-full overflow-hidden rounded-lg shadow-[inset_0_0_24px_rgba(68,42,16,0.22)] ring-1 ring-amber-950/60"
              :aria-disabled="isCanvasLocked"
            >
              <canvas
                ref="canvasRef"
                class="block h-full w-full touch-none"
                @pointerdown="handlePointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerUp"
              />

              <!-- Floating Stroke Count Chip in Canvas Corner -->
              <span
                class="pointer-events-none absolute right-3 top-3 inline-flex h-5 items-center justify-center gap-1.5 rounded-full border px-2 text-[11px] font-medium leading-none shadow-sm backdrop-blur-sm transition-colors"
                :class="strokes.length === 0
                  ? 'border-[#5c3a1d]/30 bg-[#23170d]/55 text-[#f7e7c8]/80'
                  : hasMatchingStrokeCount
                    ? 'border-amber-400/50 bg-[#23170d]/78 text-amber-100'
                    : 'border-rose-400/60 bg-rose-950/80 text-rose-100'"
                aria-label="Количество штрихов"
              >
                <span class="i-mdi-draw-pen shrink-0 text-xs" aria-hidden="true" />
                <strong class="translate-y-[0.5px] font-mono leading-none">{{ strokes.length }}</strong>
              </span>
              <div
                v-if="isCanvasLocked"
                class="absolute inset-0 cursor-not-allowed bg-black/55"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <!-- Separate Floating Controls Dock (hidden in mobile landscape where tools sit left & CTA sits right) -->
        <WritingActionBar
          v-if="!isShortLandscape"
          class="writing-actions-slot pointer-events-auto row-start-3 w-full max-w-[28rem] self-start"
          :is-srs-mode="isSrsMode"
          :is-practice-mode="isPracticeMode"
          :stroke-count="strokes.length"
          :show-grid="showGrid"
          :show-guide="showGuide"
          :has-guide="!writingStore.hasActiveChallenge && !isSrsMode && Boolean(activeGuideCharacterId)"
          :can-afford-ink="writingStore.hasActiveChallenge || writingStore.canAffordInk"
          :can-submit="canSubmitCanvas"
          :is-recognizing="writingStore.isRecognizing"
          :ink-cost="writingStore.hasActiveChallenge ? 0 : writingStore.currentInkCost"
          :ink-stock="inventoryStore.ink"
          :retry-from-memory="isGuidedRetry"
          @undo="handleUndo"
          @clear="handleClear"
          @toggle-grid="showGrid = !showGrid"
          @toggle-guide="showGuide = !showGuide"
          @retry-memory="handleRetryMemory"
          @submit="create"
        />
      </section>
    </div>

    <template v-if="!isReviewOpen" #docked-right>
      <!-- Active Challenge Mode (Rush Order / Calligrapher Exam) -->
      <div v-if="writingStore.hasActiveChallenge" class="flex h-full w-full flex-col justify-center gap-2.5">
        <WritingChallengeBanner />
        <WritingActionBar
          :is-srs-mode="false"
          :stroke-count="strokes.length"
          :show-grid="showGrid"
          :show-guide="false"
          :has-guide="false"
          :can-afford-ink="true"
          :can-submit="canSubmitCanvas"
          :is-recognizing="writingStore.isRecognizing"
          :ink-cost="0"
          :ink-stock="inventoryStore.ink"
          hide-tools
          @undo="handleUndo"
          @clear="handleClear"
          @toggle-grid="showGrid = !showGrid"
          @toggle-guide="showGuide = !showGuide"
          @submit="create"
        />
      </div>

      <!-- SRS Mode: vertically centered prompt + primary seal button -->
      <div v-else-if="isSrsMode" class="flex h-full w-full flex-col justify-center gap-2.5">
        <WritingHearts
          :hearts="inventoryStore.writingHearts"
          :visible="uiStore.currentScreen === 'writing'"
          class="mb-0.5"
        />
        <WritingPromptBar
          :is-srs-mode="true"
          :is-practice-mode="false"
          :is-shift-bonus="writingStore.isShiftBonusMode"
          :shift-bonus-count="writingStore.shiftBonusCharacterIds.length"
          :srs-character="srsCharacter"
          :is-srs-retry="writingStore.isSrsRetry"
          :is-guided-retry="isGuidedRetry"
          :has-next-srs-character="writingStore.dueCharacterIds.length > 1"
          :is-recognizing="writingStore.isRecognizing"
          :srs-mastery-label="srsMasteryLabel"
          :hearts="inventoryStore.writingHearts"
          :selected-free-character="null"
          :waive-ink="writingStore.isGuidedFreeWriting"
          :guided-tablets="onboarding.guidedTraceTablets"
          :show-shop-cta="onboarding.isFirstSalePending"
          @dont-know="handleDontKnow"
          @skip="handleSkipSrsTarget"
          @go-to-shop="goToShop"
          @switch-to-free="handleModeChange('free')"
          @start-bonus-srs="writingStore.startShiftBonusPractice()"
          @clear-selection="handleSelectCharacter(null)"
        />
        <WritingActionBar
          :is-srs-mode="true"
          :stroke-count="strokes.length"
          :show-grid="showGrid"
          :show-guide="showGuide"
          :has-guide="false"
          :can-afford-ink="writingStore.canAffordInk"
          :can-submit="canSubmitCanvas"
          :is-recognizing="writingStore.isRecognizing"
          :ink-cost="writingStore.currentInkCost"
          :ink-stock="inventoryStore.ink"
          hide-tools
          :retry-from-memory="isGuidedRetry"
          @undo="handleUndo"
          @clear="handleClear"
          @toggle-grid="showGrid = !showGrid"
          @toggle-guide="showGuide = !showGuide"
          @retry-memory="handleRetryMemory"
          @submit="create"
        />
      </div>

      <!-- Free Mode: unified panel with optional selected char header + Compendium + pinned Create CTA footer -->
      <div v-else class="game-side-panel">
        <div
          v-if="selectedFreeCharacter || onboarding.isFirstSalePending || isPracticeMode || (!onboarding.isWritingFreeInk && !onboarding.guidedTraceTargetId)"
          class="flex items-stretch gap-1.5 border-b border-white/8"
        >
          <WritingPromptBar
            v-if="selectedFreeCharacter || onboarding.isFirstSalePending || isPracticeMode"
            class="min-w-0 flex-1"
            :is-srs-mode="false"
            :is-practice-mode="isPracticeMode"
            :srs-character="null"
            :srs-mastery-label="srsMasteryLabel"
            :hearts="inventoryStore.writingHearts"
            :selected-free-character="selectedFreeCharacter"
            :waive-ink="writingStore.isGuidedFreeWriting"
            :guided-tablets="onboarding.guidedTraceTablets"
            :show-shop-cta="onboarding.isFirstSalePending"
            embedded
            @go-to-shop="goToShop"
            @switch-to-free="handleModeChange('free')"
            @clear-selection="handleSelectCharacter(null)"
          />
          <button
            v-if="!onboarding.isWritingFreeInk && !onboarding.guidedTraceTargetId"
            type="button"
            :aria-pressed="isPracticeMode"
            aria-label="Режим тренировки (без траты туши)"
            title="Режим тренировки: пропись без туши"
            class="m-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors"
            :class="isPracticeMode
              ? 'border-emerald-400/55 bg-emerald-500/22 text-emerald-200'
              : 'border-white/10 bg-white/5 text-stone-300 hover:text-amber-100'"
            @click="handleModeChange(isPracticeMode ? 'free' : 'practice')"
          >
            <span class="i-mdi-school-outline text-base" aria-hidden="true" />
          </button>
        </div>

        <WritingCompendium
          id="writing-compendium-panel"
          :mode="writingStore.mode"
          :selected-id="selectedFreeCharacter?.id ?? null"
          :srs-target-id="writingStore.activeSrsTargetId"
          :due-ids="writingStore.dueCharacterIds"
          :current-stroke-count="strokes.length"
          :last-outcome="writingStore.lastOutcome"
          embedded
          @select="handleSelectCharacter"
        />

        <div class="shrink-0 border-t border-white/8 bg-black/32 p-1.5">
          <WritingActionBar
            :is-srs-mode="false"
            :is-practice-mode="isPracticeMode"
            :stroke-count="strokes.length"
            :show-grid="showGrid"
            :show-guide="showGuide"
            :has-guide="!isSrsMode && Boolean(activeGuideCharacterId)"
            :can-afford-ink="writingStore.canAffordInk"
            :can-submit="canSubmitCanvas"
            :is-recognizing="writingStore.isRecognizing"
            :ink-cost="writingStore.currentInkCost"
            :ink-stock="inventoryStore.ink"
            hide-tools
            @undo="handleUndo"
            @clear="handleClear"
            @toggle-grid="showGrid = !showGrid"
            @toggle-guide="showGuide = !showGuide"
            @submit="create"
          />
        </div>
      </div>
    </template>

    <template v-if="!isSrsMode && !isReviewOpen" #right>
      <Transition
        appear
        enter-active-class="motion-safe:transition motion-safe:duration-300 motion-safe:ease-out"
        enter-from-class="motion-safe:opacity-0 motion-safe:translate-x-4"
      >
        <WritingCompendium
          id="writing-compendium-panel"
          :mode="writingStore.mode"
          :selected-id="selectedFreeCharacter?.id ?? null"
          :srs-target-id="writingStore.activeSrsTargetId"
          :due-ids="writingStore.dueCharacterIds"
          :current-stroke-count="strokes.length"
          :last-outcome="writingStore.lastOutcome"
          @select="handleSelectCharacter"
        />
      </Transition>
    </template>

    <template #overlays>
      <!-- Zero-layout-shift floating feedback toast -->
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        enter-from-class="opacity-0 translate-y-2"
        leave-active-class="transition-all duration-150 ease-in"
        leave-to-class="opacity-0 translate-y-2"
      >
        <div
          v-if="writingStore.lastOutcome && !isReviewOpen"
          class="pointer-events-none absolute bottom-[calc(var(--nav-safe-bottom)+0.5rem)] left-1/2 z-30 inline-flex w-max max-w-[92%] -translate-x-1/2 items-center gap-2.5 rounded-xl border px-4 py-2 shadow-2xl backdrop-blur-md"
          :class="!isSuccessOutcome
            ? 'border-rose-500/45 bg-rose-950/90 text-rose-100'
            : 'border-emerald-500/45 bg-[#17130f]/95 text-amber-100'"
          role="status"
        >
          <template v-if="isSuccessOutcome">
            <span class="text-2xl leading-none">{{ writingStore.lastOutcome.char }}</span>
            <div class="text-xs">
              <div class="font-semibold text-amber-200">
                {{ formatPinyin(writingStore.lastOutcome.pinyin ?? '') }}
                <span v-if="writingStore.lastOutcome.status === 'memory'" class="ml-1 text-emerald-300">
                  · По памяти!
                </span>
                <span v-else-if="writingStore.lastOutcome.status === 'epiphany'" class="ml-1 text-emerald-300">
                  · С подсказкой
                </span>
                <span v-else-if="writingStore.lastOutcome.status === 'practice'" class="ml-1 text-emerald-300">
                  · Тренировка
                </span>
              </div>
              <div class="text-emerald-300">
                <template v-if="writingStore.lastOutcome.status === 'practice'">
                  Пропись верна · без табличек
                </template>
                <template v-else>
                  +{{ writingStore.lastOutcome.tabletsEarned }} табл.
                  <template v-if="writingStore.lastOutcome.reputationEarned > 0">
                    · +{{ writingStore.lastOutcome.reputationEarned }} Дао
                  </template>
                </template>
                <span class="text-stone-400">
                  {{ writingStore.lastOutcome.inkSpent > 0 ? `· −${writingStore.lastOutcome.inkSpent} туши` : '· без расхода туши' }}
                </span>
                <template v-if="writingStore.lastOutcome.nextIntervalDays">
                  <span class="text-sky-300">
                    · повтор через {{ writingStore.lastOutcome.nextIntervalDays }} дн.
                  </span>
                </template>
              </div>
            </div>
          </template>
          <template v-else>
            <span class="i-mdi-brush-off shrink-0 text-base text-rose-300" aria-hidden="true" />
            <span class="text-xs">{{ outcomeFailureMessage }}</span>
          </template>
        </div>
      </Transition>
    </template>
  </KitWorkbenchLayout>
</template>

<style scoped>
.writing-desk {
  container-type: size;
}

.writing-desk.has-hearts {
  --writing-controls-height: 11.5rem;
}

@media (max-width: 560px) {
  .writing-desk.has-hearts {
    --writing-controls-height: 13.25rem;
  }
}

.writing-frame {
  --writing-paper-size: min(100cqw, max(12rem, calc(100cqh - var(--writing-controls-height, 8.75rem))), 28rem);
  width: var(--writing-paper-size);
  height: var(--writing-paper-size);
}

.writing-frame-success {
  animation: writing-bloom 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.writing-frame-miss {
  animation: writing-shudder 0.38s cubic-bezier(0.36, 0.07, 0.19, 0.97);
}

@keyframes writing-bloom {
  0% {
    transform: scale(1);
  }
  30% {
    transform: scale(1.022);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes writing-shudder {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-6px);
  }
  45% {
    transform: translateX(5px);
  }
  70% {
    transform: translateX(-3px);
  }
  85% {
    transform: translateX(2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .writing-frame-success,
  .writing-frame-miss {
    animation: none;
  }
}

@media (max-height: 540px) {
  .writing-top-pill,
  .writing-mode-toggle {
    padding: 0.25rem 0.65rem;
    font-size: 0.7rem;
  }

  .writing-frame {
    padding: 0.375rem;
  }
}

@media (max-height: 540px) and (min-width: 560px) {
  /* Холст — герой экрана: центр занимает всю высоту сцены (ширина идёт следом),
     поэтому полотно крупнее, чем даёт общий кап 23.5rem. */
  .writing-desktop.workbench-shell {
    --docked-center-size: min(var(--docked-stage-height), 44%);
  }

  .writing-desk.is-docked-landscape {
    container-type: size;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0;
  }

  .writing-desk.is-docked-landscape .writing-canvas-stage {
    width: 100%;
    height: 100%;
  }

  .writing-desk.is-docked-landscape .writing-frame {
    width: min(100cqw, 100cqh);
    height: min(100cqw, 100cqh);
  }
}
</style>
