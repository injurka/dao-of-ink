import type { CharacterData } from '../types'
import characterData from './json/hsk-exam-2025-characters.json'
import lists from './json/hsk-exam-2025-lists.json'

export type HskCurriculumLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

interface ExamVolume {
  readonly level: HskCurriculumLevel
  readonly characters: readonly string[]
}

interface ExamWritingGroup {
  readonly level: string
  readonly characters: readonly string[]
}

export const hskWriting: readonly ExamWritingGroup[] = lists.writing.map(({ level, characters }) => ({
  level,
  characters: Array.from(characters),
}))

const advancedWriting = new Set(hskWriting.find(group => group.level === '7–9')?.characters)

const [beginner1, beginner2, beginner3, intermediate1, intermediate2, intermediate3, advanced]
  = lists.reading.map(characters => Array.from(characters))

const advancedInGameOrder = [
  ...advanced!.filter(glyph => advancedWriting.has(glyph)),
  ...advanced!.filter(glyph => !advancedWriting.has(glyph)),
]

export const hskCurriculum: readonly ExamVolume[] = [
  { level: 1, characters: beginner1! },
  { level: 2, characters: beginner2! },
  { level: 3, characters: beginner3! },
  { level: 4, characters: intermediate1! },
  { level: 5, characters: intermediate2! },
  { level: 6, characters: intermediate3! },
  { level: 7, characters: advancedInGameOrder.slice(0, 383) },
  { level: 8, characters: advancedInGameOrder.slice(383, 766) },
  { level: 9, characters: advancedInGameOrder.slice(766) },
]

const examLevelsByGlyph = new Map(hskCurriculum.flatMap(volume =>
  volume.characters.map(character => [character, volume.level] as const)))

export function withHskLevel(character: CharacterData): CharacterData {
  return { ...character, hskLevel: examLevelsByGlyph.get(character.char) ?? (character.hskLevel === 0 ? 0 : null) }
}

export const examCharacters: readonly CharacterData[] = characterData
