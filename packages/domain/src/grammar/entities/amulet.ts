import type { SpellFormulaDefinition, SpellFormulaId } from '@dao-of-ink/data/grammar'

export type { SpellFormulaDefinition, SpellFormulaId, SpellFormulaKind, SpellFormulaSlot } from '@dao-of-ink/data/grammar'

export type PhraseJournalSource = 'lesson' | 'free'

export interface PhraseJournalEntry {
  text: string
  pinyin: string
  translation: string
  formulaId: SpellFormulaId
  formulaTitle: string
  characterIds: string[]
  /** Урок/заказ или свободная песочница. */
  source: PhraseJournalSource
  sourceCounts?: Partial<Record<PhraseJournalSource, number>>
  times: number
  firstDay: number
  lastDay: number
}

export type PhraseJournalRecord = Omit<PhraseJournalEntry, 'times' | 'firstDay' | 'lastDay' | 'sourceCounts'>

export interface CraftedAmulet {
  id: string
  formulaId: SpellFormulaId
  formulaTitle: string
  characterIds: string[]
  text: string
  pinyin: string
  translation: string
  withoutStencil: boolean
  baseValueCopper: number
  createdAtDay: number
}

export interface AmuletSlotDiagnostic {
  slotIndex: number
  expectedLabel: string
  characterId: string | null
  valid: boolean
  message: string | null
}

export type AmuletMode = 'lesson' | 'free'

export interface AmuletValidationOptions {
  mode?: AmuletMode
  layout?: 'stencil'
}

export interface AmuletValidationResult {
  valid: boolean
  matchedFormula: SpellFormulaDefinition | null
  withoutStencil: boolean
  slotDiagnostics: AmuletSlotDiagnostic[]
  sageFeedback: string
  estimatedCopperValue: number
  text: string
  pinyin: string
  translation: string
  /** Откуда взялся перевод: готовая строка урока, конструкция или пословный откат. */
  translationSource?: 'study' | 'formula' | 'construction' | 'rough'
  /** Фраза собрана вне урока: награда не начисляется, амулет не создаётся. */
  offLesson?: boolean
}
