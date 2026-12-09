import { allCharacters } from '@dao-of-ink/data'

export const dictionaryCharactersByGlyph = new Map(allCharacters.map(character => [character.char, character]))
