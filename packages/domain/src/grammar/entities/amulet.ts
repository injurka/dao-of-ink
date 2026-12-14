import type { FeatureQueryData } from '@dao-of-ink/data'

export type SpellFormulaId
  = | 'F-svo'
    | 'F-negation'
    | 'F-time'
    | 'F-copula'
    | 'F-have'
    | 'F-measure'
    | 'F-completed'
    | 'F-wh-question'
    | 'F-question'
    | 'F-possession'
    | 'F-degree'
    | 'F-modal'
    | 'F-progressive'
    | 'F-comparison'
    | 'F-cause'
    | 'F-concession'
    | 'F-conditional'

export interface SpellFormulaSlot {
  index: number
  /** Семантическая роль в конструкции: agent, predicate, patient, time… */
  role: string
  label: string
  roleHint: string
  icon: string
  /** Фиксированный знак (不, 的, 吗, 因…). Взаимоисключающ с query. */
  fixedForm?: string
  /** Пиньинь фиксированного знака, если он отличается от каталожного. */
  pinyin?: string
  /** Запрос к признакам лексемы для переменного слота. */
  query?: FeatureQueryData
  /** Ограничение от другой роли: 'predicate.patient', 'adjective.subject'. */
  bind?: string | string[]
  /** Роль, с которой этот слот не может совпасть по слову. */
  distinctFrom?: string | string[]
  optional?: boolean
  /** Максимальное число знаков в слоте. По умолчанию 1. */
  width?: number
  /** Минимальное число знаков в слоте. По умолчанию 1. */
  minWidth?: number
  /** @deprecated Старая модель: список частей речи. */
  allowedPartsOfSpeech?: string[]
  /** @deprecated Старая модель: строка разрешённых знаков. */
  allowedGlyphs?: string
  /** @deprecated Старая модель: явные ID знаков. */
  requiredCharacterIds?: string[]
  /** @deprecated Старая модель: попарное согласование знаков. */
  agreesWith?: { slotIndex: number, allowedByGlyph: Readonly<Record<string, string>> }
}

export type SpellFormulaKind = 'base' | 'campaign'

export interface SpellFormulaDefinition {
  id: SpellFormulaId
  /** Глава, где конструкция вводится; null — вне сюжетных глав. */
  chapter: number | null
  /** Старое деление: базовые главы 0–1 или кампанийные. */
  kind: SpellFormulaKind
  title: string
  shortTitle: string
  chineseTitle: string
  description: string
  note: string
  minReputation: number
  priceCopper: number
  baseValueCopper: number
  exampleChinese: string
  examplePinyin: string
  exampleTranslation: string
  /** Русский шаблон глоссы: {agent:nom} {predicate:pres:agr(agent)}… */
  gloss: string
  slots: SpellFormulaSlot[]
}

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
