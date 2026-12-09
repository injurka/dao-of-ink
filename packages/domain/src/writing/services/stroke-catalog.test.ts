import { allCharacters, hskCurriculum, hskWriting, strokeData } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'

describe('calligraphy stroke profiles', () => {
  it('covers the complete current HSK exam reading and handwriting lists', () => {
    const writableGlyphs = new Set(strokeData.map(profile => profile.char))
    const examReading = hskCurriculum.flatMap(volume => volume.characters)
    const examWriting = hskWriting.flatMap(group => group.characters)

    expect(examReading).toHaveLength(3088)
    expect(examWriting).toHaveLength(1200)
    expect(examReading.filter(glyph => !writableGlyphs.has(glyph))).toEqual([])
    expect(examWriting.filter(glyph => !writableGlyphs.has(glyph))).toEqual([])
  })

  it('keeps stable profile IDs and stroke counts aligned with catalog entries', () => {
    const charactersById = new Map(allCharacters.map(character => [character.id, character]))
    const strokeIds = new Set(strokeData.map(profile => profile.id))
    const invalidProfiles = strokeData.filter((profile) => {
      const character = charactersById.get(profile.id)

      return profile.char !== character?.char || profile.medians.length !== character.strokeCount
    })

    expect(strokeData.find(profile => profile.char === '囍')?.id).toBe('C-xi')
    expect(strokeIds.size).toBe(strokeData.length)
    expect(strokeIds.size).toBe(allCharacters.length)
    expect(invalidProfiles.map(profile => profile.char)).toEqual([])
  })
})
