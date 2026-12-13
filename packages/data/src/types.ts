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
  /** Глава HSK (1–9). 0 — вспомогательная форма, null — дополнительный игровой знак. */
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
  /** Игровая глава, с которой свиток доступен в лавке и на Столе постижения. */
  chapter: number
  useComponentSlots?: boolean
  anchors?: MysteryScrollAnchor[]
  targetPos?: { q: number, r: number }
  hintText: string
  studyUnlock?: { level: number, opened: number, minDistinctTablets: number }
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

export interface CustomerCampaignData {
  chapter: number
  chapterTitle: string
  scene: number
  sceneTitle: string
  minDay: number
  portrait: 'farmer' | 'craftsman' | 'scholar'
}

export interface CustomerStudyLineData {
  /** Точная надпись без знаков препинания. */
  target: string
  chinese: string
  pinyin: string
  translation: string
}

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
  campaign?: CustomerCampaignData
  studyLine?: CustomerStudyLineData
}

export type MerchantOfferKind = 'ink' | 'character' | 'bundle' | 'scroll' | 'formula' | 'ink-capacity' | 'character-lesson'

export interface MerchantOfferData {
  id: string
  kind: MerchantOfferKind
  title: string
  subtitle: string
  icon: string
  priceCopper: number
  /** Игровая глава, с которой товар появляется у монаха. */
  chapter: number
  minReputation: number
  stockPerDay: number
  inkAmount?: number
  inkCapacity?: number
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
  afterSceneId?: string
  requirements: ShopOrderRequirementData[]
  reward: CustomerRewardData
}
