import type { CompletedScrollSolutionsMap, CraftedAmulet, CustomerMemoryMap, LiveShopVisitor, MeaningReviewDays, MeaningReviewProgress, PhraseJournalEntry, ProgressionState, ShopTraffic, SrsProgressMap, StudyHistory, TutorialStep } from '@dao-of-ink/domain'
import type { Table } from 'dexie'
import Dexie from 'dexie'

export interface ShopDealLogEntry {
  id: number
  timestamp: string
  label: string
  char?: string
  copperDelta: number
  reputationDelta: number
  kind: 'sale' | 'merchant'
}

export interface ShopDayStats {
  servedCount: number
  perfectCount: number
  dismissedCount: number
  copperEarned: number
  copperSpent: number
  reputationEarned: number
  dealsLog: ShopDealLogEntry[]
}

export interface ShopShift {
  day: number
  closed?: boolean
  completedAtMs?: number | null
  visitors: LiveShopVisitor[]
  visitorIndex: number
  boughtToday: Record<string, number>
  dayStats: ShopDayStats
}

export interface GameState {
  revision?: number
  studyHistory?: StudyHistory
  shopShift?: ShopShift | null
  id: number
  ink: number
  inkCapacity: number
  coins: number
  reputation: number
  day: number
  shopTraffic: ShopTraffic
  tutorialStep: TutorialStep
  discoveredScreens: string[]
  seenHints: string[]
  completedOrderIds: string[]
  unlockedCharacters: string[] // массив ID открытых радикалов и иероглифов
  quantities: Record<string, number>
  writingHearts: number
  srsProgress: SrsProgressMap
  meaningReviewDays: MeaningReviewDays
  meaningReviewProgress: MeaningReviewProgress
  wordReviewDays: MeaningReviewDays
  wordReviewProgress: MeaningReviewProgress
  dailyStudyCharacterIds: string[]
  ownedScrollIds: string[]
  completedScrollIds: string[]
  /** Сохранённые игроком собранные полотна свитков (узлы и связи Ци) для карты мира. */
  completedScrollSolutions: CompletedScrollSolutionsMap
  /** Свитки, туман над которыми уже рассеивался на карте мира. */
  revealedScrollMapIds: string[]
  ownedFormulaIds: string[]
  craftedAmulets: CraftedAmulet[]
  /** Личный журнал собранных фраз: переживает продажу амулета. */
  phraseJournal: PhraseJournalEntry[]
  /** Память постоянных гостей о прошлых сделках. */
  customerMemories: CustomerMemoryMap
  /** Игровой день, на который действует Красная Печать Мастера (+25% к выручке). */
  masterSealDay: number | null
  /** Игровые дни, в которые успешно пройден экзамен гильдии каллиграфов. */
  passedExamDays: number[]
  progression: ProgressionState
}

export function createDaoDatabase() {
  const db = new Dexie('DaoOfInkDatabase') as Dexie & {
    gameState: Table<GameState, number>
  }

  db.version(12).stores({ gameState: '++id, ink, coins' })

  return db
}

export type DaoDatabaseType = ReturnType<typeof createDaoDatabase>
