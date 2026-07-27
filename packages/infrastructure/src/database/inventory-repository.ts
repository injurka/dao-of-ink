import type { DaoDatabaseType, GameState } from './dao-database'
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
      if (state)
        return state

      // Дефолтное состояние при первом запуске
      const defaultState: GameState = {
        id: 1,
        ink: 100,
        coins: 0,
        unlockedCharacters: ['R-mu', 'R-huo', 'R-shui', 'R-xin', 'R-shi', 'R-kou'], // Базовые радикалы из tier0
      }
      await db.gameState.add(defaultState)

      return defaultState
    },
  }
}
