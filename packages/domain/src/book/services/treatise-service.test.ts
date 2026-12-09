import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters, legacyCharacters, mysteryScrolls, radicalGroups } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { createInitialSrsCard, reviewSrsCard } from '../../writing/services/srs-service'
import { buildTreatiseOverview } from './treatise-service'

function buildOverview(unlockedCharacters: readonly string[], currentDay = 3, catalog: readonly CharacterData[] = allCharacters) {
  // 木 закреплён (2 повтора), следующий повтор — день 5.
  const muCard = reviewSrsCard(
    reviewSrsCard(
      createInitialSrsCard('R-mu', 1),
      'R-mu',
      5,
      1,
    ),
    'R-mu',
    5,
    2,
  )

  return buildTreatiseOverview({
    unlockedCharacters,
    srsProgress: { 'R-mu': muCard },
    completedScrollIds: ['scroll-lin'],
    currentDay,
    writableCharacterIds: ['R-mu', 'R-huo', 'C-lin'],
    catalog,
    groups: radicalGroups,
    scrolls: mysteryScrolls,
  })
}

describe('TreatiseService (Book of Dao)', () => {
  it('counts unlocked, mastered, due and scroll-restored pages', () => {
    const overview = buildOverview(['R-mu', 'R-huo', 'C-lin', 'R-ni'])

    expect(overview.totalCharacters).toBe(allCharacters.length)
    expect(overview.unlockedCount).toBe(4)
    expect(overview.masteredCount).toBe(1)
    // R-huo и C-lin без карточек ждут повторения; R-mu повторяется только в день 5; R-ni не прописывается.
    expect(overview.dueCount).toBe(2)
    expect(overview.restoredCount).toBe(1)
    expect(overview.completedScrollsCount).toBe(1)
    expect(overview.totalScrollsCount).toBe(mysteryScrolls.length)
    expect(overview.overallProgress).toBe(4 / allCharacters.length)
  })

  it('links a restored page to the scroll that restored it', () => {
    const overview = buildOverview(['R-mu', 'C-lin'])

    const lin = overview.branches
      .flatMap(branch => branch.slots)
      .find(slot => slot.character.id === 'C-lin')!

    expect(lin.restoringScroll?.id).toBe('scroll-lin')
    expect(lin.isDueForReview).toBe(true)
    expect(lin.isMastered).toBe(false)

    const mu = overview.branches.flatMap(branch => branch.slots).find(slot => slot.character.id === 'R-mu')!

    expect(mu.restoringScroll).toBeNull()
    expect(mu.isMastered).toBe(true)
    expect(mu.isDueForReview).toBe(false)
  })

  it('summarizes branches and marks a fully opened branch as restored', () => {
    const overview = buildOverview(allCharacters.map(character => character.id))

    expect(overview.branches.map(branch => branch.group.id)).toEqual(radicalGroups.map(group => group.id))
    expect(overview.branches.every(branch => branch.isRestored)).toBe(true)
    expect(overview.branches.every(branch => branch.progress === 1)).toBe(true)
    expect(overview.branches.flatMap(branch => branch.slots)).toHaveLength(allCharacters.length)

    // В каждой ветви знаки идут от радикалов к составным.
    for (const branch of overview.branches) {
      const tiers = branch.slots.map(slot => slot.character.tier)

      expect([...tiers].sort((a, b) => a - b)).toEqual(tiers)
    }
  })

  it('builds tiers bottom-up and names them by composition depth', () => {
    const overview = buildOverview(['R-mu', 'C-lin'], 3, legacyCharacters)

    expect(overview.steps.map(step => step.step.tier)).toEqual([0, 1, 2, 3])
    expect(overview.steps.map(step => step.step.name)).toEqual(['Основы', 'Первые сочетания', 'Сложные сочетания', 'Составные печати'])

    expect(overview.steps[0]!.totalCount).toBe(42)
    expect(overview.steps[0]!.unlockedCount).toBe(1)
    expect(overview.steps[1]!.totalCount).toBe(8)
    expect(overview.steps[1]!.unlockedCount).toBe(1)
    expect(overview.steps[1]!.restoredCount).toBe(1)
    expect(overview.steps[2]!.unlockedCount).toBe(0)
  })

  it('moves sparse groups into living nature and home branches', () => {
    const overview = buildOverview([], 3, legacyCharacters)
    const charsOf = (groupId: string) => overview.branches
      .find(branch => branch.group.id === groupId)!
      .slots
      .map(slot => slot.character.char)

    expect(charsOf('TG-flora')).toEqual(['马', '木', '鱼', '林', '森'])
    expect(charsOf('TG-home')).toEqual(['门', '书', '丝', '米', '买', '吃', '茶', '家', '喝'])
    expect(overview.branches).toHaveLength(5)
    expect(overview.branches.every(branch => branch.totalCount >= 5)).toBe(true)
  })
})
