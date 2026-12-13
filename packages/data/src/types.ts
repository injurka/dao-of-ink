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

/**
 * Запрос к признакам лексемы. Используется слотами конструкций и ролями
 * глагольных/адъективных фреймов. Все перечисленные условия должны выполняться.
 */
export interface FeatureQueryData {
  /** Любая из частей речи. */
  pos?: string[]
  /** Любой из семантических классов. */
  sem?: string[]
  /** Классы, которых у слова быть не должно (например, weather у покупаемого). */
  excludeSem?: string[]
  /** Явный список лексем (для служебных слов вроде 不 / 没). */
  lexemeIds?: string[]
  /** Явный список написаний (форма слова). */
  forms?: string[]
  /** Формы русской глоссы, которые обязаны быть у лексемы (например, comp). */
  requiresGloss?: string[]
}

/** Роли, которые слово открывает для своих зависимых. */
export interface VerbFrameData {
  roles: Record<string, FeatureQueryData>
}

/**
 * Русские формы лексемы. Глосса конструкции выбирает форму по тегу и
 * согласует её с другой ролью: {predicate:pres:agr(agent)}.
 */
export interface LexemeGlossData {
  lemma: string
  gender?: 'm' | 'f' | 'n'
  person?: 1 | 2 | 3
  forms: Record<string, string>
  /** Какой инфинитив выбирает модальный глагол: 要/想 — infModal, 能/会 — inf. */
  verbForm?: 'inf' | 'infModal'
  /** Лексемы-объекты, которые не переводятся отдельно (吃饭 → «ест»). */
  omitObjectFor?: string[]
}

/** Смысловой вариант слова, выбираемый по объекту (看鱼 → смотреть на). */
export interface LexemeSenseData {
  when: FeatureQueryData
  forms?: Record<string, string>
  patientPrefix?: string
}

/** Слово, а не иероглиф: может состоять из нескольких знаков. */
export interface LexemeData {
  id: string
  form: string
  /** ID знаков для многосложных слов; для односложных выводится из form. */
  characters?: string[]
  pinyin: string
  pos: string[]
  sem: string[]
  frame?: VerbFrameData
  gloss: LexemeGlossData
  senses?: LexemeSenseData[]
  note?: string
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

export interface CustomerPhraseRequestData {
  /** Что просит гость: «о чае», «о доме», «о дороге». */
  label: string
  /** Достаточно одного смыслового класса в подходящей роли. */
  sem?: string[]
  /** Роли, в которых ищем смысл; пусто — любая роль фразы. */
  roles?: string[]
  /** Сколько слов с нужным смыслом должно быть во фразе. */
  minWords?: number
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
  /** Смысловой заказ: проверяет не точную строку, а тему фразы. */
  phraseRequest?: CustomerPhraseRequestData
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
