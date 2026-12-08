import type {
  MerchantOfferOverview,
  OfferEvaluation,
  ShopOrderOverview,
  ShopRankInfo,
  ShopVisitor,
} from '@dao-of-ink/domain'
import {
  appraiseOfferById,
  generateDailyVisitors,
  getShopRank,
  listMerchantOffers,
  listShopOrders,
} from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

export interface ShopWorkerAPI {
  generateVisitors: (day: number, reputation: number) => ShopVisitor[]
  appraiseOffer: (customerId: string, characterId: string) => OfferEvaluation | null
  getRank: (reputation: number) => ShopRankInfo
  listOrders: (stock: Record<string, number>, reputation: number, completedOrderIds: string[]) => ShopOrderOverview[]
  listMerchant: (coins: number, reputation: number, boughtToday: Record<string, number>) => MerchantOfferOverview[]
}

const workerApi: ShopWorkerAPI = {
  generateVisitors(day: number, reputation: number) {
    return generateDailyVisitors(day, reputation)
  },

  appraiseOffer(customerId: string, characterId: string) {
    return appraiseOfferById(customerId, characterId)
  },

  getRank(reputation: number) {
    return getShopRank(reputation)
  },

  listOrders(stock: Record<string, number>, reputation: number, completedOrderIds: string[]) {
    return listShopOrders(stock, reputation, completedOrderIds)
  },

  listMerchant(coins: number, reputation: number, boughtToday: Record<string, number>) {
    return listMerchantOffers(coins, reputation, boughtToday)
  },
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
