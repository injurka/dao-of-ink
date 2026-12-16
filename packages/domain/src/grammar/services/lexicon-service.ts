import type { CharacterData, LexemeData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data/characters'
import { lexicon } from '@dao-of-ink/data/grammar'

const charactersById = new Map(allCharacters.map(character => [character.id, character]))
const charactersByGlyph = new Map<string, CharacterData[]>()
const lexemeById = new Map(lexicon.map(lexeme => [lexeme.id, lexeme]))
const lexemeByForm = new Map(lexicon.map(lexeme => [lexeme.form, lexeme]))

for (const character of allCharacters) {
  const variants = charactersByGlyph.get(character.char)

  if (variants)
    variants.push(character)
  else
    charactersByGlyph.set(character.char, [character])
}

export function getLexemeById(id: string): LexemeData | undefined {
  return lexemeById.get(id)
}

export function getLexemeByForm(form: string): LexemeData | undefined {
  return lexemeByForm.get(form)
}

export function getCharacterById(id: string): CharacterData | undefined {
  return charactersById.get(id)
}

export function getCharacterByGlyph(glyph: string, known?: ReadonlySet<string> | null): CharacterData | undefined {
  const variants = charactersByGlyph.get(glyph)

  return known ? variants?.findLast(character => known.has(character.id)) : variants?.at(-1)
}

export function getLexemeCharacters(lexeme: LexemeData, known?: ReadonlySet<string> | null): CharacterData[] | null {
  const characters = lexeme.characters && lexeme.characters.length > 1
    ? lexeme.characters.map(id => charactersById.get(id))
    : [...lexeme.form].map(glyph => getCharacterByGlyph(glyph, known))

  if (!characters.every(character => character !== undefined))
    return null

  return known && !characters.every(character => known.has(character.id)) ? null : characters
}

/**
 * Лексема для одного знака. Если знак ещё не описан в лексиконе, фразовое
 * употребление невозможно: знак остаётся единицей прописи и Книги Дао.
 */
export function resolveCharacterLexeme(character: CharacterData): LexemeData | null {
  const lexeme = lexemeByForm.get(character.char)

  if (lexeme && (!lexeme.characters || lexeme.characters.length === 1))
    return lexeme

  return null
}

/**
 * Лексема для последовательности знаков (слот может занимать несколько
 * клеток). Возвращает null, если такой словоформы в лексиконе нет.
 */
export function resolveWordLexeme(characters: readonly CharacterData[]): LexemeData | null {
  if (characters.length === 0)
    return null

  if (characters.length === 1)
    return resolveCharacterLexeme(characters[0]!)

  const form = characters.map(character => character.char).join('')
  const lexeme = lexemeByForm.get(form)

  if (!lexeme)
    return null

  if (lexeme.characters) {
    const matches = lexeme.characters.length === characters.length
      && lexeme.characters.every((id, index) => characters[index]?.id === id)

    if (!matches)
      return null
  }

  return lexeme
}

export const allLexemes: readonly LexemeData[] = lexicon
