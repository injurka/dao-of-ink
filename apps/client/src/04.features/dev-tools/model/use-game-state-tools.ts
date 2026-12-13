import type { CharacterData } from '@dao-of-ink/data'
import type { GameStatePreset, GameStateSnapshot } from './game-state-presets'
import { allCharacters } from '@dao-of-ink/data'

export type CharacterFilter = 'all' | 'unlocked' | 'in-stock'

export interface GameStateToolsState {
  query: string
  filter: CharacterFilter
  visibleLimit: number
  bulkQuantity: number
  ink: number
  coins: number
  reputation: number
  day: number
  busy: boolean
  notice: { kind: 'success' | 'error', text: string } | null
}

export interface GameStateToolsStats {
  catalogCount: number
  unlockedCount: number
  stockedCount: number
  totalCopies: number
  ink: number
  coins: number
}

export interface GameStateCharacterState {
  unlocked: boolean
  quantity: number
  available: number
}

export interface GameStateInventoryPort {
  ink: number
  inkCapacity: number
  coins: number
  reputation: number
  day: number
  unlockedCharacters: string[]
  quantities: Record<string, number>
  isLoaded: boolean
  quantity: (id: string) => number
  availableQuantity: (id: string) => number
  load: () => Promise<void>
  save: () => Promise<void>
  setAllQuantities: (quantity: number) => Promise<void>
  replaceState: (snapshot: GameStateSnapshot) => Promise<void>
  reset: () => Promise<void>
  skipTutorial: () => Promise<boolean>
  setUnlocked: (id: string, unlocked: boolean) => Promise<void>
  setQuantity: (id: string, quantity: number) => Promise<void>
}

export interface GameStateToolsDependencies {
  inventory: GameStateInventoryPort
  isGameplayBusy: () => boolean
  resetSession: () => void
}

export interface GameStateTools {
  state: Readonly<GameStateToolsState>
  isReady: boolean
  canApplyPreset: boolean
  filteredCharacters: CharacterData[]
  visibleCharacters: CharacterData[]
  hasMore: boolean
  stats: GameStateToolsStats
  characterState: (id: string) => GameStateCharacterState
  initialize: () => Promise<void>
  syncResourceDrafts: () => void
  saveResources: () => Promise<void>
  applyBatchQuantity: () => Promise<void>
  clearQuantities: () => Promise<void>
  resetSlot: () => Promise<void>
  restartGame: () => Promise<void>
  skipTutorial: () => Promise<void>
  applyPreset: (preset: GameStatePreset) => Promise<void>
  setQuery: (query: string) => void
  setFilter: (filter: CharacterFilter) => void
  setResourceDraft: (resource: 'ink' | 'coins' | 'reputation' | 'day', value: number) => void
  setBatchQuantity: (quantity: number) => void
  setCharacterUnlocked: (id: string, unlocked: boolean) => Promise<void>
  setCharacterQuantity: (id: string, quantity: number) => Promise<void>
  showMore: () => void
}

