import type { CompletedScrollSolution, CompletedScrollSolutionsMap, CraftedAmulet, CustomerMemoryMap, MeaningReviewDays, MeaningReviewProgress, PhraseJournalEntry, ProgressionState, ShopTraffic, SrsProgressMap, TutorialStep } from '@dao-of-ink/domain'
import type { GameState, ShopShift } from '@dao-of-ink/infrastructure'
import { initialInventory } from '@dao-of-ink/data'
import { createProgressionState, createStudyHistory, initialShopTraffic, passTrials } from '@dao-of-ink/domain'
import { validateSlot } from '@dao-of-ink/infrastructure'
import { ref, shallowRef } from 'vue'

export function cloneScrollSolution(solution: CompletedScrollSolution): CompletedScrollSolution {
  return {
    nodes: solution.nodes.map(node => ({ ...node })),
    connections: solution.connections.map(connection => ({ ...connection })),
    radius: solution.radius,
    hexSize: solution.hexSize,
    completedAt: solution.completedAt,
  }
}

// В старой версии очередь могла сохраниться только в ещё открытой вкладке.
export function readLegacyShift(state: GameState): ShopShift | null {
  if (state.revision !== undefined || state.shopShift !== undefined)
    return null

  try {
    const shift = sessionStorage.getItem('dao-of-ink:shop-shift:v2')

    if (!shift)
      return null

    const candidate = { ...state, shopShift: JSON.parse(shift) }
    validateSlot(candidate)

    return candidate.shopShift
  }
  catch {
    return null
  }
}

