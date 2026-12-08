import { allCharacters } from '@dao-of-ink/data'

export const alchemyCharactersById = new Map(allCharacters.map(character => [character.id, character]))

export function alchemyGlyph(id: string): string {
  return alchemyCharactersById.get(id)?.char ?? id
}

export function formatAlchemyFormula(ids: string[]): string {
  return ids.map(alchemyGlyph).join(' + ')
}
