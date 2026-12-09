import { allCharacters, hskCurriculum, hskWriting, legacyCharacters, radicalGroups } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'

describe('HSK character catalog', () => {
  const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
  const byId = new Map(allCharacters.map(character => [character.id, character]))

  it('covers the new exam reading lists and preserves the official writing groups', () => {
    expect(hskCurriculum.map(volume => volume.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(hskCurriculum.map(volume => volume.characters.length)).toEqual([246, 125, 284, 441, 431, 413, 383, 383, 382])
    expect(hskWriting.map(group => group.level)).toEqual(['1–2', '3', '4', '5', '6', '7–9'])
    expect(hskWriting.map(group => group.characters.length)).toEqual([100, 150, 150, 150, 150, 500])

    const examGlyphs = new Set(hskCurriculum.flatMap(volume => volume.characters))
    const writingGlyphs = new Set(hskWriting.flatMap(group => group.characters))

    expect(examGlyphs.size).toBe(3088)
    expect(writingGlyphs.size).toBe(1200)
    expect(allCharacters.filter(character => character.hskLevel).map(character => character.char).sort()).toEqual([...examGlyphs].sort())
    expect([...writingGlyphs].every(glyph => examGlyphs.has(glyph))).toBe(true)

    for (const volume of hskCurriculum) {
      for (const glyph of volume.characters) {
        expect(byGlyph.get(glyph)?.hskLevel).toBe(volume.level)
      }
    }

    expect(byGlyph.get('木')?.hskLevel).toBe(5)
    expect(byGlyph.get('嗯')?.hskLevel).toBe(4)
    expect(byGlyph.get('囍')?.hskLevel).toBeNull()
  })

  it('preserves the original pages and resolves every active recipe by a unique set of tablets', () => {
    const themes = new Set(radicalGroups.map(group => group.id))
    const recipeSignatures = new Set<string>()
    const usedComponentIds = new Set(allCharacters.flatMap(character => character.components))

    expect(legacyCharacters).toHaveLength(55)
    expect(byId.size).toBe(allCharacters.length)
    expect(byGlyph.size).toBe(allCharacters.length)

    for (const character of allCharacters) {
      expect(themes.has(character.themeGroupId)).toBe(true)
      expect(character.strokeCount).toBeGreaterThan(0)
      expect(character.pinyin).toBeTruthy()
      expect(character.translation).toBeTruthy()

      if (character.hskLevel === 0)
        expect(usedComponentIds.has(character.id)).toBe(true)

      if (character.components.length === 0)
        continue

      expect(character.components.length).toBeGreaterThanOrEqual(2)
      expect(character.components.length).toBeLessThanOrEqual(8)

      const signature = JSON.stringify([...character.components].sort())

      expect(recipeSignatures.has(signature)).toBe(false)
      recipeSignatures.add(signature)

      const componentTiers = character.components.map(id => byId.get(id)?.tier)
      expect(componentTiers.every(tier => tier !== undefined && tier < character.tier)).toBe(true)
    }
  })
})
