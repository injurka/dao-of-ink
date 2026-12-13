import { describe, expect, it } from 'bun:test'
import { computeDayCycleSummary } from './day-phase-service'

const base = {
  day: 3,
  dueReviewCount: 0,
  shopRemainingVisitors: 0,
  shopServedCount: 0,
  uncompletedScrollCount: 0,
} as const

describe('Day Phase Service', () => {
  it('labels the day only, without morning or evening', () => {
    const summary = computeDayCycleSummary({ ...base, day: 7 })

    expect(summary.label).toBe('День 7')
    expect(summary.phase).toBe('day')
    expect(summary.hint).not.toContain('Утро')
    expect(summary.hint).not.toContain('Вечер')
  })

  it('guides the player through scripted day 1 steps before normal work', () => {
    const scroll = computeDayCycleSummary({
      ...base,
      day: 1,
      dueReviewCount: 2,
      shopRemainingVisitors: 1,
      tutorialStep: 'scroll',
    })

    expect(scroll.phase).toBe('tutorial')
    expect(scroll.label).toBe('День 1')
    expect(scroll.recommendedScreen).toBe('scroll')
    expect(scroll.dueReviewCount).toBe(0)
    expect(scroll.shopWaitingCount).toBe(0)

    const write = computeDayCycleSummary({
      ...base,
      day: 1,
      dueReviewCount: 3,
      shopRemainingVisitors: 1,
      tutorialStep: 'write',
    })

    expect(write.recommendedScreen).toBe('writing')

    const sell = computeDayCycleSummary({
      ...base,
      day: 1,
      dueReviewCount: 3,
      shopRemainingVisitors: 1,
      tutorialStep: 'sell',
    })

    expect(sell.recommendedScreen).toBe('shop')
    expect(sell.shopWaitingCount).toBe(1)
  })

  it('points at the nearest unfinished task', () => {
    const review = computeDayCycleSummary({ ...base, dueReviewCount: 4, shopRemainingVisitors: 5 })

    expect(review.recommendedScreen).toBe('writing')
    expect(review.dueReviewCount).toBe(4)
    expect(review.allDone).toBeFalse()

    const shop = computeDayCycleSummary({ ...base, shopRemainingVisitors: 5, uncompletedScrollCount: 1 })

    expect(shop.recommendedScreen).toBe('shop')
    expect(shop.shopWaitingCount).toBe(5)

    const scroll = computeDayCycleSummary({ ...base, shopServedCount: 5, uncompletedScrollCount: 2 })

    expect(scroll.recommendedScreen).toBe('scroll')
    expect(scroll.uncompletedScrollCount).toBe(2)
  })

  it('marks the day as finished when nothing is left', () => {
    const done = computeDayCycleSummary({ ...base, shopServedCount: 5 })

    expect(done.allDone).toBeTrue()
    expect(done.recommendedScreen).toBe('shop')
    expect(done.label).toBe('День 3')

    const idle = computeDayCycleSummary(base)

    expect(idle.allDone).toBeTrue()
    expect(idle.hint).toContain('новый день')
  })
})
