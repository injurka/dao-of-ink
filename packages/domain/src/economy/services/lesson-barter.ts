import type { CharacterData } from '@dao-of-ink/data'

type BarterCharacter = Pick<CharacterData, 'id' | 'themeGroupId'>

export interface LessonBarterTerms {
  tabletCount: number
  themeCount: number
  requiredCharacterIds?: readonly string[]
}

export function getLessonBarterTerms(strokeCount: number, knownCharacters: readonly BarterCharacter[]): LessonBarterTerms {
  const tabletCount = strokeCount <= 5 ? 2 : strokeCount <= 9 ? 3 : 4
  const knownThemes = new Set(knownCharacters.map(character => character.themeGroupId))
  const themeCount = tabletCount >= 3 && knownThemes.size >= 2 ? 2 : 1

  return { tabletCount, themeCount }
}

export function matchesLessonBarterTerms(payment: readonly BarterCharacter[], terms: LessonBarterTerms): boolean {
  return payment.length === terms.tabletCount
    && new Set(payment.map(character => character.id)).size === terms.tabletCount
    && new Set(payment.map(character => character.themeGroupId)).size >= terms.themeCount
    && (!terms.requiredCharacterIds || terms.requiredCharacterIds.every(id => payment.some(character => character.id === id)))
}
