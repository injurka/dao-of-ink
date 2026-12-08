import type { GameState } from '@dao-of-ink/infrastructure'
import { allCharacters, initialInventory } from '@dao-of-ink/data'
import { consumeCharacters, countCharacters, creditCharacters, exchangeCharacters } from '@dao-of-ink/domain'
import { createInventoryRepository } from '@dao-of-ink/infrastructure'

export const useInventoryStore = defineStore('inventory', () => {
  const repo = createInventoryRepository()

  const catalog = new Map(allCharacters.map(character => [character.id, character]))

  const ink = ref(0)

  const coins = ref(0)

  const reputation = ref(0)

  const day = ref(1)

  const completedOrderIds = ref<string[]>([])

  const unlockedCharacters = ref<string[]>([])

  const quantities = ref<Record<string, number>>({})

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

  function restoreState(state: Omit<GameState, 'id'>) {
    ink.value = state.ink
    coins.value = state.coins
    reputation.value = state.reputation ?? initialInventory.reputation
    day.value = state.day ?? initialInventory.day
    completedOrderIds.value = [...(state.completedOrderIds ?? [])]
    unlockedCharacters.value = [...state.unlockedCharacters]
    quantities.value = { ...state.quantities }
  }

  function load() {
    if (isLoaded.value)
      return Promise.resolve()

    loading ??= repo.loadState().then((state) => {
      restoreState(state)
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
      coins: coins.value,
      reputation: reputation.value,
      day: day.value,
      completedOrderIds: [...completedOrderIds.value],
      unlockedCharacters: [...unlockedCharacters.value],
      quantities: { ...quantities.value },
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

  async function addCharacter(id: string, count = 1) {
    await load()

    if (!catalog.has(id) || !Number.isSafeInteger(count) || count <= 0 || !Number.isSafeInteger(quantity(id) + count))
      return false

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
    reputationReward: number,
    owner?: string,
  ) {
    await load()

    if (!catalog.has(characterId) || availableQuantity(characterId, owner) < 1)
      return false

    const next = consumeCharacters(quantities.value, [characterId])

    if (!next)
      return false

    quantities.value = next

    if (owner)
      release(owner)

    coins.value = Math.max(0, coins.value + Math.max(0, Math.round(copperReward)))
    reputation.value = Math.max(0, reputation.value + Math.max(0, Math.round(reputationReward)))

    await save()

    return true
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

  async function purchaseMerchantOffer(priceCopper: number, inkAmount = 0, items: { characterId: string, quantity: number }[] = []) {
    await load()

    if (!Number.isSafeInteger(priceCopper) || priceCopper < 0 || coins.value < priceCopper)
      return false

    if (items.some(item => !catalog.has(item.characterId)))
      return false

    let nextQuantities = quantities.value

    if (items.length > 0) {
      const credited = creditCharacters(quantities.value, items)

      if (!credited)
        return false

      nextQuantities = credited
    }

    coins.value -= priceCopper

    if (inkAmount > 0)
      ink.value += inkAmount

    quantities.value = nextQuantities

    for (const item of items) {
      if (!unlockedCharacters.value.includes(item.characterId))
        unlockedCharacters.value.push(item.characterId)
    }

    await save()

    return true
  }

  async function advanceDay() {
    await load()
    day.value += 1
    await save()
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
    restoreState(snapshot)
    reservations.value = {}
  }

  function reset() {
    return replaceState({
      ...initialInventory,
      completedOrderIds: [],
      unlockedCharacters: Object.keys(initialInventory.quantities),
    })
  }

  return {
    ink,
    coins,
    reputation,
    day,
    completedOrderIds,
    unlockedCharacters,
    quantities,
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
    advanceDay,
    setQuantity,
    setAllQuantities,
    setUnlocked,
    replaceState,
    reset,
  }
})
