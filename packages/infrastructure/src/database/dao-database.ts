import type { CompletedScrollSolutionsMap, CraftedAmulet, CustomerMemoryMap, MeaningReviewDays, MeaningReviewProgress, PhraseJournalEntry, ProgressionState, ShopTraffic, SrsProgressMap, TutorialStep } from '@dao-of-ink/domain'
import type { Table } from 'dexie'
import { migrateProgressionFromLegacy } from '@dao-of-ink/domain'
import Dexie from 'dexie'

export interface GameState {
  id?: number
  ink: number
  inkCapacity?: number
  coins: number
  reputation: number
  day: number
  shopTraffic?: ShopTraffic
  tutorialStep: TutorialStep
  discoveredScreens: string[]
  seenHints?: string[]
  completedOrderIds: string[]
  unlockedCharacters: string[] // массив ID открытых радикалов и иероглифов
  quantities: Record<string, number>
  writingHearts?: number
  srsProgress: SrsProgressMap
  meaningReviewDays?: MeaningReviewDays
  meaningReviewProgress?: MeaningReviewProgress
  wordReviewDays?: MeaningReviewDays
  wordReviewProgress?: MeaningReviewProgress
  dailyStudyCharacterIds?: string[]
  ownedScrollIds: string[]
  completedScrollIds: string[]
  /** Сохранённые игроком собранные полотна свитков (узлы и связи Ци) для карты мира. */
  completedScrollSolutions?: CompletedScrollSolutionsMap
  /** Свитки, туман над которыми уже рассеивался на карте мира. */
  revealedScrollMapIds?: string[]
  ownedFormulaIds: string[]
  craftedAmulets: CraftedAmulet[]
  /** Личный журнал собранных фраз: переживает продажу амулета. */
  phraseJournal?: PhraseJournalEntry[]
  /** Память постоянных гостей о прошлых сделках. */
  customerMemories?: CustomerMemoryMap
  /** Игровой день, на который действует Красная Печать Мастера (+25% к выручке). */
  masterSealDay?: number | null
  /** Игровые дни, в которые успешно пройден экзамен гильдии каллиграфов. */
  passedExamDays?: number[]
  /**
   * Прогресс по учебным шагам. Отсутствует у сохранений до перехода на постепенное
   * обучение: такие записи переносятся миграцией схемы, а старый календарь остаётся
   * в полях `day` и `tutorialStep`.
   */
  progression?: ProgressionState
}

/**
 * Переносит календарные факты старого сейва в постепенный учебный план.
 * День обязателен: от него зависит пропуск знакомства с Книгой после первого рассвета.
 */
export function migrateLegacyGameStateToProgression(state: GameState): void {
  state.progression ??= migrateProgressionFromLegacy({
    unlockedCharacterIds: state.unlockedCharacters ?? [],
    srsProgress: state.srsProgress ?? {},
    completedScrollIds: state.completedScrollIds ?? [],
    completedOrderIds: state.completedOrderIds ?? [],
    craftedAmuletTexts: (state.craftedAmulets ?? []).map(amulet => amulet.text),
    day: state.day,
    firstTradeSceneId: 'NPC-farmer-day1',
  })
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

  db.version(8).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      migrateLegacyGameStateToProgression(state)
    })
  })

  db.version(9).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      state.phraseJournal ??= []
    })
  })

  db.version(10).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      state.customerMemories ??= {}
      state.masterSealDay ??= null
      state.passedExamDays ??= []
    })
  })

  db.version(11).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      state.wordReviewDays ??= {}
      state.wordReviewProgress ??= {}
    })
  })

  db.version(12).stores({ gameState: '++id, ink, coins' }).upgrade(async (transaction) => {
    await transaction.table('gameState').toCollection().modify((state) => {
      state.completedScrollSolutions ??= {}
      state.revealedScrollMapIds ??= [...(state.completedScrollIds ?? [])]
    })
  })

  return db
}

export type DaoDatabaseType = ReturnType<typeof createDaoDatabase>
