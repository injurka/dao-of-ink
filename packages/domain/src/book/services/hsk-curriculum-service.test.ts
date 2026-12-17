import { allCharacters, lexicon } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { buildHskCurriculum } from './hsk-curriculum-service'

describe('HSK 1-3 curriculum & HSK 4-9 archive separation', () => {
  it('prioritizes signs that complete an available phrase within the same readiness tier', () => {
    const glyphs = ['我', '买', '茶', '一']
    const catalog = glyphs.map(glyph => ({
      ...allCharacters.find(character => character.char === glyph)!,
      hskLevel: 1,
      tier: 0,
      components: [],
    }))
    const overview = buildHskCurriculum({
      catalog,
      lexiconEntries: [],
      unlockedIds: catalog.slice(0, 2).map(character => character.id),
      srsProgress: {},
      currentDay: 12,
      currentChapter: 2,
      batchSize: 1,
    })

    expect(overview.volumes[0]!.nextBatch.map(character => character.char)).toEqual(['茶'])
  })

  it('separates HSK 1-3 thematic course (~655 chars) from HSK 4-9 archive', () => {
    const overview = buildHskCurriculum({
      catalog: allCharacters,
      lexiconEntries: lexicon,
      unlockedIds: ['R-shui', 'R-ri', 'C-you-25'].filter(id => allCharacters.some(c => c.id === id)),
      srsProgress: {},
      currentDay: 12,
      currentChapter: 2,
    })

    expect(overview.volumes.map(v => v.level)).toEqual([1, 2, 3])
    expect(overview.archiveLevels.map(a => a.level)).toEqual([4, 5, 6, 7, 8, 9])
    expect(overview.courseTotal).toBe(655)
    expect(overview.archiveTotal).toBeGreaterThan(2000)

    // Progressive chapter gating: in chapter 2, volume 1 is open while volumes 2 & 3 await chapters 4 and 7
    expect(overview.volumes[0]!.isUnlocked).toBe(true)
    expect(overview.volumes[1]!.isUnlocked).toBe(false)
    expect(overview.volumes[2]!.isUnlocked).toBe(false)

    // Modules & compound words populate volume 1
    expect(overview.volumes[0]!.modules.length).toBeGreaterThanOrEqual(4)
    expect(overview.volumes[0]!.nextBatch.length).toBe(5)
    expect(overview.volumes[0]!.relatedWords.length).toBeGreaterThan(10)
  })
})
