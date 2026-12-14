import type { CharacterData, LexemeData } from '@dao-of-ink/data'
import type {
  AmuletSlotDiagnostic,
  SpellFormulaDefinition,
  SpellFormulaId,
  SpellFormulaSlot,
} from './amulet'

export type TranslationSource = 'study' | 'formula' | 'construction' | 'rough'

/** Заполнение одного слота конструкции. */
export interface SlotFill {
  slot: SpellFormulaSlot
  character: CharacterData | null
  characters: CharacterData[]
  lexeme: LexemeData | null
  valid: boolean
  message: string | null
}

/** Подходящее слово для пустого слота. */
export interface SlotSuggestion {
  lexemeId: string
  form: string
  pinyin: string
  translation: string
}

/** Требование к слоту и примеры, которые его проходят. */
export interface SlotGuide {
  slotIndex: number
  label: string
  requirement: string
  suggestions: SlotSuggestion[]
}

/** Карточка конструкции для «Книги фраз». */
export interface FormulaGuide {
  formulaId: SpellFormulaId
  title: string
  chineseTitle: string
  example: {
    text: string
    pinyin: string
    translation: string
  } | null
  slots: SlotGuide[]
  phrases: {
    text: string
    pinyin: string
    translation: string
  }[]
}

/** Результат разбора одной конструкции. */
export interface SentenceParse {
  formula: SpellFormulaDefinition
  fills: SlotFill[]
  text: string
  pinyin: string
  translation: string
  translationSource: TranslationSource
  valid: boolean
  diagnostics: AmuletSlotDiagnostic[]
  firstError: string | null
  /** Чем больше, тем точнее разбор (заполненные обязательные + фиксированные слоты). */
  score: number
  /** Глосса собрана с откатом на перевод слова, а не на форму. */
  degradedGloss: boolean
  /** В последовательности больше клеток, чем допускает конструкция. */
  overflow: boolean
}
