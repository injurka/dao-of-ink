import { allCharacters, customers, merchantOffers, shopOrders } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { consumeCharacters, creditCharacters } from '../../inventory/inventory-service'
import {
  evaluateCustomerOffer,
  generateDailyVisitors,
  getShopRank,
  listMerchantOffers,
  listShopOrders,
} from './trade-service'

describe('Shop TradeService', () => {
  it('evaluates exact, preferred bonus, creative semantic, and rejected customer offers', () => {
    const blacksmith = customers.find(c => c.id === 'NPC-blacksmith-01')!
    const huo = allCharacters.find(c => c.id === 'R-huo')!
    const fen = allCharacters.find(c => c.id === 'C-fen')!
    const shui = allCharacters.find(c => c.id === 'R-shui')!

    const exact = evaluateCustomerOffer(blacksmith, huo)
    expect(exact.accepted).toBe(true)
    expect(exact.verdict).toBe('accepted')
    expect(exact.copperReward).toBe(blacksmith.reward.copper)

    const preferred = evaluateCustomerOffer(blacksmith, fen)
    expect(preferred.accepted).toBe(true)
    expect(preferred.verdict).toBe('perfect')
    expect(preferred.copperReward).toBeGreaterThan(blacksmith.reward.copper)
    expect(preferred.reputationReward).toBeGreaterThan(blacksmith.reward.reputation)

    const rejected = evaluateCustomerOffer(blacksmith, shui)
    expect(rejected.accepted).toBe(false)
    expect(rejected.verdict).toBe('rejected')
    expect(rejected.copperReward).toBe(0)

    // Semantic match: Крестьянин Ли (water/protection) получает 士 (protection) как творческое решение
    const farmer = customers.find(c => c.id === 'NPC-farmer-01')!
    const shi = allCharacters.find(c => c.id === 'R-shi')!
    const creative = evaluateCustomerOffer(farmer, shi)
    expect(creative.accepted).toBe(true)
    expect(creative.verdict).toBe('creative')
    expect(creative.copperReward).toBeLessThan(farmer.reward.copper)
    expect(creative.copperReward).toBeGreaterThan(0)
  })

  it('generates deterministic daily visitors starting with Farmer Li on Day 1, includes wandering merchant, and adds VIPs at higher reputation', () => {
    const day1A = generateDailyVisitors(
      1,
      0,
      customers,
      merchantOffers,
    )
    const day1B = generateDailyVisitors(
      1,
      0,
      customers,
      merchantOffers,
    )

    const visitorId = (v: typeof day1A[number]) => v.type === 'customer' ? v.customer.id : v.merchant.id
    expect(day1A.map(visitorId)).toEqual(day1B.map(visitorId))
    expect(day1A.length).toBe(5)
    expect(day1A[0].type).toBe('customer')

    if (day1A[0].type === 'customer')
      expect(day1A[0].customer.id).toBe('NPC-farmer-01')

    const merchantEntry = day1A.find(v => v.type === 'merchant')
    expect(merchantEntry).toBeDefined()

    if (merchantEntry?.type === 'merchant')
      expect(merchantEntry.merchant.offerIds.length).toBeGreaterThanOrEqual(3)

    const day3HighRep = generateDailyVisitors(
      3,
      40,
      customers,
      merchantOffers,
    )
    expect(day3HighRep.length).toBe(5)
    expect(day3HighRep.some(v => v.type === 'customer' && v.customer.kind === 'special')).toBe(true)
    expect(day3HighRep.some(v => v.type === 'merchant')).toBe(true)
    expect(new Set(day3HighRep.map(visitorId)).size).toBe(day3HighRep.length)
  })

  it('computes shop reputation rank progression accurately', () => {
    const novice = getShopRank(0)
    expect(novice.level).toBe(1)
    expect(novice.nextThreshold).toBe(20)
    expect(novice.progress).toBe(0)

    const apprentice = getShopRank(35)
    expect(apprentice.level).toBe(2)
    expect(apprentice.progress).toBeCloseTo(0.5, 2)

    const grandmaster = getShopRank(140)
    expect(grandmaster.level).toBe(4)
    expect(grandmaster.nextThreshold).toBeNull()
    expect(grandmaster.progress).toBe(1)
  })

  it('evaluates shop order board requirements and merchant stock limits', () => {
    const orders = listShopOrders(
      { 'R-shui': 2, 'R-tu': 1 },
      0,
      [],
      shopOrders,
    )
    const harvest = orders.find(o => o.order.id === 'ORD-valley-harvest')!
    const palace = orders.find(o => o.order.id === 'ORD-palace-wedding')!

    expect(harvest.isUnlocked).toBe(true)
    expect(harvest.canFulfill).toBe(true)
    expect(palace.isUnlocked).toBe(false)
    expect(palace.canFulfill).toBe(false)

    const offers = listMerchantOffers(
      25,
      0,
      { 'M-ink-small': 4 },
      merchantOffers,
    )
    const smallInk = offers.find(o => o.offer.id === 'M-ink-small')!
    const bundle = offers.find(o => o.offer.id === 'M-bundle-elements')!

    expect(smallInk.remainingStock).toBe(0)
    expect(smallInk.canBuy).toBe(false)
    expect(bundle.canBuy).toBe(true)
  })

  it('atomically consumes and credits inventory stocks', () => {
    const base = { 'R-mu': 2, 'R-huo': 1 }
    const consumed = consumeCharacters(base, ['R-mu', 'R-mu', 'R-huo'])
    expect(consumed).toEqual({ 'R-mu': 0, 'R-huo': 0 })
    expect(consumeCharacters(base, ['R-mu', 'R-mu', 'R-mu'])).toBeNull()

    const credited = creditCharacters(base, [{ characterId: 'R-tu', quantity: 2 }, { characterId: 'R-mu', quantity: 1 }])
    expect(credited).toEqual({ 'R-mu': 3, 'R-huo': 1, 'R-tu': 2 })
  })
})