export function useGameSlot() {
  const ink = ref(0)
  const inkCapacity = ref(initialInventory.inkCapacity)

  const coins = ref(0)

  const reputation = ref(0)

  const day = ref(1)
  const studyHistory = shallowRef(createStudyHistory())
  const shopShift = shallowRef<ShopShift | null>(null)
  const shopTraffic = shallowRef<ShopTraffic>(initialShopTraffic)

  const tutorialStep = ref<TutorialStep>(initialInventory.tutorialStep)

  const discoveredScreens = ref<string[]>([...initialInventory.discoveredScreens])

  const seenHints = ref<string[]>([...initialInventory.seenHints])

  const completedOrderIds = ref<string[]>([])

  const unlockedCharacters = ref<string[]>([])

  const quantities = ref<Record<string, number>>({})

  const writingHearts = ref(initialInventory.writingHearts)
  const srsProgress = shallowRef<SrsProgressMap>({})
  const meaningReviewDays = ref<MeaningReviewDays>({})
  const meaningReviewProgress = shallowRef<MeaningReviewProgress>({})
  const wordReviewDays = ref<MeaningReviewDays>({})
  const wordReviewProgress = shallowRef<MeaningReviewProgress>({})
  const dailyStudyCharacterIds = ref<string[]>([])

  const ownedScrollIds = ref<string[]>([])

  const completedScrollIds = ref<string[]>([])

  const completedScrollSolutions = shallowRef<CompletedScrollSolutionsMap>({})

  const revealedScrollMapIds = ref<string[]>([])

  const ownedFormulaIds = ref<string[]>([])

  const craftedAmulets = ref<CraftedAmulet[]>([])

  const phraseJournal = ref<PhraseJournalEntry[]>([])

  const customerMemories = shallowRef<CustomerMemoryMap>({})

  const masterSealDay = ref<number | null>(null)

  const passedExamDays = ref<number[]>([])

  const progression = ref<ProgressionState>(createProgressionState())

  function cloneScrollSolutionsMap(map: CompletedScrollSolutionsMap): CompletedScrollSolutionsMap {
    return Object.fromEntries(Object.entries(map).map(([scrollId, solution]) => [scrollId, cloneScrollSolution(solution)]))
  }

  function clonePhraseJournal(entries: readonly PhraseJournalEntry[]): PhraseJournalEntry[] {
    return entries.map(entry => ({
      ...entry,
      characterIds: [...entry.characterIds],
      sourceCounts: { ...entry.sourceCounts },
    }))
  }

  function restoreState(state: Omit<GameState, 'id'> & { courtyard?: { trials?: number, garden?: { signs?: string[] } } }) {
    inkCapacity.value = state.inkCapacity
    ink.value = Math.min(state.ink, inkCapacity.value)
    coins.value = state.coins
    reputation.value = state.reputation
    day.value = state.day
    studyHistory.value = state.studyHistory ? structuredClone(state.studyHistory) : createStudyHistory()
    shopShift.value = state.shopShift ?? null
    shopTraffic.value = { ...state.shopTraffic }
    tutorialStep.value = state.tutorialStep
    discoveredScreens.value = [...state.discoveredScreens]
    seenHints.value = [...state.seenHints]
    completedOrderIds.value = [...state.completedOrderIds]
    unlockedCharacters.value = [...state.unlockedCharacters]
    dailyStudyCharacterIds.value = [...state.dailyStudyCharacterIds]
    quantities.value = { ...state.quantities }
    meaningReviewDays.value = { ...state.meaningReviewDays }
    meaningReviewProgress.value = { ...state.meaningReviewProgress }
    wordReviewDays.value = { ...state.wordReviewDays }
    wordReviewProgress.value = { ...state.wordReviewProgress }
    writingHearts.value = state.writingHearts
    srsProgress.value = Object.fromEntries(Object.entries(state.srsProgress).map(([id, card]) => [id, { ...card }]))
    ownedScrollIds.value = [...state.ownedScrollIds]
    completedScrollIds.value = [...state.completedScrollIds]
    completedScrollSolutions.value = cloneScrollSolutionsMap(state.completedScrollSolutions)
    revealedScrollMapIds.value = [...state.revealedScrollMapIds]
    ownedFormulaIds.value = [...state.ownedFormulaIds]
    craftedAmulets.value = state.craftedAmulets.map((amulet) => {
      const copy = { ...amulet, characterIds: [...amulet.characterIds] }

      if ('thread' in copy)
        delete copy.thread

      return copy
    })
    phraseJournal.value = clonePhraseJournal(state.phraseJournal)
    customerMemories.value = Object.fromEntries(Object.entries(state.customerMemories).map(([key, entry]) => [key, { ...entry }]))
    masterSealDay.value = state.masterSealDay
    passedExamDays.value = [...state.passedExamDays]
    progression.value = {
      completedActionIds: [...state.progression.completedActionIds],
      startedStepIds: [...state.progression.startedStepIds],
    }

    // В старых сохранениях часть табличек была отложена, а ответы хранились отдельно.
    const answers = state.progression.passAnswers ?? state.courtyard?.trials

    if (answers && Number.isSafeInteger(answers) && answers > 0 && answers <= passTrials.length)
      progression.value.passAnswers = answers

    const signs = state.courtyard?.garden?.signs

    if (Array.isArray(signs)) {
      for (const [plot, id] of Object.entries({ shore: 'R-shui', lamp: 'R-yue', tree: 'R-mu' })) {
        if (signs.includes(plot))
          quantities.value[id] = (quantities.value[id] ?? 0) + 1
      }
    }
  }

  // Карты в shallowRef заменяются целиком. Старые версии безопасно передавать в очередь записи.
  function snapshot(): Omit<GameState, 'id'> {
    return {
      ink: ink.value,
      inkCapacity: inkCapacity.value,
      coins: coins.value,
      reputation: reputation.value,
      day: day.value,
      studyHistory: studyHistory.value,
      shopShift: shopShift.value?.day === day.value ? shopShift.value : null,
      shopTraffic: { ...shopTraffic.value },
      tutorialStep: tutorialStep.value,
      discoveredScreens: [...discoveredScreens.value],
      seenHints: [...seenHints.value],
      completedOrderIds: [...completedOrderIds.value],
      unlockedCharacters: [...unlockedCharacters.value],
      quantities: { ...quantities.value },
      meaningReviewDays: { ...meaningReviewDays.value },
      meaningReviewProgress: meaningReviewProgress.value,
      wordReviewDays: { ...wordReviewDays.value },
      wordReviewProgress: wordReviewProgress.value,
      dailyStudyCharacterIds: [...dailyStudyCharacterIds.value],
      writingHearts: writingHearts.value,
      srsProgress: srsProgress.value,
      ownedScrollIds: [...ownedScrollIds.value],
      completedScrollIds: [...completedScrollIds.value],
      completedScrollSolutions: completedScrollSolutions.value,
      revealedScrollMapIds: [...revealedScrollMapIds.value],
      ownedFormulaIds: [...ownedFormulaIds.value],
      craftedAmulets: craftedAmulets.value.map(amulet => ({
        ...amulet,
        characterIds: [...amulet.characterIds],
      })),
      phraseJournal: clonePhraseJournal(phraseJournal.value),
      customerMemories: customerMemories.value,
      masterSealDay: masterSealDay.value,
      passedExamDays: [...passedExamDays.value],
      progression: {
        ...(progression.value.passAnswers && { passAnswers: progression.value.passAnswers }),
        completedActionIds: [...progression.value.completedActionIds],
        startedStepIds: [...progression.value.startedStepIds],
      },
    }
  }

  return {
    ink,
    inkCapacity,
    coins,
    reputation,
    day,
    studyHistory,
    shopShift,
    shopTraffic,
    tutorialStep,
    discoveredScreens,
    seenHints,
    completedOrderIds,
    unlockedCharacters,
    quantities,
    writingHearts,
    srsProgress,
    meaningReviewDays,
    meaningReviewProgress,
    wordReviewDays,
    wordReviewProgress,
    dailyStudyCharacterIds,
    ownedScrollIds,
    completedScrollIds,
    completedScrollSolutions,
    revealedScrollMapIds,
    ownedFormulaIds,
    craftedAmulets,
    phraseJournal,
    customerMemories,
    masterSealDay,
    passedExamDays,
    progression,
    restoreState,
    snapshot,
  }
}
