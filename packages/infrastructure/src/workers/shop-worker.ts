import type { CustomerData } from '@dao-of-ink/data'
import type {
  CounterfeitInspectionVisitor,
  CraftedAmulet,
  CustomerMemoryMap,
  DismissalEvaluation,
  HaggleChallenge,
  InspectionEvaluation,
  InspectionSubmission,
  LiveShopVisitor,
  MerchantOfferOverview,
  OfferEvaluation,
  ShopLessonProgress,
  ShopRankInfo,
  ShopVisitor,
  ToneCheckChallenge,
} from '@dao-of-ink/domain'
import { allCharacters } from '@dao-of-ink/data/characters'
import { mysteryScrolls } from '@dao-of-ink/data/scrolls'
import { customers as defaultCustomers } from '@dao-of-ink/data/shop'
import {
  appraiseAmuletOfferById,
  appraiseOfferById,
  buildAudioGuestChallenge,
  buildHaggleChallenge,
  buildToneCheckChallenge,
  CALLIGRAPHY_EXAM_REWARD,
  enrichDailyShopQueue,
  evaluateCustomerAmuletOffer,
  evaluateCustomerDismissal,
  evaluateCustomerOffer,
  evaluateInspectionSubmission,
  generateDailyVisitors,
  getDynamicHskCustomerReward,
  getInspectionReward,
  getShopRank,
  getUrgentCourierReward,
  listMerchantOffers,
} from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

export interface GenerateLiveVisitorsInput {
  day: number
  reputation: number
  isTutorial: boolean
  ownedScrollIds?: string[]
  completedScrollIds?: string[]
  ownedFormulaIds?: string[]
  completedOrderIds?: string[]
  unlockedCharacterIds?: string[]
  lesson?: ShopLessonProgress
  customerTarget?: number
  customerMemories?: CustomerMemoryMap
  passedExamToday?: boolean
}

export interface ShopWorkerAPI {
  generateVisitors: (
    day: number,
    reputation: number,
    ownedScrollIds?: string[],
    completedScrollIds?: string[],
    ownedFormulaIds?: string[],
    completedOrderIds?: string[],
    unlockedCharacterIds?: string[],
    lesson?: ShopLessonProgress,
    customerTarget?: number,
  ) => ShopVisitor[]
  generateLiveVisitors: (input: GenerateLiveVisitorsInput) => LiveShopVisitor[]
  restoreLiveVisitors: (visitors: LiveShopVisitor[]) => LiveShopVisitor[]
  appraiseOffer: (customerId: string, characterId: string) => OfferEvaluation | null
  appraiseAmuletOffer: (customerId: string, amulet: CraftedAmulet) => OfferEvaluation | null
  evaluateDismissal: (customerId: string, dismissedTodayCount: number) => DismissalEvaluation | null
  buildToneCheck: (characterId: string, customerId: string, seed: number) => ToneCheckChallenge | null
  buildHaggle: (characterId: string, unlockedIds: string[], seed: number) => HaggleChallenge | null
  evaluateInspection: (inspection: CounterfeitInspectionVisitor, submission: InspectionSubmission) => InspectionEvaluation
  getRank: (reputation: number) => ShopRankInfo
  listMerchant: (
    coins: number,
    reputation: number,
    boughtToday: Record<string, number>,
    ownedScrollIds?: string[],
    completedScrollIds?: string[],
    ownedFormulaIds?: string[],
    inkCapacity?: number,
    ink?: number,
  ) => MerchantOfferOverview[]
}

const characterById = new Map(allCharacters.map(c => [c.id, c]))
const customerById = new Map(defaultCustomers.map(c => [c.id, c]))
const dynamicCustomerById = new Map<string, CustomerData>()

function cacheDynamicCustomers(visitors: readonly ShopVisitor[]) {
  for (const visitor of visitors) {
    if (visitor.type === 'customer' && !customerById.has(visitor.customer.id))
      dynamicCustomerById.set(visitor.customer.id, visitor.customer)
  }
}

