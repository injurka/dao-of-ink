import type { CharacterData, MysteryScrollData, RadicalGroupData } from '@dao-of-ink/data'
import type { TierStep } from '../value-objects/character-levels'

export interface TreatiseCharacterSlot {
  character: CharacterData
  isUnlocked: boolean
  isMastered: boolean
  /** Ждёт повторения в Каллиграфии: открыт, прописываемый и срок подошёл. */
  isDueForReview: boolean
  /** Есть эталонные штрихи — знак можно писать тушью. */
  isWritable: boolean
  masteryLabel: string
  /** Свиток, который восстановил эту страницу Трактата; null — страница открыта иначе. */
  restoringScroll: MysteryScrollData | null
}

export interface TreatiseBranchProgress {
  group: RadicalGroupData
  slots: TreatiseCharacterSlot[]
  totalCount: number
  unlockedCount: number
  masteredCount: number
  dueCount: number
  /** Сколько страниц ветви восстановлено свитками. */
  restoredCount: number
  /** Все страницы ветви открыты. */
  isRestored: boolean
  progress: number
}

export interface TreatiseTierProgress {
  step: TierStep
  totalCount: number
  unlockedCount: number
  masteredCount: number
  dueCount: number
  /** Сколько страниц ступени восстановлено свитками. */
  restoredCount: number
  progress: number
}

export interface TreatiseOverview {
  totalCharacters: number
  unlockedCount: number
  masteredCount: number
  /** Сколько открытых прописываемых знаков ждут повторения. */
  dueCount: number
  /** Сколько страниц Трактата восстановлено свитками. */
  restoredCount: number
  completedScrollsCount: number
  totalScrollsCount: number
  overallProgress: number
  branches: TreatiseBranchProgress[]
  /** Ступени постижения по глубине состава знака (tier), снизу вверх. */
  steps: TreatiseTierProgress[]
}
