import type { CompletedScrollSolution, CompletedScrollSolutionsMap, CraftedAmulet, CustomerMemoryMap, MeaningReviewDays, MeaningReviewProgress, PhraseJournalEntry, PhraseJournalRecord, ProgressionState, RecordCustomerMemoryInput, ShopTraffic, SrsCardProgress, SrsProgressMap, TutorialStep } from '@dao-of-ink/domain'
import type { GameState } from '@dao-of-ink/infrastructure'
import { allCharacters, getRosterLessonsUpToDayFrom, initialInventory, lexicon, mysteryScrolls, progressionActions, progressionPlan } from '@dao-of-ink/data'
import {
  addJournalRecord,
  campaignCompletionId,
  canSynthesizeProgressionCharacter,
  completedChapterProgression,
  consumeCharacters,
  countCharacters,
  countMeaningReviewsToday,
  createProgressionState,
  creditCharacters,
  currentProgressionShift,
  currentProgressionStep,
  exchangeCharacters,
  FIRST_AMULET_CHARACTERS,
  FIRST_SCROLL_COMPLETION_REPUTATION,
  getCharacterLessonOfferIds,
  getDailyMeaningReviewIds,
  getDueWordReviewIds,
  getLessonBarterTerms,
  getMeaningReviewInk,
  getMorningInkAfterDawn,
  getOverdueMeaningReviewIds,
  getUnlockedCompoundLexemes,
  hasCompletedCampaignScene,
  initialShopTraffic,
  isCampaignComplete,
  isFreeSynthesisAvailable,
  isProgressionActionDone,
  journalRecordFromAmulet,
  lastPlanChapter,
  markStepStarted,
  matchesLessonBarterTerms,
  MEANING_REVIEW_RULES,
  openProgressionSections,
  recordCustomerMemory,
  recordProgressionAction,
  reviewMeaningCard,
  SPELL_FORMULAS,
  stepAwaitingGrant,
  stepOpenCharacterIds,
} from '@dao-of-ink/domain'
import { createInitialGameState, createInventoryRepository, scheduleFsrsRecall } from '@dao-of-ink/infrastructure'
import { TUTORIAL_SKIP, tutorialSkipAmulets } from '~/04.features/onboarding/model/tutorial-skip'

export const MAX_WRITING_HEARTS = initialInventory.writingHearts

export interface WritingOutcomeRecordInput {
  characterId: string | null
  tabletsEarned: number
  inkCost: number
  reputationEarned: number
  memoryAttempt?: { day: number, failed: boolean }
  srsCard?: SrsCardProgress | null
  /** Чем была удачная попытка: пропись по образцу или повторение по памяти. */
  learningAction?: 'trace' | 'recall'
}

