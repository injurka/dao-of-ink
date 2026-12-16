import type { CharacterStrokesData } from '../types'
import strokeCharacters from './stroke-characters.json'
import legacyStrokeDataJson from './stroke-data.json'
import upstreamStrokeData from './stroke-medians.json'

const upstreamMediansByGlyph: Readonly<Record<string, number[][][] | undefined>> = upstreamStrokeData.medians

/**
 * Собирает эталоны штрихов из компактного [id, glyph] списка каталога,
 * чтобы воркеру каллиграфии не приходилось подтягивать весь JSON знаков.
 */
export function buildStrokeData(): CharacterStrokesData[] {
  const legacyMediansById = new Map((legacyStrokeDataJson as CharacterStrokesData[]).map(entry => [entry.id, entry.medians]))

  return (strokeCharacters as [string, string][]).flatMap(([id, char]) => {
    const medians = legacyMediansById.get(id) ?? upstreamMediansByGlyph[char]

    return medians ? [{ id, char, medians: medians as CharacterStrokesData['medians'] }] : []
  })
}
