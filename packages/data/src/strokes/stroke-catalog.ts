import type { CharacterData, CharacterStrokesData } from '../types'
import legacyStrokeDataJson from './stroke-data.json'
import upstreamStrokeData from './stroke-medians.json'

const upstreamMediansByGlyph: Readonly<Record<string, number[][][] | undefined>> = upstreamStrokeData.medians

export function buildStrokeData(catalog: readonly CharacterData[]): CharacterStrokesData[] {
  const legacyMediansById = new Map((legacyStrokeDataJson as CharacterStrokesData[]).map(entry => [entry.id, entry.medians]))

  return catalog.flatMap(({ id, char }) => {
    const medians = legacyMediansById.get(id) ?? upstreamMediansByGlyph[char]

    return medians ? [{ id, char, medians: medians as CharacterStrokesData['medians'] }] : []
  })
}
