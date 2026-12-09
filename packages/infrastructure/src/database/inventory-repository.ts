import type { DaoDatabaseType, GameState } from './dao-database'
import { initialInventory } from '@dao-of-ink/data'
import { createDaoDatabase } from './dao-database'

export interface InventoryRepository {
  saveState: (state: Omit<GameState, 'id'>) => Promise<void>
  loadState: () => Promise<GameState>
}

export function createInventoryRepository(db: DaoDatabaseType = createDaoDatabase()): InventoryRepository {
  return {
    saveState: async (state: Omit<GameState, 'id'>): Promise<void> => {
      // Сохраняем всегда под ID = 1 (один слот сохранения)
      await db.gameState.put({ id: 1, ...state })
    },

    loadState: async (): Promise<GameState> => {
      const state = await db.gameState.get(1)

      if (state) {
        const rawStep = state.tutorialStep as string | undefined
        const normalizedStep = rawStep === 'craft' ? 'scroll' : (state.tutorialStep ?? 'done')
        const ownedScrollIds = state.ownedScrollIds ?? [...initialInventory.ownedScrollIds]

        return {
          ...state,
          reputation: state.reputation ?? initialInventory.reputation,
          day: state.day ?? initialInventory.day,
          tutorialStep: normalizedStep,
          discoveredScreens: state.discoveredScreens ?? ['book', 'scroll'],
          seenHints: state.seenHints ?? [],
          completedOrderIds: state.completedOrderIds ?? [],
          srsProgress: state.srsProgress ?? {},
          ownedScrollIds: normalizedStep === 'scroll' && !ownedScrollIds.includes('scroll-lin')
            ? [...ownedScrollIds, 'scroll-lin']
            : ownedScrollIds,
          completedScrollIds: state.completedScrollIds ?? [...initialInventory.completedScrollIds],
          ownedFormulaIds: state.ownedFormulaIds ?? [...initialInventory.ownedFormulaIds],
          craftedAmulets: state.craftedAmulets ?? [],
        }
      }

      // Дефолтное состояние при первом запуске
      const defaultState: GameState = {
        id: 1,
        ink: initialInventory.ink,
        coins: initialInventory.coins,
        reputation: initialInventory.reputation,
        day: initialInventory.day,
        tutorialStep: initialInventory.tutorialStep,
        discoveredScreens: [...initialInventory.discoveredScreens],
        seenHints: [...initialInventory.seenHints],
        completedOrderIds: [],
        unlockedCharacters: Object.keys(initialInventory.quantities),
        quantities: { ...initialInventory.quantities },
        srsProgress: {},
        ownedScrollIds: [...initialInventory.ownedScrollIds],
        completedScrollIds: [...initialInventory.completedScrollIds],
        ownedFormulaIds: [...initialInventory.ownedFormulaIds],
        craftedAmulets: [],
      }

      await db.gameState.add(defaultState)

      return defaultState
    },
  }
}
