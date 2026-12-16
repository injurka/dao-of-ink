import type { CustomerData, MeaningTagData, MerchantOfferData } from '../types'
import customersData from './customers.json'
import meaningTagsData from './meaning-tags.json'
import merchantOffersData from './merchant-offers.json'

export { COLLOCATION_BANK, CUSTOMER_MEMORY_PERSONAS, SCRAMBLED_AMULET_TEMPLATES, VISUAL_LOOKALIKE_PAIRS } from './shop-encounters'
export type { CollocationEntryData, CustomerMemoryPersonaData, LookalikePairData, ScrambledAmuletTemplateData } from './shop-encounters'

export const customers = customersData as CustomerData[]
export const meaningTags = meaningTagsData as MeaningTagData[]
export const merchantOffers = merchantOffersData as MerchantOfferData[]
