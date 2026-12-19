import type { DaoDatabaseType, GameState } from './dao-database'
import { initialInventory } from '@dao-of-ink/data'
import { createProgressionState, initialShopTraffic } from '@dao-of-ink/domain'
import { createDaoDatabase } from './dao-database'

const SAVE_SLOT_ID = 1

export class SaveConflictError extends Error {
  constructor() {
    super('Прогресс изменён в другой вкладке')
  }
}

export interface InventoryRepository {
  saveState: (state: Omit<GameState, 'id'>) => Promise<void>
  loadState: () => Promise<GameState>
}

export function createInitialGameState(): Omit<GameState, 'id'> {
  const startingCharacters = Object.keys(initialInventory.quantities)

  return {
    ...initialInventory,
    shopShift: null,
    shopTraffic: { ...initialShopTraffic },
    discoveredScreens: [...initialInventory.discoveredScreens],
    seenHints: [...initialInventory.seenHints],
    completedOrderIds: [],
    unlockedCharacters: startingCharacters,
    quantities: { ...initialInventory.quantities },
    srsProgress: {},
    meaningReviewDays: {},
    meaningReviewProgress: {},
    wordReviewDays: {},
    wordReviewProgress: {},
    dailyStudyCharacterIds: [...startingCharacters],
    ownedScrollIds: [...initialInventory.ownedScrollIds],
    completedScrollIds: [...initialInventory.completedScrollIds],
    completedScrollSolutions: {},
    revealedScrollMapIds: [],
    ownedFormulaIds: [...initialInventory.ownedFormulaIds],
    craftedAmulets: [],
    phraseJournal: [],
    customerMemories: {},
    masterSealDay: null,
    passedExamDays: [],
    progression: createProgressionState(),
  }
}

export function createInventoryRepository(db: DaoDatabaseType = createDaoDatabase()): InventoryRepository {
  let revision: number | undefined

  return {
    async saveState(state) {
      const expected = revision
      revision = await db.transaction('rw', db.gameState, async () => {
        const row = await db.gameState.get(SAVE_SLOT_ID)

        if (!row || expected === undefined || (row.revision ?? 0) !== expected)
          throw new SaveConflictError()

        const next = expected + 1
        await db.gameState.put({ ...state, id: SAVE_SLOT_ID, revision: next })

        return next
      })
    },

    loadState: () => db.transaction('rw', db.gameState, async () => {
      const state = await db.gameState.get(SAVE_SLOT_ID)

      if (state) {
        revision = state.revision ?? 0

        return state
      }

      const initialState = { ...createInitialGameState(), id: SAVE_SLOT_ID }

      await db.gameState.add(initialState)

      revision = 0

      return initialState
    }),
  }
}
