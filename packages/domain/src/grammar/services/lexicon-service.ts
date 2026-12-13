import type { CharacterData, LexemeData } from '@dao-of-ink/data'
import { allCharacters, lexicon } from '@dao-of-ink/data'

const charactersById = new Map(allCharacters.map(character => [character.id, character]))
const charactersByGlyph = new Map(allCharacters.map(character => [character.char, character]))
const lexemeById = new Map(lexicon.map(lexeme => [lexeme.id, lexeme]))
const lexemeByForm = new Map(lexicon.map(lexeme => [lexeme.form, lexeme]))

export function getLexemeById(id: string): LexemeData | undefined {
  return lexemeById.get(id)
}

export function getLexemeByForm(form: string): LexemeData | undefined {
  return lexemeByForm.get(form)
}

export function getCharacterById(id: string): CharacterData | undefined {
  return charactersById.get(id)
}

export function getCharacterByGlyph(glyph: string): CharacterData | undefined {
  return charactersByGlyph.get(glyph)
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
