import type { MysteryScrollData } from '../types'
import { allCharacters } from '../characters'
import { buildChapterScrolls } from './chapter-scrolls'
import mysteryScrollsData from './mystery-scrolls.json'

export const mysteryScrolls: MysteryScrollData[] = [
  ...mysteryScrollsData,
  ...buildChapterScrolls(allCharacters),
]
