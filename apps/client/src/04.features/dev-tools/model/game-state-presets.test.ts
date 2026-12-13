import { allCharacters, initialInventory, mysteryScrolls, shopOrders } from '@dao-of-ink/data'
import { getShopCampaignProgress, isSrsMastered, SPELL_FORMULAS } from '@dao-of-ink/domain'
import { describe, expect, it } from 'bun:test'
import { gameStatePresets } from './game-state-presets'

describe('game state presets', () => {
  it('keeps introductory states and grows the known catalog through the palace', () => {
    const knownIds = new Set(allCharacters.map(character => character.id))
    const [start] = gameStatePresets
    let previousCount = 0
    let previousDay = start!.snapshot.day

    expect(start?.snapshot.quantities).toEqual(initialInventory.quantities)

    for (const { snapshot } of gameStatePresets) {
      // Внутри одного дня снимки могут совпадать по составу; с новым днём каталог растёт.
      if (snapshot.day > previousDay)
        expect(snapshot.unlockedCharacters.length).toBeGreaterThan(previousCount)
      else
        expect(snapshot.unlockedCharacters.length).toBeGreaterThanOrEqual(previousCount)

      previousDay = snapshot.day
      expect(new Set(snapshot.unlockedCharacters).size).toBe(snapshot.unlockedCharacters.length)
      expect(snapshot.unlockedCharacters.every(id => knownIds.has(id) && Number.isSafeInteger(snapshot.quantities[id]))).toBe(true)
      expect(snapshot.completedScrollIds.every(id => snapshot.ownedScrollIds.includes(id))).toBe(true)
      previousCount = snapshot.unlockedCharacters.length
    }

    const palace = gameStatePresets.find(preset => preset.id === 'palace')!.snapshot
    expect(palace.unlockedCharacters.length).toBeGreaterThanOrEqual(1000)
    expect(palace.completedOrderIds).not.toContain('ORD-palace-wedding')
    expect(palace.quantities['C-xi']).toBeGreaterThan(0)
  })

  it('fully populates the master save with live content', () => {
    const { snapshot } = gameStatePresets.find(preset => preset.id === 'master')!
    const campaign = getShopCampaignProgress(snapshot.completedOrderIds)

    expect(snapshot.unlockedCharacters.length).toBe(allCharacters.length)
    expect(allCharacters.every(character => snapshot.quantities[character.id] === 3 && isSrsMastered(snapshot.srsProgress?.[character.id]))).toBe(true)
    expect(snapshot.completedScrollIds).toEqual(mysteryScrolls.map(scroll => scroll.id))
    expect(snapshot.ownedFormulaIds).toEqual(SPELL_FORMULAS.map(formula => formula.id))
    expect(shopOrders.every(order => snapshot.completedOrderIds.includes(order.id))).toBe(true)
    expect(campaign.totalCount).toBeGreaterThan(0)
    expect(campaign.completedCount).toBe(campaign.totalCount)
  })
})
