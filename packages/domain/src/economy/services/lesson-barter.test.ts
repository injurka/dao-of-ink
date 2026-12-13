import { describe, expect, it } from 'bun:test'
import { getLessonBarterTerms, matchesLessonBarterTerms } from './lesson-barter'

const water = { id: 'R-shui', themeGroupId: 'nature' }
const sun = { id: 'R-ri', themeGroupId: 'nature' }
const moon = { id: 'R-yue', themeGroupId: 'nature' }
const person = { id: 'R-ren', themeGroupId: 'human' }

describe('calligrapher barter', () => {
  it('charges two, three or four tablets based on the target stroke count', () => {
    expect([5, 6, 9, 10].map(count => getLessonBarterTerms(count, [water, person]).tabletCount))
      .toEqual([2, 3, 3, 4])
  })

  it('requires distinct signs and asks for two themes when the player knows a second one', () => {
    const terms = getLessonBarterTerms(8, [water, sun, moon, person])

    expect(matchesLessonBarterTerms([water, water, person], terms)).toBe(false)
    expect(matchesLessonBarterTerms([water, sun], terms)).toBe(false)
    expect(matchesLessonBarterTerms([water, sun, moon], terms)).toBe(false)
    expect(matchesLessonBarterTerms([water, sun, person], terms)).toBe(true)
    expect(matchesLessonBarterTerms([water, sun, moon], getLessonBarterTerms(8, [water, sun, moon]))).toBe(true)
  })

  it('checks both exact tablets in the tutorial offer', () => {
    const terms = { tabletCount: 2, themeCount: 1, requiredCharacterIds: [water.id, sun.id] }

    expect(matchesLessonBarterTerms([sun, water], terms)).toBe(true)
    expect(matchesLessonBarterTerms([water, moon], terms)).toBe(false)
  })
})
