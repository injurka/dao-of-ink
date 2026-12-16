import type { FormulaData, LexemeData } from '../types'
import formulasData from './formulas.json'
import lexiconData from './lexicon.json'

export const formulas = formulasData as FormulaData[]
export const lexicon = lexiconData as unknown as LexemeData[]
