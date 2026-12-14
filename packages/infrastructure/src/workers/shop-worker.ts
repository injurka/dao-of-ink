import type {
  CraftedAmulet,
  DismissalEvaluation,
  MerchantOfferOverview,
  OfferEvaluation,
  ShopLessonProgress,
  ShopOrderOverview,
  ShopRankInfo,
  ShopVisitor,
} from '@dao-of-ink/domain'
import { customers as defaultCustomers } from '@dao-of-ink/data'
import {
  appraiseAmuletOfferById,
  appraiseOfferById,
  evaluateCustomerDismissal,
  generateDailyVisitors,
  getShopRank,
  listMerchantOffers,
  listShopOrders,
} from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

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
  appraiseOffer: (customerId: string, characterId: string) => OfferEvaluation | null
  appraiseAmuletOffer: (customerId: string, amulet: CraftedAmulet) => OfferEvaluation | null
  evaluateDismissal: (customerId: string, dismissedTodayCount: number) => DismissalEvaluation | null
  getRank: (reputation: number) => ShopRankInfo
  listOrders: (stock: Record<string, number>, reputation: number, completedOrderIds: string[], unlockedCharacterIds?: string[]) => ShopOrderOverview[]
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
    return generateDailyVisitors(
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
    )
  },

  appraiseOffer(customerId: string, characterId: string) {
    return appraiseOfferById(customerId, characterId)
  },

  appraiseAmuletOffer(customerId: string, amulet: CraftedAmulet) {
    return appraiseAmuletOfferById(customerId, amulet)
  },

  evaluateDismissal(customerId: string, dismissedTodayCount: number) {
    const customer = defaultCustomers.find(c => c.id === customerId)

    return customer ? evaluateCustomerDismissal(customer, dismissedTodayCount) : null
  },

  getRank(reputation: number) {
    return getShopRank(reputation)
  },

  listOrders(
    stock: Record<string, number>,
    reputation: number,
    completedOrderIds: string[],
    unlockedCharacterIds?: string[],
  ) {
    return listShopOrders(
      stock,
      reputation,
      completedOrderIds,
      undefined,
      unlockedCharacterIds,
    )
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
