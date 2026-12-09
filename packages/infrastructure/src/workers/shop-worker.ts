import type {
  CraftedAmulet,
  MerchantOfferOverview,
  OfferEvaluation,
  ShopOrderOverview,
  ShopRankInfo,
  ShopVisitor,
} from '@dao-of-ink/domain'
import {
  appraiseAmuletOfferById,
  appraiseOfferById,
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
  ) => ShopVisitor[]
  appraiseOffer: (customerId: string, characterId: string) => OfferEvaluation | null
  appraiseAmuletOffer: (customerId: string, amulet: CraftedAmulet) => OfferEvaluation | null
  getRank: (reputation: number) => ShopRankInfo
  listOrders: (stock: Record<string, number>, reputation: number, completedOrderIds: string[]) => ShopOrderOverview[]
  listMerchant: (
    coins: number,
    reputation: number,
    boughtToday: Record<string, number>,
    ownedScrollIds?: string[],
    completedScrollIds?: string[],
    ownedFormulaIds?: string[],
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
    )
  },

  appraiseOffer(customerId: string, characterId: string) {
    return appraiseOfferById(customerId, characterId)
  },

  appraiseAmuletOffer(customerId: string, amulet: CraftedAmulet) {
    return appraiseAmuletOfferById(customerId, amulet)
  },

  getRank(reputation: number) {
    return getShopRank(reputation)
  },

  listOrders(stock: Record<string, number>, reputation: number, completedOrderIds: string[]) {
    return listShopOrders(stock, reputation, completedOrderIds)
  },

  listMerchant(
    coins: number,
    reputation: number,
    boughtToday: Record<string, number>,
    ownedScrollIds: string[] = [],
    completedScrollIds: string[] = [],
    ownedFormulaIds: string[] = [],
  ) {
    return listMerchantOffers(
      coins,
      reputation,
      boughtToday,
      undefined,
      ownedScrollIds,
      completedScrollIds,
      ownedFormulaIds,
    )
  },
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
