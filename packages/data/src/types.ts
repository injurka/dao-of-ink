export interface CharacterData {
  id: string
  char: string
  variants: string[]
  pinyin: string
  translation: string
  tier: number
  components: string[]
  isStandaloneWord: boolean
  themeGroupId: string
  etymology: string
  partOfSpeech: string[]
  /** Уровень HSK слова (1–6); 0 — служебный ключ; null — знак вне экзаменационной лексики. */
  hskLevel: number | null
  strokeCount: number
}

export interface FormulaData {
  id: string
  name: string
  chineseName: string
  pinyin: string
  description: string
  color: string
  exampleChars: string[]
}

export interface CharacterStrokesData {
  id: string
  char: string
  /** Эталонные срединные линии штрихов (medians из hanzi-writer-data, координаты 0..1024) */
  medians: [number, number][][]
}

export interface MysteryScrollAnchor {
  q: number
  r: number
  char: string
}

export interface MysteryScrollData {
  id: string
  targetCharacterId: string
  char: string
  title: string
  pinyin: string
  translation: string
  tier: number
  anchors?: MysteryScrollAnchor[]
  targetPos?: { q: number, r: number }
  hintText: string
}

export interface RadicalGroupData {
  id: string
  name: string
  icon: string
  description: string
}

export interface MeaningTagData {
  id: string
  name: string
  category: string
  description: string
}

export interface CustomerRewardData {
  copper: number
  reputation: number
}

export type CustomerKind = 'regular' | 'special' | 'story'

export type CustomerRequestKind = 'character' | 'amulet'

export interface CustomerData {
  id: string
  name: string
  role: string
  kind: CustomerKind
  requestKind?: CustomerRequestKind
  icon: string
  minReputation: number
  dialogue: string
  successDialogue: string
  bonusDialogue: string
  rejectDialogue: string
  requiredMeaningTags: string[]
  acceptedItemIds: string[]
  preferredItemIds: string[]
  requiredFormulaId?: string
  requiredCharacterIds?: string[]
  reward: CustomerRewardData
}

export type MerchantOfferKind = 'ink' | 'character' | 'bundle' | 'scroll' | 'formula'

export interface MerchantOfferData {
  id: string
  kind: MerchantOfferKind
  title: string
  subtitle: string
  icon: string
  priceCopper: number
  minReputation: number
  stockPerDay: number
  inkAmount?: number
  scrollId?: string
  formulaId?: string
  items?: { characterId: string, quantity: number }[]
}

export interface ShopOrderRequirementData {
  characterId: string
  quantity: number
}

export interface ShopOrderData {
  id: string
  title: string
  patron: string
  description: string
  minReputation: number
  requirements: ShopOrderRequirementData[]
  reward: CustomerRewardData
}
