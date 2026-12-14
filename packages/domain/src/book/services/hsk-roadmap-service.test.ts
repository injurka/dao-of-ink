import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { buildHskRoadmap } from './hsk-roadmap-service'

describe('HSK Roadmap Service', () => {
  it('groups HSK 1-9 levels, computes counts and proposes the next batch of locked signs', () => {
    const hsk1 = allCharacters.filter(c => c.hskLevel === 1)
    const unlockedIds = hsk1.slice(0, 10).map(c => c.id)

    const roadmap = buildHskRoadmap({
      unlockedIds,
      srsProgress: {
        [unlockedIds[0]!]: {
          characterId: unlockedIds[0]!,
          intervalDays: 3,
          repetitions: 2,
          dueDay: 10,
          lastReviewedDay: 1,
          lapses: 0,
        },
      },
      currentDay: 1,
      batchSize: 5,
    })

    expect(roadmap.levels).toHaveLength(9)
    expect(roadmap.activeLevel).toBe(1)

    const level1 = roadmap.levels[0]!
    expect(level1.level).toBe(1)
    expect(level1.total).toBe(hsk1.length)
    expect(level1.unlocked).toBe(10)
    expect(level1.mastered).toBe(1)
    expect(level1.nextBatch).toHaveLength(5)
    expect(level1.nextBatch.every(c => !unlockedIds.includes(c.id) && c.hskLevel === 1)).toBe(true)
  })

  it('advances activeLevel once an earlier HSK level is fully unlocked', () => {
    const hsk1Ids = allCharacters.filter(c => c.hskLevel === 1).map(c => c.id)
    const roadmap = buildHskRoadmap({
      unlockedIds: hsk1Ids,
      srsProgress: {},
      currentDay: 1,
    })

    expect(roadmap.levels[0]!.unlocked).toBe(hsk1Ids.length)
    expect(roadmap.levels[0]!.nextBatch).toEqual([])
    expect(roadmap.activeLevel).toBe(2)
  })
})