export function useGameStateTools({ inventory, isGameplayBusy, resetSession }: GameStateToolsDependencies): GameStateTools {
  const state = reactive<GameStateToolsState>({
    query: '',
    filter: 'all',
    visibleLimit: 80,
    bulkQuantity: 8,
    ink: 0,
    coins: 0,
    reputation: 0,
    day: 0,
    busy: false,
    notice: null,
  })

  const filteredCharacters = computed(() => {
    const search = state.query.trim().toLowerCase()

    return allCharacters.filter((character) => {
      if (state.filter === 'unlocked' && !inventory.unlockedCharacters.includes(character.id))
        return false

      if (state.filter === 'in-stock' && inventory.quantity(character.id) <= 0)
        return false

      return !search || `${character.id} ${character.char} ${character.translation} ${character.pinyin}`.toLowerCase().includes(search)
    })
  })

  const stats = computed<GameStateToolsStats>(() => {
    const quantities = Object.values(inventory.quantities)
    const stockedCount = quantities.filter(quantity => quantity > 0).length
    const totalCopies = quantities.reduce((sum, quantity) => sum + quantity, 0)

    return {
      catalogCount: allCharacters.length,
      unlockedCount: inventory.unlockedCharacters.length,
      stockedCount,
      totalCopies,
      ink: inventory.ink,
      coins: inventory.coins,
    }
  })

  async function run(action: () => Promise<void>, successMessage: string) {
    if (state.busy)
      return

    state.busy = true
    state.notice = null

    try {
      await action()
      state.notice = { kind: 'success', text: successMessage }
    }
    catch (cause) {
      state.notice = {
        kind: 'error',
        text: cause instanceof Error ? cause.message : 'Не удалось выполнить действие',
      }
    }
    finally {
      state.busy = false
    }
  }

  function syncResourceDrafts() {
    state.ink = inventory.ink
    state.coins = inventory.coins
    state.reputation = inventory.reputation
    state.day = inventory.day
  }

  function setQuery(query: string) {
    state.query = query
    state.visibleLimit = 80
  }

  function setFilter(filter: CharacterFilter) {
    state.filter = filter
    state.visibleLimit = 80
  }

  function setResourceDraft(resource: 'ink' | 'coins' | 'reputation' | 'day', value: number) {
    state[resource] = value
  }

  function setBatchQuantity(quantity: number) {
    state.bulkQuantity = quantity
  }

  async function initialize() {
    state.busy = true

    try {
      await inventory.load()
      syncResourceDrafts()
    }
    catch (cause) {
      state.notice = {
        kind: 'error',
        text: cause instanceof Error ? cause.message : 'Не удалось загрузить состояние игры',
      }
    }
    finally {
      state.busy = false
    }
  }

  async function saveResources() {
    await run(async () => {
      if (![state.ink, state.coins, state.reputation, state.day].every(value => Number.isSafeInteger(value) && value >= 0))
        throw new Error('Укажите целые неотрицательные значения')

      if (state.ink > inventory.inkCapacity)
        throw new Error(`Вместимость флакона — ${inventory.inkCapacity}`)

      inventory.ink = state.ink
      inventory.coins = state.coins
      inventory.reputation = state.reputation
      inventory.day = state.day
      await inventory.save()
    }, 'Ресурсы и прогресс сохранены')
  }

  async function applyBatchQuantity() {
    await run(async () => {
      if (!Number.isSafeInteger(state.bulkQuantity) || state.bulkQuantity < 0)
        throw new Error('Количество должно быть целым и неотрицательным')

      await inventory.setAllQuantities(state.bulkQuantity)
    }, `Для каталога установлено: ${state.bulkQuantity}`)
  }

  async function clearQuantities() {
    await run(() => inventory.setAllQuantities(0), 'Запасы очищены')
  }

  async function resetSlot() {
    await run(async () => {
      if (isGameplayBusy())
        throw new Error('Дождитесь завершения игрового действия')

      await inventory.reset()
      resetSession()
      syncResourceDrafts()
    }, 'Состояние слота сброшено')
  }

  async function restartGame() {
    await run(async () => {
      if (isGameplayBusy())
        throw new Error('Дождитесь завершения игрового действия')

      await inventory.reset()
      window.location.reload()
    }, 'Игра сброшена')
  }

  async function skipTutorial() {
    await run(async () => {
      if (isGameplayBusy())
        throw new Error('Дождитесь завершения игрового действия')

      if (!await inventory.skipTutorial())
        throw new Error('Обучение уже пройдено')

      resetSession()
      syncResourceDrafts()
    }, 'Обучение пропущено')
  }

  async function applyPreset(preset: GameStatePreset) {
    if (!inventory.isLoaded || isGameplayBusy())
      return

    await run(async () => {
      await inventory.replaceState(preset.snapshot)
      resetSession()
      syncResourceDrafts()
    }, `Загружен пресет «${preset.title}»`)
  }

  async function setCharacterUnlocked(id: string, unlocked: boolean) {
    await run(() => inventory.setUnlocked(id, unlocked), 'Каталог обновлён')
  }

  async function setCharacterQuantity(id: string, quantity: number) {
    await run(() => inventory.setQuantity(id, quantity), 'Количество обновлено')
  }

  const tools: GameStateTools = {
    state,
    get isReady() {
      return inventory.isLoaded
    },
    get canApplyPreset() {
      return inventory.isLoaded && !state.busy && !isGameplayBusy()
    },
    get filteredCharacters() {
      return filteredCharacters.value
    },
    get visibleCharacters() {
      return filteredCharacters.value.slice(0, state.visibleLimit)
    },
    get hasMore() {
      return filteredCharacters.value.length > state.visibleLimit
    },
    get stats() {
      return stats.value
    },
    characterState(id) {
      return {
        unlocked: inventory.unlockedCharacters.includes(id),
        quantity: inventory.quantity(id),
        available: inventory.availableQuantity(id),
      }
    },
    initialize,
    syncResourceDrafts,
    saveResources,
    applyBatchQuantity,
    clearQuantities,
    resetSlot,
    restartGame,
    skipTutorial,
    applyPreset,
    setQuery,
    setFilter,
    setResourceDraft,
    setBatchQuantity,
    setCharacterUnlocked,
    setCharacterQuantity,
    showMore() {
      state.visibleLimit += 80
    },
  }

  return tools
}
