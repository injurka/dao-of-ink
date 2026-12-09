import { describe, expect, it } from 'bun:test'
import { computeDayCycleSummary } from './day-phase-service'

describe('Day Phase Service', () => {
  it('guides the player through scripted day 1 steps before normal day phases', () => {
    const scroll = computeDayCycleSummary({
      morningDueCount: 2,
      shopRemainingVisitors: 1,
      shopServedCount: 0,
      eveningScrollsCount: 0,
      tutorialStep: 'scroll',
    })
    expect(scroll.phase).toBe('tutorial')
    expect(scroll.recommendedScreen).toBe('scroll')
    expect(scroll.morningDueCount).toBe(0)
    expect(scroll.shopWaitingCount).toBe(0)

    const write = computeDayCycleSummary({
      morningDueCount: 3,
      shopRemainingVisitors: 1,
      shopServedCount: 0,
      eveningScrollsCount: 0,
      tutorialStep: 'write',
    })
    expect(write.phase).toBe('tutorial')
    expect(write.recommendedScreen).toBe('writing')

    const sell = computeDayCycleSummary({
      morningDueCount: 3,
      shopRemainingVisitors: 1,
      shopServedCount: 0,
      eveningScrollsCount: 0,
      tutorialStep: 'sell',
    })
    expect(sell.phase).toBe('tutorial')
    expect(sell.recommendedScreen).toBe('shop')
    expect(sell.shopWaitingCount).toBe(1)
  })

  it('recommends morning calligraphy when SRS cards are due and no visitors served yet', () => {
    const summary = computeDayCycleSummary({
      morningDueCount: 4,
      shopRemainingVisitors: 5,
      shopServedCount: 0,
      eveningScrollsCount: 1,
    })

    expect(summary.phase).toBe('morning')
    expect(summary.recommendedScreen).toBe('writing')
    expect(summary.morningDueCount).toBe(4)
  })

  it('transitions to day shop once shop service begins or morning practice is done', () => {
    const afterMorning = computeDayCycleSummary({
      morningDueCount: 0,
      shopRemainingVisitors: 5,
      shopServedCount: 0,
      eveningScrollsCount: 1,
    })
    expect(afterMorning.phase).toBe('day')
    expect(afterMorning.recommendedScreen).toBe('shop')

    const midDay = computeDayCycleSummary({
      morningDueCount: 2,
      shopRemainingVisitors: 3,
      shopServedCount: 2,
      eveningScrollsCount: 1,
    })
    expect(midDay.phase).toBe('day')
    expect(midDay.recommendedScreen).toBe('shop')
  })

  it('transitions to evening scroll comprehension once all visitors are served and uncompleted scrolls remain', () => {
    const evening = computeDayCycleSummary({
      morningDueCount: 0,
      shopRemainingVisitors: 0,
      shopServedCount: 5,
      eveningScrollsCount: 2,
    })
    expect(evening.phase).toBe('evening')
    expect(evening.recommendedScreen).toBe('scroll')

    const complete = computeDayCycleSummary({
      morningDueCount: 0,
      shopRemainingVisitors: 0,
      shopServedCount: 5,
      eveningScrollsCount: 0,
    })
    expect(complete.phase).toBe('complete')
    expect(complete.recommendedScreen).toBe('shop')
  })
})
