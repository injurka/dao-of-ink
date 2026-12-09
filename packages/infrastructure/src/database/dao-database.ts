import type { CraftedAmulet, SrsProgressMap, TutorialStep } from '@dao-of-ink/domain'
import type { Table } from 'dexie'
import Dexie from 'dexie'

export interface GameState {
  id?: number
  ink: number
  coins: number
  reputation: number
  day: number
  tutorialStep: TutorialStep
  discoveredScreens: string[]
  seenHints?: string[]
  completedOrderIds: string[]
  unlockedCharacters: string[] // массив ID открытых радикалов и иероглифов
  quantities: Record<string, number>
  srsProgress: SrsProgressMap
  ownedScrollIds: string[]
  completedScrollIds: string[]
  ownedFormulaIds: string[]
  craftedAmulets: CraftedAmulet[]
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

  db.version(4).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      state.srsProgress ??= {}
      state.ownedScrollIds ??= ['scroll-lin']
      state.completedScrollIds ??= []
    })
  })

  db.version(5).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      state.ownedFormulaIds ??= ['F-svo']
      state.craftedAmulets ??= []
    })
  })

  db.version(6).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      const currentDay = state.day ?? 1

      if (currentDay >= 1) {
        state.tutorialStep ??= 'done'
        state.discoveredScreens ??= ['book', 'scroll']
      }
      else {
        state.day = 1
        const hasLin = Array.isArray(state.unlockedCharacters) && state.unlockedCharacters.includes('C-lin')
        state.tutorialStep ??= hasLin ? 'write' : 'scroll'
        state.discoveredScreens ??= []
      }
    })
  })

  db.version(7).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      const legacyStep = state.tutorialStep as string | undefined

      if (legacyStep === 'craft')
        state.tutorialStep = 'scroll'

      if (state.tutorialStep === 'scroll') {
        const owned = Array.isArray(state.ownedScrollIds) ? state.ownedScrollIds as string[] : []

        if (!owned.includes('scroll-lin'))
          state.ownedScrollIds = [...owned, 'scroll-lin']

        if (state.quantities && typeof state.quantities['R-bn'] !== 'number')
          state.quantities['R-bn'] = 3

        if (state.quantities && typeof state.quantities['R-mu'] === 'number' && state.quantities['R-mu'] < 3)
          state.quantities['R-mu'] = 3

        const unlocked = Array.isArray(state.unlockedCharacters) ? state.unlockedCharacters as string[] : []

        if (!unlocked.includes('R-bn'))
          state.unlockedCharacters = [...unlocked, 'R-bn']
      }
    })
  })

  return db
}

export type DaoDatabaseType = ReturnType<typeof createDaoDatabase>
