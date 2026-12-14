import { allCharacters, dictionaryNotes } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { normalizePinyinSyllable, resolveCharacterStructure } from './character-structure-service'

const byId = new Map(allCharacters.map(c => [c.id, c] as const))
const byGlyph = new Map(allCharacters.map(c => [c.char, c] as const))

describe('character structure service (phonosemantic breakdown)', () => {
  it('normalizes pinyin syllables without tones', () => {
    expect(normalizePinyinSyllable('mā')).toBe('ma')
    expect(normalizePinyinSyllable('qíng')).toBe('qing')
    expect(normalizePinyinSyllable('lǜ')).toBe('lv')
  })

  it('prefers curated dictionaryNotes when present', () => {
    const shi = byGlyph.get('是')!
    const resolved = resolveCharacterStructure(
      shi,
      byId,
      dictionaryNotes,
      byGlyph,
    )

    expect(resolved.isAuto).toBe(false)
    expect(resolved.kind).toBe('compound-ideograph')
    expect(resolved.parts).toEqual(['日', '疋'])
  })

  it('automatically detects phonosemantic pairs across uncurated HSK 1-3 characters', () => {
    const qian = byGlyph.get('钱')

    if (qian) {
      const resolved = resolveCharacterStructure(
        qian,
        byId,
        undefined,
        byGlyph,
      )
      expect(resolved.isAuto).toBe(true)
      expect(resolved.parts?.length).toBeGreaterThanOrEqual(2)
    }

    const hsk13 = allCharacters.filter(c => c.hskLevel && c.hskLevel <= 3)
    let phonosemanticCount = 0
    let describedCount = 0

    for (const char of hsk13) {
      const resolved = resolveCharacterStructure(
        char,
        byId,
        dictionaryNotes,
        byGlyph,
      )

      if (resolved.note.length > 0)
        describedCount += 1

      if (resolved.kind === 'phonosemantic')
        phonosemanticCount += 1
    }

    expect(describedCount).toBe(hsk13.length)
    expect(phonosemanticCount).toBeGreaterThanOrEqual(90)
  })
})
