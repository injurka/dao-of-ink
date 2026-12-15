import type {
  CharacterData,
  CustomerData,
  FormulaData,
  LexemeData,
  MeaningTagData,
  MerchantOfferData,
  MysteryScrollData,
  RadicalGroupData,
} from './types'
import radicalGroupData from './book/radical-group.json'
import curriculumCharacters from './characters/hsk/hsk-2021-characters.json'
import { examCharacters, withHskLevel } from './characters/hsk/hsk-exam-2025'
import hsk1PackData from './characters/tiers/hsk1-pack.json'
import tier0Data from './characters/tiers/tier0.json'
import tier1Data from './characters/tiers/tier1.json'
import tier2Data from './characters/tiers/tier2.json'
import tier3Data from './characters/tiers/tier3.json'
import formulasData from './grammar/formulas.json'
import lexiconData from './grammar/lexicon.json'
import { buildChapterScrolls } from './scrolls/chapter-scrolls'
import mysteryScrollsData from './scrolls/mystery-scrolls.json'
import customersData from './shop/customers.json'
import meaningTagsData from './shop/meaning-tags.json'
import merchantOffersData from './shop/merchant-offers.json'
import { buildStrokeData } from './strokes/stroke-catalog'

export { type DictionaryNote, dictionaryNotes, type DictionaryStructure, type DictionaryStructureKind } from './book/dictionary-notes'
export { constructionLessons, type GrammarLesson, partOfSpeechLessons, type StudyExample } from './book/grammar-lessons'
export type { HskCurriculumLevel } from './characters/hsk/hsk-exam-2025'
export { hskCurriculum, hskWriting } from './characters/hsk/hsk-exam-2025'
export * from './curriculum/chapter-rosters'
export * from './curriculum/progression'
export * from './inventory/initial-inventory'
export * from './shop/shop-encounters'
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