const workerApi: ShopWorkerAPI = {
  generateVisitors(
    day: number,
    reputation: number,
    ownedScrollIds: string[] = [],
    completedScrollIds: string[] = [],
    ownedFormulaIds: string[] = [],
    completedOrderIds: string[] = [],
    unlockedCharacterIds: string[] = [],
    lesson?: ShopLessonProgress,
    customerTarget?: number,
  ) {
    const result = generateDailyVisitors(
      day,
      reputation,
      undefined,
      undefined,
      ownedScrollIds,
      completedScrollIds,
      ownedFormulaIds,
      completedOrderIds,
      unlockedCharacterIds,
      lesson,
      customerTarget,
      true,
    )
    cacheDynamicCustomers(result)

    return result
  },

  generateLiveVisitors(input) {
    const ownedScrolls = input.ownedScrollIds ?? []
    const completedScrolls = input.completedScrollIds ?? []
    const unlockedIds = input.unlockedCharacterIds ?? []
    const baseVisitors = generateDailyVisitors(
      input.day,
      input.reputation,
      undefined,
      undefined,
      ownedScrolls,
      completedScrolls,
      input.ownedFormulaIds ?? [],
      input.completedOrderIds ?? [],
      unlockedIds,
      input.lesson,
      input.customerTarget,
      true,
    )
    cacheDynamicCustomers(baseVisitors)
    const knownScrollSet = new Set([...ownedScrolls, ...completedScrolls])
    const unownedScrollIds = mysteryScrolls
      .filter(s => !knownScrollSet.has(s.id) && s.chapter <= Math.max(1, input.lesson?.chapter ?? 1))
      .map(s => s.id)

    return enrichDailyShopQueue(baseVisitors, {
      day: input.day,
      isTutorial: input.isTutorial,
      unlockedCharacterIds: unlockedIds,
      ownedFormulaIds: input.ownedFormulaIds ?? [],
      customerMemories: input.customerMemories ?? {},
      unownedScrollIds,
      passedExamToday: input.passedExamToday,
    })
  },

  restoreLiveVisitors(visitors) {
    const restored = visitors.map((entry): LiveShopVisitor => {
      switch (entry.type) {
        case 'customer': {
          const currentCustomer = customerById.get(entry.customer.id)
          const characterId = entry.customer.acceptedItemIds[0] ?? ''
          const level = characterById.get(characterId)?.hskLevel ?? 1
          const customer = currentCustomer ?? { ...entry.customer, reward: getDynamicHskCustomerReward(level) }

          return {
            ...entry,
            customer,
            audioChallenge: entry.audioChallenge
              ? buildAudioGuestChallenge(customer, [entry.audioChallenge.targetCharacterId])
              : entry.audioChallenge,
          }
        }
        case 'inspection':
          return { ...entry, inspection: { ...entry.inspection, ...getInspectionReward(entry.inspection.mode) } }
        case 'urgent': {
          const target = characterById.get(entry.order.targetCharacterId)

          return target ? { ...entry, order: { ...entry.order, ...getUrgentCourierReward(target.strokeCount) } } : entry
        }
        case 'exam':
          return { ...entry, exam: { ...entry.exam, ...CALLIGRAPHY_EXAM_REWARD } }
        default:
          return entry
      }
    })
    cacheDynamicCustomers(restored.filter(entry => entry.type === 'customer'))

    return restored
  },

  appraiseOffer(customerId: string, characterId: string) {
    const dynamicCustomer = dynamicCustomerById.get(customerId)

    if (dynamicCustomer) {
      const character = characterById.get(characterId)

      return character ? evaluateCustomerOffer(dynamicCustomer, character) : null
    }

    return appraiseOfferById(customerId, characterId)
  },

  appraiseAmuletOffer(customerId: string, amulet: CraftedAmulet) {
    const dynamicCustomer = dynamicCustomerById.get(customerId)

    if (dynamicCustomer)
      return evaluateCustomerAmuletOffer(dynamicCustomer, amulet)

    return appraiseAmuletOfferById(customerId, amulet)
  },

  evaluateDismissal(customerId: string, dismissedTodayCount: number) {
    const customer = customerById.get(customerId) ?? dynamicCustomerById.get(customerId)

    return customer ? evaluateCustomerDismissal(customer, dismissedTodayCount) : null
  },

  buildToneCheck(characterId: string, customerId: string, seed: number) {
    const character = characterById.get(characterId)
    const customer = customerById.get(customerId) ?? dynamicCustomerById.get(customerId)

    if (!character || !customer)
      return null

    return buildToneCheckChallenge(
      character,
      customer,
      seed,
      allCharacters,
    )
  },

  buildHaggle(characterId: string, unlockedIds: string[], seed: number) {
    const character = characterById.get(characterId)

    if (!character)
      return null

    return buildHaggleChallenge(
      character,
      unlockedIds,
      seed,
      allCharacters,
    )
  },

  evaluateInspection(inspection, submission) {
    return evaluateInspectionSubmission(inspection, submission)
  },

  getRank(reputation: number) {
    return getShopRank(reputation)
  },

  listMerchant(
    coins: number,
    reputation: number,
    boughtToday: Record<string, number>,
    ownedScrollIds: string[] = [],
    completedScrollIds: string[] = [],
    ownedFormulaIds: string[] = [],
    inkCapacity?: number,
    ink?: number,
  ) {
    return listMerchantOffers(
      coins,
      reputation,
      boughtToday,
      undefined,
      ownedScrollIds,
      completedScrollIds,
      ownedFormulaIds,
      inkCapacity,
      ink,
    )
  },
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
