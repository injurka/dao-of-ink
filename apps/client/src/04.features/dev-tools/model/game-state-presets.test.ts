import { allCharacters, initialInventory, mysteryScrolls } from '@dao-of-ink/data'
import { currentProgressionStep, getShopCampaignProgress, isCampaignComplete, isChapterComplete, isSrsMastered, openProgressionSections, SPELL_FORMULAS } from '@dao-of-ink/domain'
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
    expect(palace.quantities['C-xi']).toBeGreaterThan(0)
  })

  it('skips the whole chapter zero and opens the campaign on its first shift', () => {
    const { snapshot } = gameStatePresets.find(preset => preset.id === 'after-tutorial')!
    const progression = snapshot.progression

    expect(isChapterComplete(0, progression)).toBe(true)
    expect(currentProgressionStep(progression)?.id).toBe('ch1-step01')
    expect(openProgressionSections(progression)).toEqual(expect.arrayContaining(['calligraphy', 'counter', 'known-shelf', 'scrolls', 'amulets']))
    expect(snapshot.craftedAmulets.map(amulet => amulet.text)).toContain('你买水')
    expect(snapshot.phraseJournal.map(entry => entry.text)).toContain('你买水')
    expect(snapshot.completedScrollIds).toContain('scroll-ming')
    expect(snapshot.ownedFormulaIds).toContain('F-svo')
    expect(snapshot.seenHints).toContain('ch0-review')
  })

  it('records each introductory stage in the preset itself', () => {
    const [start, firstDay, secondDay] = gameStatePresets

    expect(start?.snapshot.progression.completedActionIds).toEqual([])
    expect(firstDay?.snapshot.progression.completedActionIds).toEqual(['trace:R-shui'])
    expect(currentProgressionStep(secondDay!.snapshot.progression)?.id).toBe('ch0-step03')
  })

  it('fully populates the master save with live content', () => {
    const { snapshot } = gameStatePresets.find(preset => preset.id === 'master')!
    const campaign = getShopCampaignProgress(snapshot.completedOrderIds)

    expect(snapshot.unlockedCharacters.length).toBe(allCharacters.length)
    expect(allCharacters.every(character => snapshot.quantities[character.id] === 3 && isSrsMastered(snapshot.srsProgress?.[character.id]))).toBe(true)
    expect(snapshot.completedScrollIds).toEqual(mysteryScrolls.map(scroll => scroll.id))
    expect(snapshot.ownedFormulaIds).toEqual(SPELL_FORMULAS.map(formula => formula.id))
    expect(campaign.totalCount).toBeGreaterThan(0)
    expect(campaign.completedCount).toBe(campaign.totalCount)
    expect(isCampaignComplete(snapshot.progression)).toBe(true)
  })
})
