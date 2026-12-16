import type { CharacterData } from '../types'
import curriculumCharacters from './hsk/hsk-2021-characters.json'
import { examCharacters, withHskLevel } from './hsk/hsk-exam-2025'
import hsk1PackData from './tiers/hsk1-pack.json'
import tier0Data from './tiers/tier0.json'
import tier1Data from './tiers/tier1.json'
import tier2Data from './tiers/tier2.json'
import tier3Data from './tiers/tier3.json'

export type { HskCurriculumLevel } from './hsk/hsk-exam-2025'
export { hskCurriculum, hskWriting } from './hsk/hsk-exam-2025'

export const hsk1Pack = (hsk1PackData as CharacterData[]).map(withHskLevel)
export const tier0 = [...(tier0Data as CharacterData[]).map(withHskLevel), ...hsk1Pack.filter(c => c.tier === 0)]
export const tier1 = [...(tier1Data as CharacterData[]).map(withHskLevel), ...hsk1Pack.filter(c => c.tier === 1)]
export const tier2 = (tier2Data as CharacterData[]).map(withHskLevel)
export const tier3 = (tier3Data as CharacterData[]).map(withHskLevel)

export const legacyCharacters: readonly CharacterData[] = [
  ...tier0,
  ...tier1,
  ...tier2,
  ...tier3,
]

export const allCharacters: CharacterData[] = [...legacyCharacters, ...curriculumCharacters.map(withHskLevel), ...examCharacters.map(withHskLevel)]
