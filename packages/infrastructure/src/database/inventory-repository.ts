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
        return {
          ...state,
          reputation: state.reputation ?? initialInventory.reputation,
          day: state.day ?? initialInventory.day,
          completedOrderIds: state.completedOrderIds ?? [],
        }
      }

      // Дефолтное состояние при первом запуске
      const defaultState: GameState = {
        id: 1,
        ink: initialInventory.ink,
        coins: initialInventory.coins,
        reputation: initialInventory.reputation,
        day: initialInventory.day,
        completedOrderIds: [],
        unlockedCharacters: Object.keys(initialInventory.quantities),
        quantities: { ...initialInventory.quantities },
      }

      await db.gameState.add(defaultState)

      return defaultState
    },
  }
}
