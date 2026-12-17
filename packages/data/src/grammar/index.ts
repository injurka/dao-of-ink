import type { LexemeData, PartOfSpeechData } from '../types'
import lexiconData from './lexicon.json'
import partsOfSpeechData from './parts-of-speech.json'

export const partsOfSpeech = partsOfSpeechData as PartOfSpeechData[]
export const lexicon = lexiconData as unknown as LexemeData[]

export type { SpellFormulaKind, SpellFormulaSlot } from '../types'
export { constructions, type SpellFormulaDefinition, type SpellFormulaId } from './constructions'
export {
  fixedSlot,
  ICON,
  orderedSlots,
  QUERY,
  type SlotSpec,
} from './formula-slots'

export { type PracticeSentence, practiceSentences } from './practice-sentences'
