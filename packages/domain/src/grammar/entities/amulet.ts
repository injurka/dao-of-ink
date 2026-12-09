export type SpellFormulaId
  = | 'F-svo'
    | 'F-negation'
    | 'F-time'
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
  label: string
  roleHint: string
  icon: string
  allowedPartsOfSpeech: string[]
  requiredCharacterIds?: string[]
  allowedGlyphs?: string
  agreesWith?: { slotIndex: number, allowedByGlyph: Readonly<Record<string, string>> }
  optional?: boolean
}

export interface SpellFormulaDefinition {
  id: SpellFormulaId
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
  slots: SpellFormulaSlot[]
}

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
}
