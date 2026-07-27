import type { Table } from 'dexie'
import Dexie from 'dexie'

export interface GameState {
  id?: number
  ink: number
  coins: number
  unlockedCharacters: string[] // массив ID открытых радикалов и иероглифов
}

export function createDaoDatabase() {
  const db = new Dexie('DaoOfInkDatabase') as Dexie & {
    gameState: Table<GameState, number>
  }

  db.version(1).stores({
    gameState: '++id, ink, coins',
  })

  return db
}

export type DaoDatabaseType = ReturnType<typeof createDaoDatabase>
