import type {
  CharacterData,
  CharacterStrokesData,
  CustomerData,
  FormulaData,
  MeaningTagData,
  MerchantOfferData,
  MysteryScrollData,
  ShopOrderData,
} from './types'
import customersData from './customers.json'
import formulasData from './formulas.json'
import meaningTagsData from './meaning-tags.json'
import merchantOffersData from './merchant-offers.json'
import mysteryScrollsData from './mystery-scrolls.json'
import shopOrdersData from './shop-orders.json'
import strokeDataJson from './strokes/stroke-data.json'
import tier0Data from './tier/tier0.json'
import tier1Data from './tier/tier1.json'
import tier2Data from './tier/tier2.json'
import tier3Data from './tier/tier3.json'

export * from './initial-inventory'
export * from './types'

export const tier0 = tier0Data as CharacterData[]
export const tier1 = tier1Data as CharacterData[]
export const tier2 = tier2Data as CharacterData[]
export const tier3 = tier3Data as CharacterData[]

export const formulas = formulasData as FormulaData[]
export const mysteryScrolls = mysteryScrollsData as MysteryScrollData[]
export const strokeData = strokeDataJson as CharacterStrokesData[]
export const customers = customersData as CustomerData[]
export const meaningTags = meaningTagsData as MeaningTagData[]
export const merchantOffers = merchantOffersData as MerchantOfferData[]
export const shopOrders = shopOrdersData as ShopOrderData[]

export const allCharacters: CharacterData[] = [
  ...tier0,
  // ...tier0Additions,
  ...tier1,
  // ...tier1Additions,
  ...tier2,
  // ...tier2Additions,
  ...tier3,
  // ...tier3Additions,
]
