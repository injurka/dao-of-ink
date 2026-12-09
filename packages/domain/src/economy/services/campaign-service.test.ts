import type { ShopVisitor } from './trade-service'
import { allCharacters, customers, merchantOffers, shopOrders } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { createCraftedAmulet, getSpellFormulaById, validateAmuletSentence } from '../../grammar/services/grammar-service'
import { campaignCompletionId, getShopCampaignProgress } from './campaign-service'
import { evaluateCustomerAmuletOffer, evaluateCustomerOffer, generateDailyVisitors, listShopOrders } from './trade-service'

const characterByGlyph = new Map(allCharacters.map(character => [character.char, character]))

function storyVisitors(queue: readonly ShopVisitor[]) {
  return queue.flatMap(visitor => visitor.type === 'customer' && visitor.customer.campaign ? [visitor.customer.id] : [])
}

function dailyQueue(
  day: number,
  reputation: number,
  completions: string[],
  formulas: string[] = [],
) {
  return generateDailyVisitors(
    day,
    reputation,
    undefined,
    undefined,
    [],
    [],
    formulas,
    completions,
  )
}

describe('Дорога через перевал', () => {
  it('keeps an unresolved scene available in later days and preserves its order after reloading', () => {
    const first = getShopCampaignProgress([])
    expect(first.totalCount).toBe(27)
    expect(first.nextDay).toBe(3)
    expect(storyVisitors(dailyQueue(2, 200, []))).toEqual([])
    expect(storyVisitors(dailyQueue(3, 0, []))).toEqual(['NPC-road-01-1'])
    expect(storyVisitors(dailyQueue(60, 200, []))).toEqual(['NPC-road-01-1'])

    const firstOnly = [campaignCompletionId('NPC-road-01-1', 60)]
    expect(getShopCampaignProgress(firstOnly).nextDay).toBe(61)
    expect(storyVisitors(dailyQueue(60, 200, firstOnly))).toEqual([])
    expect(storyVisitors(dailyQueue(61, 200, firstOnly))).toEqual(['NPC-road-01-2'])
    const withTemplate = dailyQueue(61, 200, firstOnly).find(visitor => visitor.type === 'merchant')
    expect(withTemplate?.merchant.offerIds).toContain('M-formula-question')
  })

  it('reaches all nine chapters on a fresh timeline and unlocks each board order after its first scene', () => {
    const completions: string[] = []
    const allScenes = customers.filter(customer => customer.campaign)

    for (const customer of allScenes) {
      const scene = customer.campaign!
      const progress = getShopCampaignProgress(completions)
      expect(progress.nextCustomer?.id).toBe(customer.id)
      expect(progress.nextDay).toBe(scene.minDay)
      expect(storyVisitors(dailyQueue(scene.minDay, customer.minReputation, completions))).toEqual([customer.id])

      if (customer.minReputation > 0) {
        expect(storyVisitors(dailyQueue(scene.minDay, customer.minReputation - 1, completions))).toEqual([])
      }

      if (scene.scene === 1) {
        const boardId = `ORD-road-${String(scene.chapter).padStart(2, '0')}`
        const before = listShopOrders({}, customer.minReputation, completions).find(item => item.order.id === boardId)
        expect(before?.isUnlocked).toBeFalse()
        completions.push(campaignCompletionId(customer.id, scene.minDay))
        const after = listShopOrders({}, customer.minReputation, completions).find(item => item.order.id === boardId)
        expect(after?.isUnlocked).toBeTrue()
      }
      else {
        completions.push(campaignCompletionId(customer.id, scene.minDay))
      }
    }

    expect(completions).toHaveLength(27)
    expect(getShopCampaignProgress(completions)).toEqual({
      completedCount: 27,
      totalCount: 27,
      nextCustomer: null,
      nextDay: null,
    })
  })

  it('makes all Chinese requests playable and evaluates a wrong order without accepting the amulet', () => {
    const studyCustomers = customers.filter(customer => customer.studyLine)
    expect(studyCustomers).toHaveLength(45)

    for (const customer of studyCustomers) {
      const studyLine = customer.studyLine!
      const glyphs = [...studyLine.target]
      const chars = glyphs.map(glyph => characterByGlyph.get(glyph)!)
      expect(chars.every(Boolean)).toBeTrue()

      if (customer.requestKind !== 'amulet') {
        expect(chars).toHaveLength(1)
        expect(evaluateCustomerOffer(customer, chars[0]).accepted).toBeTrue()
        expect(evaluateCustomerOffer(customer, characterByGlyph.get('木')!).accepted).toBeFalse()
        continue
      }

      const formula = getSpellFormulaById(customer.requiredFormulaId ?? '')
      expect(formula?.minReputation).toBe(customer.minReputation)
      expect(merchantOffers.some(offer => offer.formulaId === formula?.id && offer.priceCopper === formula?.priceCopper)).toBeTrue()
      expect(studyLine.chinese.replace(/[，。！？]/g, '')).toBe(studyLine.target)

      const ids = chars.map(character => character.id)
      const validation = validateAmuletSentence(ids, formula!.id)
      expect(validation.valid).toBeTrue()
      expect(validateAmuletSentence(ids, null).matchedFormula?.id).toBe(formula?.id)
      const amulet = createCraftedAmulet(
        validation,
        ids,
        4,
        'test-amulet',
      )!
      expect(evaluateCustomerAmuletOffer(customer, amulet).accepted).toBeTrue()
      expect(evaluateCustomerAmuletOffer(customer, { ...amulet, characterIds: [...ids].reverse() }).accepted).toBeFalse()
    }

    for (const order of shopOrders)
      expect(order.requirements.every(req => allCharacters.some(character => character.id === req.characterId))).toBeTrue()
  })
})
