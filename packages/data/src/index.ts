import type {
  CharacterData,
  CustomerData,
  FormulaData,
  LexemeData,
  MeaningTagData,
  MerchantOfferData,
  MysteryScrollData,
  RadicalGroupData,
  ShopOrderData,
} from './types'
import { buildChapterScrolls } from './curriculum/chapter-scrolls'
import { examCharacters, withHskLevel } from './curriculum/hsk-exam-2025'
import curriculumCharacters from './curriculum/json/hsk-2021-characters.json'
import customersData from './customers.json'
import formulasData from './formulas.json'
import lexiconData from './lexicon.json'
import meaningTagsData from './meaning-tags.json'
import merchantOffersData from './merchant-offers.json'
import mysteryScrollsData from './mystery-scrolls.json'
import radicalGroupData from './radical-group.json'
import shopOrdersData from './shop-orders.json'
import { buildStrokeData } from './strokes/stroke-catalog'
import hsk1PackData from './tier/hsk1-pack.json'
import tier0Data from './tier/tier0.json'
import tier1Data from './tier/tier1.json'
import tier2Data from './tier/tier2.json'
import tier3Data from './tier/tier3.json'

export { type DictionaryNote, dictionaryNotes, type DictionaryStructure, type DictionaryStructureKind } from './book/dictionary-notes'
export { constructionLessons, type GrammarLesson, partOfSpeechLessons, type StudyExample } from './book/grammar-lessons'
export * from './curriculum/chapter-rosters'
export type { HskCurriculumLevel } from './curriculum/hsk-exam-2025'
export { hskCurriculum, hskWriting } from './curriculum/hsk-exam-2025'
export * from './curriculum/progression'
export * from './initial-inventory'
export * from './shop-encounters'
export * from './types'

export const hsk1Pack = (hsk1PackData as CharacterData[]).map(withHskLevel)
export const tier0 = [...(tier0Data as CharacterData[]).map(withHskLevel), ...hsk1Pack.filter(c => c.tier === 0)]
export const tier1 = [...(tier1Data as CharacterData[]).map(withHskLevel), ...hsk1Pack.filter(c => c.tier === 1)]
export const tier2 = (tier2Data as CharacterData[]).map(withHskLevel)
export const tier3 = (tier3Data as CharacterData[]).map(withHskLevel)

export const formulas = formulasData as FormulaData[]
export const lexicon = lexiconData as unknown as LexemeData[]
export const customers = customersData as CustomerData[]
export const meaningTags = meaningTagsData as MeaningTagData[]
export const radicalGroups = radicalGroupData as RadicalGroupData[]
export const merchantOffers = merchantOffersData as MerchantOfferData[]
export const shopOrders = shopOrdersData as ShopOrderData[]

export const legacyCharacters: readonly CharacterData[] = [
  ...tier0,
  ...tier1,
  ...tier2,
  ...tier3,
]

export const allCharacters: CharacterData[] = [...legacyCharacters, ...curriculumCharacters.map(withHskLevel), ...examCharacters.map(withHskLevel)]

export const mysteryScrolls: MysteryScrollData[] = [
  ...mysteryScrollsData,
  ...buildChapterScrolls(allCharacters),
]

export const strokeData = /* #__PURE__ */ buildStrokeData(allCharacters)
