import type { RadicalGroupData } from '../types'
import radicalGroupData from './radical-group.json'

export {
  curatedDictionaryNotes,
  type DictionaryNote,
  dictionaryNotes,
  type DictionaryStructure,
  type DictionaryStructureKind,
} from './dictionary-notes'
export { constructionLessons, type GrammarLesson, partOfSpeechLessons, type StudyExample } from './grammar-lessons'

export const radicalGroups = radicalGroupData as RadicalGroupData[]
