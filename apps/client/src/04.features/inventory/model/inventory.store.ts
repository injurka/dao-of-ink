import type { CraftedAmulet, MeaningReviewDays, ProgressionState, SrsCardProgress, SrsProgressMap, TutorialStep } from '@dao-of-ink/domain'
import type { GameState } from '@dao-of-ink/infrastructure'
import { allCharacters, getRosterLessonsUpToDayFrom, initialInventory, mysteryScrolls, progressionActions } from '@dao-of-ink/data'
import {
  campaignCompletionId,
  consumeCharacters,
  countCharacters,
  countMeaningReviewsToday,
  createProgressionState,
  creditCharacters,
  currentProgressionShift,
  currentProgressionStep,
  exchangeCharacters,
  getDailyMeaningReviewIds,
  getMeaningReviewInk,
  getMorningInkAfterDawn,
  hasCompletedCampaignScene,
  isProgressionActionDone,
  lastPlanChapter,
  markStepStarted,
  migrateProgressionFromLegacy,
  openProgressionSections,
  recordProgressionAction,
  SPELL_FORMULAS,
  stepAwaitingGrant,
  stepOpenCharacterIds,
} from '@dao-of-ink/domain'
import { createInventoryRepository } from '@dao-of-ink/infrastructure'

export interface WritingOutcomeRecordInput {
  characterId: string | null
  tabletsEarned: number
  inkCost: number
  reputationEarned: number
  srsCard?: SrsCardProgress | null
  /** Чем была удачная попытка: пропись по образцу или повторение по памяти. */
  learningAction?: 'trace' | 'recall'
}

