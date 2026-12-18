import type { DaoDatabaseType, GameState } from './dao-database'
import { progressionActions } from '@dao-of-ink/data'
import { recordProgressionAction } from '@dao-of-ink/domain'
import { describe, expect, it } from 'bun:test'
import { createInitialGameState, createInventoryRepository } from './inventory-repository'

function createTestRepository() {
  const rows = new Map<number, GameState>()
  const gameState = {
    async get(id: number) {
      return structuredClone(rows.get(id))
    },
    async add(state: GameState) {
      if (rows.has(state.id))
        throw new Error('Save already exists')

      rows.set(state.id, structuredClone(state))
    },
    async put(state: GameState) {
      rows.set(state.id, structuredClone(state))
    },
  }
  const db = {
    gameState,
    transaction: async (_mode: string, _table: typeof gameState, operation: () => Promise<GameState>) => operation(),
  } as unknown as DaoDatabaseType

  return { rows, repository: createInventoryRepository(db) }
}

describe('inventory save slot', () => {
  it('creates a complete new game on first load', async () => {
    const { rows, repository } = createTestRepository()
    const initial = { ...createInitialGameState(), id: 1 }

    expect(await repository.loadState()).toEqual(initial)
    expect(await repository.loadState()).toEqual(initial)
    expect([...rows.keys()]).toEqual([1])
  })

  it('loads the snapshot written to the slot with its explicitly recorded progress', async () => {
    const { rows, repository } = createTestRepository()
    const initial = createInitialGameState()
    const snapshot = {
      ...initial,
      day: 2,
      coins: 28,
      unlockedCharacters: ['R-shui', 'R-ri'],
      dailyStudyCharacterIds: ['R-shui'],
      quantities: { 'R-shui': 2, 'R-ri': 1 },
      progression: recordProgressionAction(initial.progression, progressionActions.trace('R-shui').id),
    }

    await repository.loadState()
    await repository.saveState(snapshot)

    expect(await repository.loadState()).toEqual({ ...snapshot, id: 1 })
    expect([...rows.keys()]).toEqual([1])
  })
})
