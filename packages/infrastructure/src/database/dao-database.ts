import type { Table } from 'dexie'
import Dexie from 'dexie'

export interface GameState {
  id?: number
  ink: number
  coins: number
  reputation: number
  day: number
  completedOrderIds: string[]
  unlockedCharacters: string[] // массив ID открытых радикалов и иероглифов
  quantities: Record<string, number>
}

export function createDaoDatabase() {
  const db = new Dexie('DaoOfInkDatabase') as Dexie & {
    gameState: Table<GameState, number>
  }

  db.version(1).stores({
    gameState: '++id, ink, coins',
  })

  db.version(2).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      state.quantities ??= Object.fromEntries((state.unlockedCharacters ?? []).map((id: string) => [id, 1]))
    })
  })

  db.version(3).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      state.reputation ??= 0
      state.day ??= 1
      state.completedOrderIds ??= []
    })
  })

  return db
}

export type DaoDatabaseType = ReturnType<typeof createDaoDatabase>
