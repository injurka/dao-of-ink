import { completedChapterProgression, currentProgressionStep, isChapterComplete } from '@dao-of-ink/domain'
import { describe, expect, it } from 'bun:test'
import { TUTORIAL_SKIP, tutorialSkipAmulets } from './tutorial-skip'

describe('tutorial skip facts', () => {
  it('closes chapter zero and parks the player on the first campaign shift', () => {
    const progression = completedChapterProgression(0)

    expect(isChapterComplete(0, progression)).toBe(true)
    expect(currentProgressionStep(progression)?.id).toBe('ch1-step01')
  })

  it('grants the signs, scroll, formula and amulet the tutorial would have left behind', () => {
    const [amulet] = tutorialSkipAmulets()

    expect(Object.keys(TUTORIAL_SKIP.quantities).sort()).toEqual(['C-ming', 'R-mai', 'R-ni', 'R-ri', 'R-shui', 'R-yue'])
    expect(TUTORIAL_SKIP.completedScrollIds.every(id => TUTORIAL_SKIP.ownedScrollIds.includes(id))).toBe(true)
    expect(amulet?.text).toBe('你买水')
    expect(amulet?.formulaId).toBe('F-svo')
    expect(amulet?.createdAtDay).toBe(TUTORIAL_SKIP.day)
  })

  it('keeps every chapter zero hint from firing again', () => {
    // Подсказки гида по шагам главы 0: если хоть одна не закрыта, гид вернётся.
    expect(TUTORIAL_SKIP.seenHints).toEqual(expect.arrayContaining([
      'ch0-welcome',
      'ch0-shelf',
      'ch0-customer',
      'ch0-resources',
      'ch0-sun-order',
      'ch0-moon-barter',
      'ch0-memory',
      'ch0-review',
      'amulet-unlocked',
    ]))
  })
})
