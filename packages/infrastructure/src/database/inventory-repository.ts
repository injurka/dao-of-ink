import type { DaoDatabaseType, GameState } from './dao-database'
import { initialInventory } from '@dao-of-ink/data'
import { createProgressionState } from '@dao-of-ink/domain'
import { createDaoDatabase } from './dao-database'

export interface InventoryRepository {
  saveState: (state: Omit<GameState, 'id'>) => Promise<void>
  loadState: () => Promise<GameState>
}

export function createInventoryRepository(db: DaoDatabaseType = createDaoDatabase()): InventoryRepository {
  return {
    saveState: async (state: Omit<GameState, 'id'>): Promise<void> => {
      // Сохраняем всегда под ID = 1 (один слот сохранения).
      // Запись перезаписывает слот целиком, поэтому прогресс шагов, которого ещё нет
      // в снимке клиента, переносим из базы, а не теряем вместе со старой записью.
      const existing = await db.gameState.get(1)

      await db.gameState.put({
        id: 1,
        ...state,
        progression: state.progression ?? existing?.progression ?? createProgressionState(),
      })
    },

    loadState: async (): Promise<GameState> => {
      const state = await db.gameState.get(1)

      if (state) {
        const rawStep = state.tutorialStep as string | undefined
        // 'scroll' — шаг старого туториала (林): в новой главе он заменён на пропись первого знака.
        const normalizedStep = rawStep === 'craft' || rawStep === 'scroll' ? 'write' : (state.tutorialStep ?? 'done')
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
          ownedScrollIds,
          completedScrollIds: state.completedScrollIds ?? [...initialInventory.completedScrollIds],
          completedScrollSolutions: state.completedScrollSolutions ?? {},
          revealedScrollMapIds: state.revealedScrollMapIds ?? [...(state.completedScrollIds ?? [])],
          ownedFormulaIds: state.ownedFormulaIds ?? [...initialInventory.ownedFormulaIds],
          craftedAmulets: state.craftedAmulets ?? [],
          customerMemories: state.customerMemories ?? {},
          masterSealDay: state.masterSealDay ?? null,
          passedExamDays: state.passedExamDays ?? [],
          wordReviewDays: state.wordReviewDays ?? {},
          wordReviewProgress: state.wordReviewProgress ?? {},
        }
      }

      // Дефолтное состояние при первом запуске
      const defaultState: GameState = {
        id: 1,
        ink: initialInventory.ink,
        inkCapacity: initialInventory.inkCapacity,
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
        completedScrollSolutions: {},
        revealedScrollMapIds: [],
        ownedFormulaIds: [...initialInventory.ownedFormulaIds],
        craftedAmulets: [],
        customerMemories: {},
        masterSealDay: null,
        passedExamDays: [],
        wordReviewDays: {},
        wordReviewProgress: {},
        progression: createProgressionState(),
      }

      await db.gameState.add(defaultState)

      return defaultState
    },
  }
}
