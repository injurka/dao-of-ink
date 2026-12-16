import type { CharacterData } from '@dao-of-ink/data'
import type { SrsProgressMap } from '../../writing/services/srs-service'
import { allCharacters } from '@dao-of-ink/data/characters'
import { isSrsDue, isSrsMastered } from '../../writing/services/srs-service'

export interface HskLevelProgress {
  level: number
  total: number
  unlocked: number
  mastered: number
  due: number
  progress: number
  nextBatch: CharacterData[]
}

export interface HskRoadmapOverview {
  levels: HskLevelProgress[]
  activeLevel: number | null
  totalCharacters: number
  unlockedCharacters: number
  masteredCharacters: number
}

export interface BuildHskRoadmapInput {
  catalog?: readonly CharacterData[]
  unlockedIds: readonly string[]
  srsProgress: Readonly<SrsProgressMap>
  currentDay: number
  nowMs?: number
  writableIds?: readonly string[]
  batchSize?: number
}

export function buildHskRoadmap(input: BuildHskRoadmapInput): HskRoadmapOverview {
  const catalog = input.catalog ?? allCharacters
  const unlockedSet = new Set(input.unlockedIds)
  const writableSet = input.writableIds ? new Set(input.writableIds) : null
  const safeDay = Math.max(1, Math.floor(input.currentDay))
  const batchSize = Math.max(1, Math.floor(input.batchSize ?? 5))

  const byLevel = new Map<number, CharacterData[]>()

  for (let level = 1; level <= 9; level++)
    byLevel.set(level, [])

  for (const character of catalog) {
    if (character.hskLevel && character.hskLevel >= 1 && character.hskLevel <= 9)
      byLevel.get(character.hskLevel)!.push(character)
  }

  const levels: HskLevelProgress[] = []

  for (let level = 1; level <= 9; level++) {
    const items = byLevel.get(level)!
    let unlocked = 0
    let mastered = 0
    let due = 0
    const locked: CharacterData[] = []

    for (const character of items) {
      const card = input.srsProgress[character.id]

      if (unlockedSet.has(character.id)) {
        unlocked += 1

        if (isSrsMastered(card))
          mastered += 1

        if ((!writableSet || writableSet.has(character.id)) && isSrsDue(card, safeDay, input.nowMs))
          due += 1
      }
      else {
        locked.push(character)
      }
    }

    const readyScore = (character: CharacterData): number => {
      if (character.components.length === 0 || character.tier === 0)
        return 0

      return character.components.every(id => unlockedSet.has(id)) ? 1 : 2
    }

    const nextBatch = locked
      .sort((a, b) =>
        readyScore(a) - readyScore(b)
        || a.tier - b.tier
        || a.strokeCount - b.strokeCount
        || a.id.localeCompare(b.id))
      .slice(0, batchSize)

    levels.push({
      level,
      total: items.length,
      unlocked,
      mastered,
      due,
      progress: items.length > 0 ? unlocked / items.length : 0,
      nextBatch,
    })
  }

  const activeLevel = levels.find(item => item.unlocked < item.total)?.level ?? null
  const totalCharacters = levels.reduce((sum, item) => sum + item.total, 0)
  const unlockedCharacters = levels.reduce((sum, item) => sum + item.unlocked, 0)
  const masteredCharacters = levels.reduce((sum, item) => sum + item.mastered, 0)

  return {
    levels,
    activeLevel,
    totalCharacters,
    unlockedCharacters,
    masteredCharacters,
  }
}
