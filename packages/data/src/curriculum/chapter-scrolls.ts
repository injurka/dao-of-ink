import type { CharacterData, MysteryScrollData } from '../types'
import entries from './json/chapter-scrolls.json'

export function buildChapterScrolls(catalog: readonly CharacterData[]): MysteryScrollData[] {
  const byGlyph = new Map(catalog.map(character => [character.char, character]))

  return entries.map(([level, opened, glyph, title, hintText]) => {
    const character = typeof glyph === 'string' ? byGlyph.get(glyph) : undefined

    if (typeof glyph !== 'string' || typeof title !== 'string' || typeof hintText !== 'string' || !character || typeof level !== 'number' || typeof opened !== 'number')
      throw new Error(`Incomplete chapter scroll for ${glyph}`)

    return {
      id: `scroll-hsk-${glyph.codePointAt(0)!.toString(16)}`,
      targetCharacterId: character.id,
      char: character.char,
      pinyin: character.pinyin,
      translation: character.translation,
      tier: character.tier,
      chapter: level,
      title,
      hintText,
      studyUnlock: {
        level,
        opened,
        minDistinctTablets: 1 + Math.ceil(level / 3),
      },
    }
  })
}
