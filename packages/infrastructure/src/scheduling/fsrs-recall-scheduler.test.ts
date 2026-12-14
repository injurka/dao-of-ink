import { reviewMeaningCard, reviewSrsCard } from '@dao-of-ink/domain'
import { describe, expect, it } from 'bun:test'
import { scheduleFsrsRecall } from './fsrs-recall-scheduler'

describe('FSRS for game days', () => {
  it('gives a longer next writing interval after a successful overdue recall', () => {
    const first = reviewSrsCard(
      undefined,
      'R-shui',
      'recalled',
      1,
      scheduleFsrsRecall,
    )
    const second = reviewSrsCard(
      first,
      'R-shui',
      'recalled',
      2,
      scheduleFsrsRecall,
    )
    const onTime = reviewSrsCard(
      second,
      'R-shui',
      'recalled',
      second.dueDay,
      scheduleFsrsRecall,
    )
    const late = reviewSrsCard(
      second,
      'R-shui',
      'recalled',
      second.dueDay + 10,
      scheduleFsrsRecall,
    )

    expect(onTime.intervalDays).toBeGreaterThan(3)
    expect(late.intervalDays).toBeGreaterThan(onTime.intervalDays)
  })

  it('can update a saved card after an early wrong answer', () => {
    const first = reviewMeaningCard(
      undefined,
      true,
      2,
      scheduleFsrsRecall,
    )
    const saved = structuredClone(first)
    const missed = reviewMeaningCard(
      saved,
      false,
      3,
      scheduleFsrsRecall,
    )

    expect(first.dueDay).toBeGreaterThan(3)
    expect(missed.dueDay).toBe(4)
    expect(missed.memory.stability).toBeLessThan(first.memory.stability)
  })
})
