import type { Character } from '~/shared/types'
import dictionaryData from '../data/dictionary.json'

const characters = dictionaryData as Character[]

/**
 * Finds a character by its unique string ID.
 * @param id The ID of the character to find.
 * @returns The matching Character, or undefined if not found.
 */
export function findCharacterById(id: string): Character | undefined {
  return characters.find(c => c.id === id)
}

/**
 * Finds a character by its Chinese symbol.
 * @param symbol The symbol of the character to find.
 * @returns The matching Character, or undefined if not found.
 */
export function findCharacterBySymbol(symbol: string): Character | undefined {
  return characters.find(c => c.symbol === symbol)
}

/**
 * Searches characters matching the query against ID, symbol, pinyin, or translation (case-insensitive).
 * Returns an empty array if the query is empty or only whitespace.
 * @param query The search query.
 * @returns An array of matching Characters.
 */
export function searchCharacters(query: string): Character[] {
  const trimmed = query.trim().toLowerCase()
  if (!trimmed) {
    return []
  }

  return characters.filter(c =>
    c.id.toLowerCase().includes(trimmed)
    || c.symbol.toLowerCase().includes(trimmed)
    || c.pinyin.toLowerCase().includes(trimmed)
    || c.translation.toLowerCase().includes(trimmed),
  )
}

/**
 * Finds characters that contain ALL the specified radicals.
 * Returns an empty array if the input radicals array is empty.
 * @param radicals The list of radicals to filter by.
 * @returns An array of matching Characters.
 */
export function findCombination(radicals: string[]): Character[] {
  if (radicals.length === 0) {
    return []
  }

  return characters.filter(c =>
    radicals.every(r => c.radicals.includes(r)),
  )
}
