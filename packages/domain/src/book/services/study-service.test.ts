import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import { chapterRosters, progressionPlan } from '@dao-of-ink/data/curriculum'
import { initialInventory } from '@dao-of-ink/data/inventory'
import { merchantOffers } from '@dao-of-ink/data/shop'
import { describe, expect, it } from 'bun:test'
import { hasUnlockedStudyComponents, isCompositeStudyTarget } from './study-service'

const catalog = new Map(allCharacters.flatMap(character => [
  [character.id, character] as const,
  [character.char, character] as const,
]))

function directSources(): Set<string> {
  return new Set([
    ...Object.keys(initialInventory.quantities),
    ...chapterRosters.flatMap(roster => roster.lessons.flatMap(lesson => lesson.characters)),
    ...progressionPlan.flatMap(step => step.newCharacters),
    ...merchantOffers.flatMap(offer => offer.items?.map(item => item.characterId) ?? []),
  ])
}

describe('hasUnlockedStudyComponents', () => {
  it('does not let never-learnable graphic components block a scroll forever', () => {
    const vegetable = allCharacters.find(character => character.char === '菜')!

    expect(vegetable.components).toContain('R-co')

    const unlocked = new Set([
      ...directSources(),
      ...allCharacters.filter(character => character.hskLevel && character.hskLevel > 0).map(character => character.id),
    ])

    unlocked.delete('R-co')
    expect(hasUnlockedStudyComponents(vegetable, unlocked, catalog)).toBe(true)
  })

  it('still requires obtainable component tablets such as 日 and 月', () => {
    const light = allCharacters.find(character => character.char === '明')!

    expect(hasUnlockedStudyComponents(light, new Set(['R-ri']), catalog)).toBe(false)
    expect(hasUnlockedStudyComponents(light, new Set(['R-ri', 'R-yue']), catalog)).toBe(true)
  })

  it('keeps composite scroll targets as prerequisites once they are obtainable', () => {
    const doubleHappiness = allCharacters.find(character => character.char === '囍')!

    expect(hasUnlockedStudyComponents(doubleHappiness, new Set(['C-ji']), catalog)).toBe(false)
    expect(hasUnlockedStudyComponents(doubleHappiness, new Set(['C-zhe']), catalog)).toBe(true)
  })

  it('allows every scroll to become ready through normal unlock sources', () => {
    const unlocked = directSources()
    const scrollTargetIds = new Set(mysteryScrolls.map(scroll => scroll.targetCharacterId))

    for (const character of allCharacters) {
      if (character.hskLevel && character.hskLevel > 0)
        unlocked.add(character.id)
    }

    let changed = true
    const completedScrolls = new Set<string>()

    while (changed) {
      changed = false

      for (const character of allCharacters) {
        if (unlocked.has(character.id) || scrollTargetIds.has(character.id))
          continue

        if (!isCompositeStudyTarget(character) || !hasUnlockedStudyComponents(character, unlocked, catalog))
          continue

        unlocked.add(character.id)
        changed = true
      }

      for (const scroll of mysteryScrolls) {
        if (completedScrolls.has(scroll.id))
          continue

        const target = catalog.get(scroll.targetCharacterId)

        if (!target || !isCompositeStudyTarget(target) || !hasUnlockedStudyComponents(target, unlocked, catalog))
          continue

        completedScrolls.add(scroll.id)
        unlocked.add(target.id)
        changed = true
      }
    }

    expect(completedScrolls.size).toBe(mysteryScrolls.length)
  })
})
