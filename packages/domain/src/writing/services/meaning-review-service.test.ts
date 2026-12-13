import { describe, expect, it } from 'bun:test'
import { getDailyMeaningReviewIds, getMeaningReviewInk } from './meaning-review-service'

describe('daily meaning review', () => {
  it('uses each sign once and stops at five answers even with more signs available', () => {
    const learned = ['water', 'sun', 'moon', 'tree', 'earth', 'person']
    const day = 2
    const reviewed: Record<string, number> = {}

    expect(getDailyMeaningReviewIds(['water', ...learned], reviewed, day)).toEqual(learned.slice(0, 5))

    for (const id of learned.slice(0, 5))
      reviewed[id] = day

    expect(getDailyMeaningReviewIds(learned, reviewed, day)).toEqual([])
    expect(getDailyMeaningReviewIds(learned, reviewed, day + 1)).toEqual(['person', 'water', 'sun', 'moon', 'tree'])
  })

  it('prioritizes new and least recently reviewed signs and resumes with the remaining slots', () => {
    const learned = ['water', 'new', 'moon', 'sun', 'tree', 'earth']
    const reviewed = {
      water: 8,
      moon: 5,
      sun: 7,
      tree: 9,
      earth: 9,
    }

    expect(getDailyMeaningReviewIds(learned, reviewed, 9)).toEqual(['new', 'moon', 'sun'])
    expect(getDailyMeaningReviewIds(learned, { ...reviewed, new: 9 }, 9)).toEqual(['moon', 'sun'])
  })

  it('awards ink for a correct answer up to the free space in the flask', () => {
    expect(getMeaningReviewInk(true, 10, 60)).toBe(3)
    expect(getMeaningReviewInk(true, 59, 60)).toBe(1)
    expect(getMeaningReviewInk(true, 60, 60)).toBe(0)
    expect(getMeaningReviewInk(false, 10, 60)).toBe(0)
  })
})