export const useInventoryStore = defineStore('inventory', () => {
  const repo = createInventoryRepository()

  const catalog = new Map(allCharacters.map(character => [character.id, character]))

  const campaignCharacterIds = new Set([
    ...progressionPlan.flatMap(step => step.newCharacters),
    ...getRosterLessonsUpToDayFrom(Number.POSITIVE_INFINITY, lastPlanChapter() + 1).flatMap(lesson => lesson.characters),
  ])

  const scrollCatalog = new Set(mysteryScrolls.map(scroll => scroll.id))

  const formulaCatalog = new Set<string>(SPELL_FORMULAS.map(formula => formula.id))

  const ink = ref(0)
  const inkCapacity = ref(initialInventory.inkCapacity)

  const coins = ref(0)

  const reputation = ref(0)

  const day = ref(1)
  const shopTraffic = shallowRef<ShopTraffic>(initialShopTraffic)

  const tutorialStep = ref<TutorialStep>(initialInventory.tutorialStep)

  const discoveredScreens = ref<string[]>([...initialInventory.discoveredScreens])

  const seenHints = ref<string[]>([...initialInventory.seenHints])

  const completedOrderIds = ref<string[]>([])

  const unlockedCharacters = ref<string[]>([])

  const quantities = ref<Record<string, number>>({})

  const writingHearts = ref(MAX_WRITING_HEARTS)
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

  const reservations = ref<Record<string, Record<string, number>>>({})

  const isLoaded = ref(false)

  const error = ref<string | null>(null)
  const srsClockMs = ref(Date.now())

  function refreshSrsClock() {
    srsClockMs.value = Date.now()
  }

  let loading: Promise<void> | undefined

  let saving = Promise.resolve()

  function quantity(id: string) {
    return quantities.value[id] ?? 0
  }

  function availableQuantity(id: string, owner?: string) {
    const reserved = Object.entries(reservations.value).reduce((sum, [key, items]) => sum + (key === owner ? 0 : items[id] ?? 0), 0)

    return Math.max(0, quantity(id) - reserved)
  }

  const entries = computed(() => allCharacters.filter(character => quantity(character.id) > 0).map(character => ({ ...character, quantity: quantity(character.id), available: availableQuantity(character.id) })))

  /** Текущий учебный шаг выводится из сохранённых действий и не дублируется в сохранении. */
  const progressionStep = computed(() => currentProgressionStep(progression.value))
  const openSections = computed(() => openProgressionSections(progression.value))
  const isFreeSynthesisUnlocked = computed(() => isLoaded.value
    && isFreeSynthesisAvailable(progressionStep.value, openSections.value))
  const isCampaignCompleteState = computed(() => isLoaded.value && isCampaignComplete(progression.value))

  const hasMasterSealToday = computed(() => masterSealDay.value === day.value)

  const hasPassedExamToday = computed(() => passedExamDays.value.includes(day.value))

  const hasProgressionAction = (actionId: string) => isProgressionActionDone(progression.value, actionId)
  const canBuySvo = computed(() => (progressionStep.value?.chapter !== 0 || progressionStep.value.id === 'ch0-step08')
    && FIRST_AMULET_CHARACTERS.every(id => unlockedCharacters.value.includes(id) && availableQuantity(id) > 0))

  const dailyStudyCharacters = computed(() => {
    const known = new Set(unlockedCharacters.value)

    return dailyStudyCharacterIds.value.filter(id => known.has(id))
  })
  const unlockedCompoundWords = computed(() => getUnlockedCompoundLexemes(unlockedCharacters.value, lexicon))
  const meaningReviewsToday = computed(() => countMeaningReviewsToday(meaningReviewDays.value, day.value))
  const totalInkReviewsToday = computed(() =>
    countMeaningReviewsToday(meaningReviewDays.value, day.value) + countMeaningReviewsToday(wordReviewDays.value, day.value))
  const dueMeaningReviewIds = computed(() => getDailyMeaningReviewIds(
    dailyStudyCharacters.value.filter(id => catalog.get(id)?.translation.trim()),
    meaningReviewDays.value,
    meaningReviewProgress.value,
    day.value,
    srsClockMs.value,
  ))
  const overdueMeaningReviewIds = computed(() => getOverdueMeaningReviewIds(
    dailyStudyCharacters.value.filter(id => catalog.get(id)?.translation.trim()),
    meaningReviewDays.value,
    meaningReviewProgress.value,
    day.value,
    srsClockMs.value,
  ))
  const dueWordReviewIds = computed(() => getDueWordReviewIds(
    unlockedCompoundWords.value.map(word => word.id),
    wordReviewDays.value,
    wordReviewProgress.value,
    day.value,
    srsClockMs.value,
  ))

  function cloneScrollSolution(solution: CompletedScrollSolution): CompletedScrollSolution {
    return {
      nodes: solution.nodes.map(node => ({ ...node })),
      connections: solution.connections.map(connection => ({ ...connection })),
      radius: solution.radius,
      hexSize: solution.hexSize,
      completedAt: solution.completedAt,
    }
  }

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

  function restoreState(state: Omit<GameState, 'id'>) {
    inkCapacity.value = state.inkCapacity
    ink.value = Math.min(state.ink, inkCapacity.value)
    coins.value = state.coins
    reputation.value = state.reputation
    day.value = state.day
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
    craftedAmulets.value = state.craftedAmulets.map(amulet => ({
      ...amulet,
      characterIds: [...amulet.characterIds],
    }))
    phraseJournal.value = clonePhraseJournal(state.phraseJournal)
    customerMemories.value = Object.fromEntries(Object.entries(state.customerMemories).map(([key, entry]) => [key, { ...entry }]))
    masterSealDay.value = state.masterSealDay
    passedExamDays.value = [...state.passedExamDays]
    progression.value = {
      completedActionIds: [...state.progression.completedActionIds],
      startedStepIds: [...state.progression.startedStepIds],
    }
  }

  function load() {
    if (isLoaded.value)
      return Promise.resolve()

    loading ??= repo.loadState().then(async (state) => {
      restoreState(state)
      await syncProgression()

      isLoaded.value = true
    }).catch((cause) => {
      loading = undefined

      error.value = String(cause)

      throw cause
    })

    return loading
  }

  function persistState(snapshot: Omit<GameState, 'id'>) {
    saving = saving.catch(() => {}).then(() => repo.saveState(snapshot))

    return saving.catch((cause) => {
      error.value = String(cause)

      throw cause
    })
  }

  function save() {
    return persistState({
      ink: ink.value,
      inkCapacity: inkCapacity.value,
      coins: coins.value,
      reputation: reputation.value,
      day: day.value,
      shopTraffic: { ...shopTraffic.value },
      tutorialStep: tutorialStep.value,
      discoveredScreens: [...discoveredScreens.value],
      seenHints: [...seenHints.value],
      completedOrderIds: [...completedOrderIds.value],
      unlockedCharacters: [...unlockedCharacters.value],
      quantities: { ...quantities.value },
      meaningReviewDays: { ...meaningReviewDays.value },
      meaningReviewProgress: { ...meaningReviewProgress.value },
      wordReviewDays: { ...wordReviewDays.value },
      wordReviewProgress: { ...wordReviewProgress.value },
      dailyStudyCharacterIds: [...dailyStudyCharacterIds.value],
      writingHearts: writingHearts.value,
      srsProgress: Object.fromEntries(Object.entries(srsProgress.value).map(([id, card]) => [id, { ...card }])),
      ownedScrollIds: [...ownedScrollIds.value],
      completedScrollIds: [...completedScrollIds.value],
      completedScrollSolutions: cloneScrollSolutionsMap(completedScrollSolutions.value),
      revealedScrollMapIds: [...revealedScrollMapIds.value],
      ownedFormulaIds: [...ownedFormulaIds.value],
      craftedAmulets: craftedAmulets.value.map(amulet => ({
        ...amulet,
        characterIds: [...amulet.characterIds],
      })),
      phraseJournal: clonePhraseJournal(phraseJournal.value),
      customerMemories: Object.fromEntries(Object.entries(customerMemories.value).map(([key, entry]) => [key, { ...entry }])),
      masterSealDay: masterSealDay.value,
      passedExamDays: [...passedExamDays.value],
      progression: {
        completedActionIds: [...progression.value.completedActionIds],
        startedStepIds: [...progression.value.startedStepIds],
      },
    })
  }

  function reserve(owner: string, items: Record<string, number>) {
    if (Object.entries(items).some(([id, count]) => !catalog.has(id) || !Number.isSafeInteger(count) || count < 0 || availableQuantity(id, owner) < count))
      return false

    reservations.value = { ...reservations.value, [owner]: items }

    return true
  }

  function release(owner: string) {
    const next = { ...reservations.value }

    delete next[owner]

    reservations.value = next
  }

  async function addCharacter(id: string, count = 1, options?: { firstDiscovery?: boolean }) {
    await load()

    if (!catalog.has(id) || !Number.isSafeInteger(count) || count <= 0 || !Number.isSafeInteger(quantity(id) + count))
      return false

    if (options?.firstDiscovery && unlockedCharacters.value.includes(id)) {
      // Повтор после ошибки сохранения подтверждает текущее состояние без второй таблички.
      await save()

      return false
    }

    quantities.value = { ...quantities.value, [id]: quantity(id) + count }

    if (!unlockedCharacters.value.includes(id))
      unlockedCharacters.value.push(id)

    await save()

    return true
  }

  function canSynthesizeCharacter(id: string) {
    return canSynthesizeProgressionCharacter(id, unlockedCharacters.value)
  }

  async function exchange(ingredients: string[], resultId: string, owner?: string) {
    await load()

    if (!isFreeSynthesisUnlocked.value || !catalog.has(resultId) || !canSynthesizeCharacter(resultId))
      return false

    const needed = countCharacters(ingredients)

    if (Object.entries(needed).some(([id, count]) => availableQuantity(id, owner) < count))
      return false

    const next = exchangeCharacters(quantities.value, ingredients, resultId)

    if (!next)
      return false

    quantities.value = next

    if (owner)
      release(owner)

    if (!unlockedCharacters.value.includes(resultId))
      unlockedCharacters.value.push(resultId)

    await save()

    return true
  }

  async function sellCharacter(
    characterId: string,
    copperReward: number,
    reputationDelta: number,
    owner?: string,
    storyCustomerId?: string,
  ) {
    await load()

    if (storyCustomerId && hasCompletedCampaignScene(completedOrderIds.value, storyCustomerId))
      return null

    if (!catalog.has(characterId) || availableQuantity(characterId, owner) < 1)
      return null

    const next = consumeCharacters(quantities.value, [characterId])

    if (!next)
      return null

    quantities.value = next

    if (owner)
      release(owner)

    coins.value = Math.max(0, coins.value + Math.max(0, Math.round(copperReward)))
    const nextReputation = Math.max(0, reputation.value + Math.round(reputationDelta))
    const appliedReputationDelta = nextReputation - reputation.value
    reputation.value = nextReputation

    if (storyCustomerId) {
      completedOrderIds.value = [...completedOrderIds.value, campaignCompletionId(storyCustomerId, day.value)]
      recordProgressionEvent(progressionActions.sell(characterId).id)
      recordProgressionEvent(progressionActions.visit(storyCustomerId).id)

      if (storyCustomerId === 'NPC-farmer-day1')
        tutorialStep.value = 'done'

      await syncProgression()
    }

    await save()

    return appliedReputationDelta
  }

  function canBuyMerchantStock(items: readonly { characterId: string }[]) {
    return items.every(({ characterId }) => !campaignCharacterIds.has(characterId)
      || unlockedCharacters.value.includes(characterId))
  }

  async function purchaseMerchantOffer(
    priceCopper: number,
    inkAmount = 0,
    items: { characterId: string, quantity: number }[] = [],
    scrollId?: string,
    formulaId?: string,
    upgradedInkCapacity?: number,
  ) {
    await load()

    if (!Number.isSafeInteger(priceCopper) || priceCopper < 0 || coins.value < priceCopper)
      return false

    if (!canBuyMerchantStock(items) || items.some(item => !catalog.has(item.characterId)))
      return false

    if (scrollId && (!scrollCatalog.has(scrollId) || ownedScrollIds.value.includes(scrollId) || completedScrollIds.value.includes(scrollId)))
      return false

    if (formulaId && (!formulaCatalog.has(formulaId) || ownedFormulaIds.value.includes(formulaId)))
      return false

    if ((formulaId === 'F-svo' && !canBuySvo.value)
      || (formulaId === 'F-question' && !hasProgressionAction('trace:C-ma'))) {
      return false
    }

    if (upgradedInkCapacity !== undefined && (!Number.isSafeInteger(upgradedInkCapacity) || upgradedInkCapacity <= inkCapacity.value))
      return false

    if (inkAmount > 0 && ink.value >= inkCapacity.value)
      return false

    let nextQuantities = quantities.value

    if (items.length > 0) {
      const credited = creditCharacters(quantities.value, items)

      if (!credited)
        return false

      nextQuantities = credited
    }

    coins.value -= priceCopper

    if (upgradedInkCapacity !== undefined)
      inkCapacity.value = upgradedInkCapacity

    if (inkAmount > 0)
      ink.value = Math.min(inkCapacity.value, ink.value + inkAmount)

    quantities.value = nextQuantities

    for (const item of items) {
      if (!unlockedCharacters.value.includes(item.characterId))
        unlockedCharacters.value.push(item.characterId)
    }

    if (scrollId && !ownedScrollIds.value.includes(scrollId))
      ownedScrollIds.value = [...ownedScrollIds.value, scrollId]

    if (formulaId && !ownedFormulaIds.value.includes(formulaId))
      ownedFormulaIds.value = [...ownedFormulaIds.value, formulaId]

    await save()

    return true
  }

  function consumeAvailableCharacters(ingredientIds: string[], owner?: string) {
    const needed = countCharacters(ingredientIds)

    if (Object.entries(needed).some(([id, count]) => !catalog.has(id) || availableQuantity(id, owner) < count))
      return false

    const next = consumeCharacters(quantities.value, ingredientIds)

    if (!next)
      return false

    quantities.value = next

    if (owner)
      release(owner)

    return true
  }

  async function recordPhrase(entry: PhraseJournalRecord) {
    await load()

    if (!entry.text.trim())
      return false

    const previous = phraseJournal.value

    phraseJournal.value = addJournalRecord(previous, entry, day.value)
    const updated = phraseJournal.value

    try {
      await save()
    }
    catch (cause) {
      if (phraseJournal.value === updated)
        phraseJournal.value = previous

      throw cause
    }

    return true
  }

  async function craftAmulet(amulet: CraftedAmulet, ingredientIds: string[], owner?: string) {
    await load()

    if (!ownedFormulaIds.value.includes(amulet.formulaId) || !consumeAvailableCharacters(ingredientIds, owner))
      return false

    craftedAmulets.value = [{ ...amulet, characterIds: [...amulet.characterIds] }, ...craftedAmulets.value]
    phraseJournal.value = addJournalRecord(phraseJournal.value, journalRecordFromAmulet(amulet), day.value)

    recordProgressionEvent(progressionActions.amulet(amulet.text).id)
    await syncProgression()
    await save()

    return true
  }

  async function sellAmulet(
    amuletId: string,
    copperReward: number,
    reputationReward: number,
    storyCustomerId?: string,
  ) {
    await load()

    if (storyCustomerId && hasCompletedCampaignScene(completedOrderIds.value, storyCustomerId))
      return false

    const exists = craftedAmulets.value.some(amulet => amulet.id === amuletId)

    if (!exists)
      return false

    craftedAmulets.value = craftedAmulets.value.filter(amulet => amulet.id !== amuletId)
    coins.value = Math.max(0, coins.value + Math.max(0, Math.round(copperReward)))
    reputation.value = Math.max(0, reputation.value + Math.max(0, Math.round(reputationReward)))

    if (storyCustomerId) {
      completedOrderIds.value = [...completedOrderIds.value, campaignCompletionId(storyCustomerId, day.value)]
      recordProgressionEvent(progressionActions.visit(storyCustomerId).id)
      await syncProgression()
    }

    await save()

    return true
  }

  function answerMeaningReview(characterId: string, reviewDay: number, correct: boolean) {
    if (!isLoaded.value || reviewDay !== day.value || !dueMeaningReviewIds.value.includes(characterId))
      return null

    const inkAllowed = totalInkReviewsToday.value < MEANING_REVIEW_RULES.dailyCardLimit
    const inkEarned = inkAllowed ? getMeaningReviewInk(correct, ink.value, inkCapacity.value) : 0
    const nowMs = Date.now()
    srsClockMs.value = nowMs
    const progress = reviewMeaningCard(
      meaningReviewProgress.value[characterId],
      correct,
      reviewDay,
      scheduleFsrsRecall,
      nowMs,
    )

    meaningReviewDays.value = { ...meaningReviewDays.value, [characterId]: reviewDay }
    meaningReviewProgress.value = { ...meaningReviewProgress.value, [characterId]: progress }
    ink.value += inkEarned

    if (!seenHints.value.includes('writing-review'))
      seenHints.value = [...seenHints.value, 'writing-review']

    return { inkEarned, saved: save() }
  }

  function answerExtraMeaningReview(characterId: string, reviewDay: number, correct: boolean) {
    if (!isLoaded.value || reviewDay !== day.value || !dailyStudyCharacters.value.includes(characterId))
      return null

    const inkAllowed = totalInkReviewsToday.value < MEANING_REVIEW_RULES.dailyCardLimit
    const inkEarned = inkAllowed ? getMeaningReviewInk(correct, ink.value, inkCapacity.value) : 0
    const nowMs = Date.now()
    srsClockMs.value = nowMs
    const progress = reviewMeaningCard(
      meaningReviewProgress.value[characterId],
      correct,
      reviewDay,
      scheduleFsrsRecall,
      nowMs,
    )

    meaningReviewDays.value = { ...meaningReviewDays.value, [characterId]: reviewDay }
    meaningReviewProgress.value = { ...meaningReviewProgress.value, [characterId]: progress }
    ink.value += inkEarned

    if (!seenHints.value.includes('writing-review'))
      seenHints.value = [...seenHints.value, 'writing-review']

    return { inkEarned, saved: save() }
  }

  function answerWordReview(wordId: string, reviewDay: number, correct: boolean) {
    if (!isLoaded.value || reviewDay !== day.value || !unlockedCompoundWords.value.some(word => word.id === wordId))
      return null

    const inkAllowed = totalInkReviewsToday.value < MEANING_REVIEW_RULES.dailyCardLimit
    const inkEarned = inkAllowed ? getMeaningReviewInk(correct, ink.value, inkCapacity.value) : 0
    const nowMs = Date.now()
    srsClockMs.value = nowMs
    const progress = reviewMeaningCard(
      wordReviewProgress.value[wordId],
      correct,
      reviewDay,
      scheduleFsrsRecall,
      nowMs,
    )

    wordReviewDays.value = { ...wordReviewDays.value, [wordId]: reviewDay }
    wordReviewProgress.value = { ...wordReviewProgress.value, [wordId]: progress }
    ink.value += inkEarned

    if (!seenHints.value.includes('writing-review'))
      seenHints.value = [...seenHints.value, 'writing-review']

    return { inkEarned, saved: save() }
  }

  async function recordWritingOutcome(record: WritingOutcomeRecordInput) {
    await load()

    if (record.memoryAttempt && (day.value !== record.memoryAttempt.day || writingHearts.value === 0))
      return false

    const safeInkCost = Math.max(0, Math.round(record.inkCost))

    if (ink.value < safeInkCost)
      return false

    if (record.characterId && record.tabletsEarned > 0) {
      if (
        !catalog.has(record.characterId)
        || !unlockedCharacters.value.includes(record.characterId)
        || !Number.isSafeInteger(record.tabletsEarned)
      ) {
        return false
      }

      const nextCount = quantity(record.characterId) + record.tabletsEarned

      if (!Number.isSafeInteger(nextCount))
        return false

      quantities.value = { ...quantities.value, [record.characterId]: nextCount }
    }

    if (record.memoryAttempt?.failed)
      writingHearts.value -= 1

    ink.value = Math.max(0, ink.value - safeInkCost)

    if (record.reputationEarned > 0)
      reputation.value += Math.round(record.reputationEarned)

    if (record.srsCard) {
      srsProgress.value = {
        ...srsProgress.value,
        [record.srsCard.characterId]: { ...record.srsCard },
      }
    }

    refreshSrsClock()

    if (record.characterId && record.learningAction) {
      const action = record.learningAction === 'recall'
        ? progressionActions.recall(record.characterId)
        : progressionActions.trace(record.characterId)

      recordProgressionEvent(action.id)

      if (action.id === 'trace:R-shui' && progressionStep.value?.chapter === 0 && !hasProgressionAction('sell:R-shui')) {
        ink.value = 0
        tutorialStep.value = 'sell'
      }

      await syncProgression()
    }

    await save()

    return true
  }

  async function completeScroll(
    scrollId: string,
    ingredients: string[],
    resultCharacterId: string,
    owner: string | undefined,
    solution: CompletedScrollSolution,
  ) {
    await load()

    if (!catalog.has(resultCharacterId) || !scrollCatalog.has(scrollId) || !canSynthesizeCharacter(resultCharacterId))
      return false

    const needed = countCharacters(ingredients)

    if (Object.entries(needed).some(([id, count]) => availableQuantity(id, owner) < count))
      return false

    const next = exchangeCharacters(quantities.value, ingredients, resultCharacterId)

    if (!next)
      return false

    quantities.value = next

    if (owner)
      release(owner)

    if (!unlockedCharacters.value.includes(resultCharacterId))
      unlockedCharacters.value = [...unlockedCharacters.value, resultCharacterId]

    if (!ownedScrollIds.value.includes(scrollId))
      ownedScrollIds.value = [...ownedScrollIds.value, scrollId]

    const isFirstCompletion = !completedScrollIds.value.includes(scrollId)

    if (isFirstCompletion) {
      completedScrollIds.value = [...completedScrollIds.value, scrollId]
      reputation.value += FIRST_SCROLL_COMPLETION_REPUTATION
    }

    completedScrollSolutions.value = {
      ...completedScrollSolutions.value,
      [scrollId]: cloneScrollSolution(solution),
    }

    if (!revealedScrollMapIds.value.includes(scrollId))
      revealedScrollMapIds.value = [...revealedScrollMapIds.value, scrollId]

    recordProgressionEvent(progressionActions.scroll(scrollId).id)
    await syncProgression()
    await save()

    return true
  }

  async function markScrollsRevealedOnMap(scrollIds: readonly string[]) {
    await load()

    const current = new Set(revealedScrollMapIds.value)
    const additions = scrollIds.filter(id => !current.has(id))

    if (additions.length === 0)
      return

    revealedScrollMapIds.value = [...revealedScrollMapIds.value, ...additions]
    await save()
  }

  async function adjustReputation(delta: number) {
    await load()
    const nextReputation = Math.max(0, reputation.value + Math.round(delta))
    const appliedDelta = nextReputation - reputation.value

    if (appliedDelta === 0)
      return 0

    reputation.value = nextReputation
    await save()

    return appliedDelta
  }

  async function recordGuestMemory(input: RecordCustomerMemoryInput) {
    await load()
    customerMemories.value = recordCustomerMemory(customerMemories.value, input)
    await save()
  }

  async function awardEncounterOutcome(input: {
    copperDelta?: number
    reputationDelta?: number
    grantMasterSeal?: boolean
    markExamPassed?: boolean
    bonusScrollId?: string
  }) {
    await load()

    const safeCopper = Math.round(input.copperDelta ?? 0)
    const nextCoins = Math.max(0, coins.value + safeCopper)
    const appliedCopper = nextCoins - coins.value
    coins.value = nextCoins

    const safeRep = Math.round(input.reputationDelta ?? 0)
    const nextRep = Math.max(0, reputation.value + safeRep)
    const appliedRep = nextRep - reputation.value
    reputation.value = nextRep

    if (input.grantMasterSeal)
      masterSealDay.value = day.value

    if (input.markExamPassed && !passedExamDays.value.includes(day.value))
      passedExamDays.value = [...passedExamDays.value, day.value]

    let grantedScrollId: string | undefined

    if (
      input.bonusScrollId
      && scrollCatalog.has(input.bonusScrollId)
      && !ownedScrollIds.value.includes(input.bonusScrollId)
      && !completedScrollIds.value.includes(input.bonusScrollId)
    ) {
      ownedScrollIds.value = [...ownedScrollIds.value, input.bonusScrollId]
      grantedScrollId = input.bonusScrollId
    }

    await save()

    return {
      copperDelta: appliedCopper,
      reputationDelta: appliedRep,
      grantedScrollId,
    }
  }

  async function discoverScreen(screen: string) {
    if (!isLoaded.value)
      await load()

    if (discoveredScreens.value.includes(screen))
      return

    discoveredScreens.value = [...discoveredScreens.value, screen]
    await save()
  }

  async function markHintSeen(hintId: string) {
    if (!isLoaded.value)
      await load()

    if (seenHints.value.includes(hintId))
      return

    seenHints.value = [...seenHints.value, hintId]
    await save()
  }

  /** Купленные и открытые свитками знаки текущего урока. */
  const openCharacters = computed(() => stepOpenCharacterIds(progression.value)
    .filter(id => unlockedCharacters.value.includes(id)))

  const characterLessonOffers = computed(() => getCharacterLessonOfferIds(
    progressionStep.value,
    progression.value,
    unlockedCharacters.value,
    seenHints.value,
    day.value,
  ).map(id => catalog.get(id)).filter(character => character !== undefined))

  function getCharacterLessonPrice(characterId: string): number {
    if (characterId === 'R-shui')
      return 0

    if (progressionStep.value?.chapter === 0 && (characterId === 'R-ni' || characterId === 'R-mai'))
      return Math.min(2, coins.value)

    return 2
  }

  const knownBarterCharacters = computed(() => unlockedCharacters.value
    .map(id => catalog.get(id))
    .filter(character => character !== undefined))

  function getCharacterLessonBarterTerms(characterId: string) {
    const character = characterLessonOffers.value.find(offer => offer.id === characterId)

    if (!character || getCharacterLessonPrice(characterId) === 0)
      return null

    if (progressionStep.value?.chapter === 0) {
      return characterId === 'R-yue'
        ? { tabletCount: 2, themeCount: 1, requiredCharacterIds: ['R-shui', 'R-ri'] }
        : null
    }

    return getLessonBarterTerms(character.strokeCount, knownBarterCharacters.value)
  }

  async function buyCharacterLesson(characterId: string, barterIds?: readonly string[], owner?: string) {
    await load()

    if (!characterLessonOffers.value.some(character => character.id === characterId))
      return false

    if (barterIds) {
      const terms = getCharacterLessonBarterTerms(characterId)
      const knownIds = new Set(unlockedCharacters.value)
      const payment = barterIds.map(id => knownIds.has(id) ? catalog.get(id) : undefined)

      if (!terms || !payment.every(character => character !== undefined) || !matchesLessonBarterTerms(payment, terms)
        || !consumeAvailableCharacters([...barterIds], owner)) {
        return false
      }
    }
    else {
      if (progressionStep.value?.chapter === 0 && characterId === 'R-yue')
        return false

      const price = getCharacterLessonPrice(characterId)

      if (coins.value < price)
        return false

      coins.value -= price
    }

    unlockedCharacters.value = [...unlockedCharacters.value, characterId]
    recordProgressionEvent(progressionActions.lesson(characterId).id)
    await syncProgression()
    await save()

    return true
  }

  /** Номер смены текущего шага. */
  const progressionShift = computed(() => currentProgressionShift(progression.value))

  async function advanceDay(nextShopTraffic = shopTraffic.value) {
    await load()

    // Рассвет каждого дня возвращает запас туши минимум до базового порога (защита от софтлока).
    ink.value = Math.min(inkCapacity.value, getMorningInkAfterDawn(ink.value))

    dailyStudyCharacterIds.value = [...unlockedCharacters.value]
    shopTraffic.value = nextShopTraffic
    day.value += 1
    writingHearts.value = MAX_WRITING_HEARTS
    tutorialStep.value = 'done'
    refreshSrsClock()
    await save()
  }

  async function enrollHskStudyBatch(characterIds: readonly string[]) {
    await load()

    const currentChapter = progressionStep.value?.chapter ?? null
    const known = new Set(unlockedCharacters.value)
    const added = characterIds.filter((id) => {
      if (known.has(id))
        return false

      const char = catalog.get(id)

      if (!char)
        return false

      if (isCampaignCompleteState.value)
        return true

      if (char.hskLevel === 1)
        return currentChapter === null || currentChapter >= 2

      if (char.hskLevel === 2)
        return currentChapter === null || currentChapter >= 4

      if (char.hskLevel === 3)
        return currentChapter === null || currentChapter >= 7

      return false
    })

    if (added.length === 0)
      return false

    unlockedCharacters.value = [...unlockedCharacters.value, ...added]
    dailyStudyCharacterIds.value = [...new Set([...dailyStudyCharacterIds.value, ...added])]

    const nextQuantities = { ...quantities.value }

    for (const id of added)
      nextQuantities[id] = Math.max(1, nextQuantities[id] ?? 0)

    quantities.value = nextQuantities
    refreshSrsClock()
    await save()

    return true
  }

  /**
   * Пропустить обучение: глава 0 закрывается, игрок получает стартовый набор
   * главы 1. Уже заработанное не отнимается — ресурсы и запасы берутся по максимуму.
   */
  async function skipTutorial(): Promise<boolean> {
    await load()

    if (progressionStep.value?.chapter !== 0)
      return false

    const skipCharacters = Object.keys(TUTORIAL_SKIP.quantities)

    quantities.value = {
      ...quantities.value,
      ...Object.fromEntries(Object.entries(TUTORIAL_SKIP.quantities).map(([id, count]) => [id, Math.max(quantity(id), count)])),
    }
    unlockedCharacters.value = [...new Set([...unlockedCharacters.value, ...skipCharacters])]
    dailyStudyCharacterIds.value = [...new Set([...dailyStudyCharacterIds.value, ...skipCharacters])]
    ink.value = Math.min(inkCapacity.value, Math.max(ink.value, TUTORIAL_SKIP.ink))
    coins.value = Math.max(coins.value, TUTORIAL_SKIP.coins)
    reputation.value = Math.max(reputation.value, TUTORIAL_SKIP.reputation)
    day.value = Math.max(day.value, TUTORIAL_SKIP.day)
    tutorialStep.value = 'done'
    discoveredScreens.value = [...new Set([...discoveredScreens.value, ...TUTORIAL_SKIP.discoveredScreens])]
    seenHints.value = [...new Set([...seenHints.value, ...TUTORIAL_SKIP.seenHints])]
    ownedScrollIds.value = [...new Set([...ownedScrollIds.value, ...TUTORIAL_SKIP.ownedScrollIds])]
    completedScrollIds.value = [...new Set([...completedScrollIds.value, ...TUTORIAL_SKIP.completedScrollIds])]
    ownedFormulaIds.value = [...new Set([...ownedFormulaIds.value, ...TUTORIAL_SKIP.ownedFormulaIds])]
    const grantedAmulets = tutorialSkipAmulets().filter(amulet => !craftedAmulets.value.some(crafted => crafted.id === amulet.id))

    craftedAmulets.value = [...craftedAmulets.value, ...grantedAmulets]

    for (const amulet of grantedAmulets)
      phraseJournal.value = addJournalRecord(phraseJournal.value, journalRecordFromAmulet(amulet), amulet.createdAtDay)

    progression.value = completedChapterProgression(0)

    await syncProgression()
    await save()

    return true
  }

  /** Подготовить свиток или формулу, предусмотренные текущим заданием. */
  async function syncProgression() {
    const step = stepAwaitingGrant(progression.value)

    if (!step)
      return

    const scrollId = step.grants?.scroll

    if (scrollId && step.grants?.scrollSource !== 'merchant' && !ownedScrollIds.value.includes(scrollId) && !completedScrollIds.value.includes(scrollId))
      ownedScrollIds.value = [...ownedScrollIds.value, scrollId]

    const formulaId = step.grants?.formula

    if (formulaId === 'F-question' && !hasProgressionAction('trace:C-ma'))
      return

    if (formulaId && !ownedFormulaIds.value.includes(formulaId))
      ownedFormulaIds.value = [...ownedFormulaIds.value, formulaId]

    progression.value = markStepStarted(progression.value, step.id)
    await save()
  }

  /** Записать учебное действие: состояние меняется, выдача шагов синхронизируется. */
  async function recordProgression(actionId: string) {
    await load()

    const next = recordProgressionAction(progression.value, actionId)

    if (next !== progression.value)
      progression.value = next

    await syncProgression()
    await save()
  }

  function recordProgressionEvent(actionId: string) {
    const next = recordProgressionAction(progression.value, actionId)

    if (next !== progression.value)
      progression.value = next
  }

  async function setQuantity(id: string, count: number) {
    await load()

    if (!catalog.has(id) || !Number.isSafeInteger(count) || count < 0)
      throw new Error('Количество должно быть целым и неотрицательным')

    quantities.value = { ...quantities.value, [id]: count }

    if (count > 0 && !unlockedCharacters.value.includes(id))
      unlockedCharacters.value.push(id)

    await save()
  }

  async function setAllQuantities(count: number) {
    await load()

    if (!Number.isSafeInteger(count) || count < 0)
      throw new Error('Количество должно быть целым и неотрицательным')

    quantities.value = Object.fromEntries(allCharacters.map(character => [character.id, count]))

    if (count > 0)
      unlockedCharacters.value = allCharacters.map(character => character.id)

    await save()
  }

  async function setUnlocked(id: string, unlocked: boolean) {
    await load()

    if (!catalog.has(id))
      return

    unlockedCharacters.value = unlocked ? [...new Set([...unlockedCharacters.value, id])] : unlockedCharacters.value.filter(item => item !== id)

    if (!unlocked)
      quantities.value = { ...quantities.value, [id]: 0 }

    await save()
  }

  async function replaceState(snapshot: Omit<GameState, 'id'>) {
    await load()

    restoreState(snapshot)
    reservations.value = {}
    await syncProgression()
    await save()
  }

  function reset() {
    return replaceState(createInitialGameState())
  }

  return {
    ink,
    dailyStudyCharacters,
    inkCapacity,
    coins,
    reputation,
    day,
    shopTraffic,
    tutorialStep,
    discoveredScreens,
    seenHints,
    completedOrderIds,
    unlockedCharacters,
    quantities,
    writingHearts,
    srsProgress,
    srsClockMs,
    refreshSrsClock,
    enrollHskStudyBatch,
    ownedScrollIds,
    completedScrollIds,
    completedScrollSolutions,
    revealedScrollMapIds,
    markScrollsRevealedOnMap,
    ownedFormulaIds,
    craftedAmulets,
    phraseJournal,
    customerMemories,
    masterSealDay,
    passedExamDays,
    hasMasterSealToday,
    hasPassedExamToday,
    recordGuestMemory,
    awardEncounterOutcome,
    recordPhrase,
    progression,
    progressionStep,
    progressionShift,
    openSections,
    isFreeSynthesisUnlocked,
    isCampaignComplete: isCampaignCompleteState,
    hasProgressionAction,
    canBuySvo,
    openCharacters,
    characterLessonOffers,
    buyCharacterLesson,
    getCharacterLessonPrice,
    getCharacterLessonBarterTerms,
    canBuyMerchantStock,
    entries,
    isLoaded,
    error,
    load,
    save,
    quantity,
    availableQuantity,
    reserve,
    release,
    addCharacter,
    exchange,
    canSynthesizeCharacter,
    sellCharacter,
    purchaseMerchantOffer,
    consumeAvailableCharacters,
    craftAmulet,
    sellAmulet,
    meaningReviewsToday,
    totalInkReviewsToday,
    unlockedCompoundWords,
    dueMeaningReviewIds,
    overdueMeaningReviewIds,
    dueWordReviewIds,
    wordReviewProgress,
    meaningReviewProgress,
    answerMeaningReview,
    answerExtraMeaningReview,
    answerWordReview,
    recordWritingOutcome,
    recordProgression,
    completeScroll,
    adjustReputation,
    discoverScreen,
    markHintSeen,
    advanceDay,
    skipTutorial,
    syncProgression,
    setQuantity,
    setAllQuantities,
    setUnlocked,
    replaceState,
    reset,
  }
})