export const useInventoryStore = defineStore('inventory', () => {
  const repo = createInventoryRepository()

  const catalog = new Map(allCharacters.map(character => [character.id, character]))

  const scrollCatalog = new Set(mysteryScrolls.map(scroll => scroll.id))

  const formulaCatalog = new Set<string>(SPELL_FORMULAS.map(formula => formula.id))

  const ink = ref(0)
  const inkCapacity = ref(initialInventory.inkCapacity)

  const coins = ref(0)

  const reputation = ref(0)

  const day = ref(1)

  const tutorialStep = ref<TutorialStep>(initialInventory.tutorialStep)

  const discoveredScreens = ref<string[]>([...initialInventory.discoveredScreens])

  const seenHints = ref<string[]>([...initialInventory.seenHints])

  const completedOrderIds = ref<string[]>([])

  const unlockedCharacters = ref<string[]>([])

  const quantities = ref<Record<string, number>>({})

  const srsProgress = ref<SrsProgressMap>({})
  const meaningReviewDays = ref<MeaningReviewDays>({})

  const ownedScrollIds = ref<string[]>([])

  const completedScrollIds = ref<string[]>([])

  const ownedFormulaIds = ref<string[]>([])

  const craftedAmulets = ref<CraftedAmulet[]>([])

  /**
   * Прогресс по учебным шагам. Шаги ещё не ведут выдачу знаков — это делает календарь,
   * но факты действий уже копятся в сохранении, чтобы переключение было одним коммитом.
   */
  const progression = ref<ProgressionState>(createProgressionState())

  const reservations = ref<Record<string, Record<string, number>>>({})

  const isLoaded = ref(false)

  const error = ref<string | null>(null)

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

  const hasProgressionAction = (actionId: string) => isProgressionActionDone(progression.value, actionId)

  const meaningReviewsToday = computed(() => countMeaningReviewsToday(meaningReviewDays.value, day.value))
  const dueMeaningReviewIds = computed(() => getDailyMeaningReviewIds(unlockedCharacters.value.filter(id => catalog.get(id)?.translation.trim()), meaningReviewDays.value, day.value))

  function restoreState(state: Omit<GameState, 'id'>) {
    inkCapacity.value = state.inkCapacity ?? Math.max(initialInventory.inkCapacity, state.ink)
    ink.value = Math.min(state.ink, inkCapacity.value)
    coins.value = state.coins
    reputation.value = state.reputation ?? initialInventory.reputation
    day.value = state.day ?? initialInventory.day
    const rawStep = state.tutorialStep as string | undefined
    tutorialStep.value = rawStep === 'craft' || rawStep === 'scroll' ? 'write' : (state.tutorialStep ?? 'done')
    discoveredScreens.value = [...(state.discoveredScreens ?? [])]
    seenHints.value = [...(state.seenHints ?? [])]
    completedOrderIds.value = [...(state.completedOrderIds ?? [])]
    unlockedCharacters.value = [...state.unlockedCharacters]
    quantities.value = { ...state.quantities }
    meaningReviewDays.value = { ...state.meaningReviewDays }
    srsProgress.value = Object.fromEntries(Object.entries(state.srsProgress ?? {}).map(([id, card]) => [id, { ...card }]))
    ownedScrollIds.value = [...(state.ownedScrollIds ?? initialInventory.ownedScrollIds)]
    completedScrollIds.value = [...(state.completedScrollIds ?? [])]
    ownedFormulaIds.value = [...(state.ownedFormulaIds ?? initialInventory.ownedFormulaIds)]
    craftedAmulets.value = (state.craftedAmulets ?? []).map(amulet => ({
      ...amulet,
      characterIds: [...amulet.characterIds],
    }))
    progression.value = state.progression
      ? {
          version: state.progression.version,
          completedActionIds: [...state.progression.completedActionIds],
          startedStepIds: [...state.progression.startedStepIds],
        }
      // Снимок без прогресса (пресет разработчика, импорт) переносим по фактам сейва.
      : migrateProgressionFromLegacy({
          unlockedCharacterIds: state.unlockedCharacters,
          srsProgress: state.srsProgress ?? {},
          completedScrollIds: state.completedScrollIds ?? [],
          completedOrderIds: state.completedOrderIds ?? [],
          craftedAmuletTexts: (state.craftedAmulets ?? []).map(amulet => amulet.text),
          firstTradeSceneId: 'NPC-farmer-day1',
        })

    // Старый клиент завершал обучение лавки без записи продажи в учебный план.
    const firstSale = progressionActions.sell('R-shui').id
    const restoreFirstSale = !hasProgressionAction(firstSale)
      && (hasCompletedCampaignScene(completedOrderIds.value, 'NPC-farmer-day1')
        || (state.tutorialStep === 'done' && hasProgressionAction(progressionActions.trace('R-shui').id)))

    if (restoreFirstSale)
      recordProgressionEvent(firstSale)

    return restoreFirstSale
  }

  function load() {
    if (isLoaded.value)
      return Promise.resolve()

    loading ??= repo.loadState().then(async (state) => {
      const repaired = restoreState(state)
      await syncProgression()

      if (repaired)
        await save()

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
      tutorialStep: tutorialStep.value,
      discoveredScreens: [...discoveredScreens.value],
      seenHints: [...seenHints.value],
      completedOrderIds: [...completedOrderIds.value],
      unlockedCharacters: [...unlockedCharacters.value],
      quantities: { ...quantities.value },
      meaningReviewDays: { ...meaningReviewDays.value },
      srsProgress: Object.fromEntries(Object.entries(srsProgress.value).map(([id, card]) => [id, { ...card }])),
      ownedScrollIds: [...ownedScrollIds.value],
      completedScrollIds: [...completedScrollIds.value],
      ownedFormulaIds: [...ownedFormulaIds.value],
      craftedAmulets: craftedAmulets.value.map(amulet => ({
        ...amulet,
        characterIds: [...amulet.characterIds],
      })),
      progression: {
        version: progression.value.version,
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

  async function exchange(ingredients: string[], resultId: string, owner?: string) {
    await load()

    if (!catalog.has(resultId))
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

      if (storyCustomerId === 'NPC-farmer-day1')
        tutorialStep.value = 'done'

      await syncProgression()
    }

    await save()

    return appliedReputationDelta
  }

  async function fulfillOrder(
    orderId: string,
    requiredIds: string[],
    copperReward: number,
    reputationReward: number,
  ) {
    await load()

    if (completedOrderIds.value.includes(orderId))
      return false

    const needed = countCharacters(requiredIds)

    if (Object.entries(needed).some(([id, count]) => !catalog.has(id) || availableQuantity(id) < count))
      return false

    const next = consumeCharacters(quantities.value, requiredIds)

    if (!next)
      return false

    quantities.value = next
    completedOrderIds.value = [...completedOrderIds.value, orderId]
    coins.value = Math.max(0, coins.value + Math.max(0, Math.round(copperReward)))
    reputation.value = Math.max(0, reputation.value + Math.max(0, Math.round(reputationReward)))

    await save()

    return true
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

    if (items.some(item => !catalog.has(item.characterId)))
      return false

    if (scrollId && (!scrollCatalog.has(scrollId) || ownedScrollIds.value.includes(scrollId) || completedScrollIds.value.includes(scrollId)))
      return false

    if (formulaId && (!formulaCatalog.has(formulaId) || ownedFormulaIds.value.includes(formulaId)))
      return false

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

  async function craftAmulet(amulet: CraftedAmulet, ingredientIds: string[], owner?: string) {
    await load()

    if (!consumeAvailableCharacters(ingredientIds, owner))
      return false

    craftedAmulets.value = [{ ...amulet, characterIds: [...amulet.characterIds] }, ...craftedAmulets.value]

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

    if (storyCustomerId)
      completedOrderIds.value = [...completedOrderIds.value, campaignCompletionId(storyCustomerId, day.value)]

    await save()

    return true
  }

  function answerMeaningReview(characterId: string, reviewDay: number, correct: boolean) {
    if (!isLoaded.value || reviewDay !== day.value || !dueMeaningReviewIds.value.includes(characterId))
      return null

    const inkEarned = getMeaningReviewInk(correct, ink.value, inkCapacity.value)
    meaningReviewDays.value = { ...meaningReviewDays.value, [characterId]: reviewDay }
    ink.value += inkEarned

    if (!seenHints.value.includes('writing-review'))
      seenHints.value = [...seenHints.value, 'writing-review']

    return { inkEarned, saved: save() }
  }

  async function recordWritingOutcome(record: WritingOutcomeRecordInput) {
    await load()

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

    ink.value = Math.max(0, ink.value - safeInkCost)

    if (record.reputationEarned > 0)
      reputation.value += Math.round(record.reputationEarned)

    if (record.srsCard) {
      srsProgress.value = {
        ...srsProgress.value,
        [record.srsCard.characterId]: { ...record.srsCard },
      }
    }

    if (record.characterId && record.learningAction) {
      const action = record.learningAction === 'recall'
        ? progressionActions.recall(record.characterId)
        : progressionActions.trace(record.characterId)

      recordProgressionEvent(action.id)

      if (action.id === 'trace:R-shui' && tutorialStep.value === 'write')
        tutorialStep.value = 'sell'

      await syncProgression()
    }

    await save()

    return true
  }

  async function completeScroll(
    scrollId: string,
    ingredients: string[],
    resultCharacterId: string,
    owner?: string,
    reputationReward = 3,
  ) {
    await load()

    if (!catalog.has(resultCharacterId) || !scrollCatalog.has(scrollId))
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

      if (reputationReward > 0)
        reputation.value += Math.round(reputationReward)
    }

    recordProgressionEvent(progressionActions.scroll(scrollId).id)
    await syncProgression()
    await save()

    return true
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

  /** Текущий учебный шаг выводится из сохранённых действий и не дублируется в сохранении. */
  const progressionStep = computed(() => currentProgressionStep(progression.value))

  /** Знаки текущего шага, которых ещё нет в запасе: их можно прописывать первыми. */
  const openCharacters = computed(() => stepOpenCharacterIds(progression.value))

  /** Номер смены текущего шага и открытые шагами разделы. */
  const progressionShift = computed(() => currentProgressionShift(progression.value))

  const openSections = computed(() => openProgressionSections(progression.value))

  async function advanceDay() {
    await load()
    day.value += 1
    tutorialStep.value = 'done'
    ink.value = getMorningInkAfterDawn(ink.value)
    await syncProgression()
    await save()
  }

  /**
   * Выдать знаки текущего учебного шага.
   *
   * Источник новых знаков один: шаг плана (`progressionPlan`), а не календарь.
   * Шаг выдаётся ровно один раз: знаки, свиток и формула из `grants` фиксируются
   * в `progression.startedStepIds`. Поздние главы, которых нет в плане, по-прежнему
   * идут календарём ростера.
   */
  async function syncProgression() {
    let changed = false
    const known = new Set(unlockedCharacters.value)

    for (;;) {
      const step = stepAwaitingGrant(progression.value)

      if (!step)
        break

      const fresh = step.newCharacters.filter(id => !known.has(id))

      if (fresh.length > 0) {
        const next = { ...quantities.value }

        for (const id of fresh) {
          next[id] = (next[id] ?? 0) + 1
          known.add(id)
        }

        quantities.value = next
        unlockedCharacters.value = [...unlockedCharacters.value, ...fresh]
      }

      const scrollId = step.grants?.scroll

      if (scrollId && !ownedScrollIds.value.includes(scrollId) && !completedScrollIds.value.includes(scrollId))
        ownedScrollIds.value = [...ownedScrollIds.value, scrollId]

      const formulaId = step.grants?.formula

      if (formulaId && !ownedFormulaIds.value.includes(formulaId))
        ownedFormulaIds.value = [...ownedFormulaIds.value, formulaId]

      progression.value = markStepStarted(progression.value, step.id)
      changed = true
    }

    if (!currentProgressionStep(progression.value)) {
      const late = getRosterLessonsUpToDayFrom(day.value, lastPlanChapter() + 1)
        .flatMap(lesson => lesson.characters)
        .filter(id => !known.has(id))

      if (late.length > 0) {
        const next = { ...quantities.value }

        for (const id of late)
          next[id] = (next[id] ?? 0) + 1

        quantities.value = next
        unlockedCharacters.value = [...unlockedCharacters.value, ...late]
        changed = true
      }
    }

    if (changed)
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

    await persistState(snapshot)
    const repaired = restoreState(snapshot)
    reservations.value = {}

    if (repaired) {
      await syncProgression()
      await save()
    }
  }

  function reset() {
    return replaceState({
      ...initialInventory,
      tutorialStep: initialInventory.tutorialStep,
      discoveredScreens: [...initialInventory.discoveredScreens],
      seenHints: [...initialInventory.seenHints],
      completedOrderIds: [],
      unlockedCharacters: Object.keys(initialInventory.quantities),
      srsProgress: {},
      ownedScrollIds: [...initialInventory.ownedScrollIds],
      completedScrollIds: [...initialInventory.completedScrollIds],
      ownedFormulaIds: [...initialInventory.ownedFormulaIds],
      craftedAmulets: [],
      progression: createProgressionState(),
    })
  }

  return {
    ink,
    inkCapacity,
    coins,
    reputation,
    day,
    tutorialStep,
    discoveredScreens,
    seenHints,
    completedOrderIds,
    unlockedCharacters,
    quantities,
    srsProgress,
    ownedScrollIds,
    completedScrollIds,
    ownedFormulaIds,
    craftedAmulets,
    progression,
    progressionStep,
    progressionShift,
    openSections,
    hasProgressionAction,
    openCharacters,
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
    sellCharacter,
    fulfillOrder,
    purchaseMerchantOffer,
    consumeAvailableCharacters,
    craftAmulet,
    sellAmulet,
    meaningReviewsToday,
    dueMeaningReviewIds,
    answerMeaningReview,
    recordWritingOutcome,
    recordProgression,
    completeScroll,
    adjustReputation,
    discoverScreen,
    markHintSeen,
    advanceDay,
    syncProgression,
    setQuantity,
    setAllQuantities,
    setUnlocked,
    replaceState,
    reset,
  }
})
