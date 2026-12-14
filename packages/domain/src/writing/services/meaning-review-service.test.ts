import type { RecallScheduler } from './srs-service'
import { describe, expect, it, mock } from 'bun:test'
import {
  getDailyMeaningReviewIds,
  getDueWordReviewIds,
  getFreePracticeReviewIds,
  getMeaningReviewInk,
  getOverdueMeaningReviewIds,
  reviewMeaningCard,
} from './meaning-review-service'
import { MS_PER_REAL_DAY } from './srs-service'

const scheduleRecall: RecallScheduler = () => ({ memory: { stability: 8, difficulty: 4 }, intervalDays: 8 })

describe('daily meaning review', () => {
  it('uses each sign once and stops at five answers even with more signs available', () => {
    const learned = ['water', 'sun', 'moon', 'tree', 'earth', 'person']
    const day = 2
    const reviewed: Record<string, number> = {}

    expect(getDailyMeaningReviewIds(
      ['water', ...learned],
      reviewed,
      {},
      day,
    )).toEqual(learned.slice(0, 5))

    for (const id of learned.slice(0, 5))
      reviewed[id] = day

    expect(getDailyMeaningReviewIds(
      learned,
      reviewed,
      {},
      day,
    )).toEqual([])
    expect(getDailyMeaningReviewIds(
      learned,
      reviewed,
      {},
      day + 1,
    )).toEqual(['person', 'water', 'sun', 'moon', 'tree'])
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

    expect(getDailyMeaningReviewIds(
      learned,
      reviewed,
      {},
      9,
    )).toEqual(['new', 'moon', 'sun'])
    expect(getDailyMeaningReviewIds(
      learned,
      { ...reviewed, new: 9 },
      {},
      9,
    )).toEqual(['moon', 'sun'])
  })

  it('fills unused slots with early cards after overdue, new and due cards', () => {
    const progress = {
      moon: reviewMeaningCard(
        undefined,
        true,
        5,
        scheduleRecall,
      ),
      sun: reviewMeaningCard(
        undefined,
        false,
        5,
        scheduleRecall,
      ),
      water: reviewMeaningCard(
        undefined,
        true,
        1,
        scheduleRecall,
      ),
    }

    expect(getDailyMeaningReviewIds(
      ['moon', 'new', 'sun', 'water'],
      { moon: 5, sun: 5, water: 1 },
      progress,
      9,
    )).toEqual(['sun', 'new', 'water', 'moon'])
  })

  it('keeps the scheduled date after early success and brings it forward after a miss', () => {
    const schedule = mock(scheduleRecall)
    const first = reviewMeaningCard(
      undefined,
      true,
      5,
      schedule,
    )

    expect(first.dueDay).toBe(13)
    expect(reviewMeaningCard(
      first,
      true,
      7,
      schedule,
    )).toBe(first)
    expect(schedule).toHaveBeenCalledTimes(1)

    const missed = reviewMeaningCard(
      first,
      false,
      8,
      schedule,
    )

    expect(missed.dueDay).toBe(9)
    expect(schedule).toHaveBeenLastCalledWith(first.memory, 3, false)
  })

  it('awards ink for a correct answer up to the free space in the flask', () => {
    expect(getMeaningReviewInk(true, 10, 60)).toBe(3)
    expect(getMeaningReviewInk(true, 59, 60)).toBe(1)
    expect(getMeaningReviewInk(true, 60, 60)).toBe(0)
    expect(getMeaningReviewInk(false, 10, 60)).toBe(0)
  })

  it('tracks real-time intervals when nowMs is provided', () => {
    const schedule = mock(scheduleRecall)
    const startMs = Date.UTC(
      2026,
      0,
      1,
      10,
      0,
      0,
    )
    const first = reviewMeaningCard(
      undefined,
      true,
      1,
      schedule,
      startMs,
    )

    expect(first.dueAtMs).toBe(startMs + 8 * MS_PER_REAL_DAY)
    expect(first.lastReviewedAtMs).toBe(startMs)

    // Через 2 игровых дня, но через 10 реальных минут: ранний ответ сохраняет старую дату.
    const sameHour = startMs + 10 * 60_000
    expect(reviewMeaningCard(
      first,
      true,
      10,
      schedule,
      sameHour,
    )).toBe(first)
    expect(schedule).toHaveBeenCalledTimes(1)

    // Ошибка сдвигает срок на 1 реальный день и передаёт реальный elapsedDays (2 дня).
    const twoDaysLater = startMs + 2 * MS_PER_REAL_DAY
    const missed = reviewMeaningCard(
      first,
      false,
      10,
      schedule,
      twoDaysLater,
    )
    expect(missed.dueAtMs).toBe(twoDaysLater + MS_PER_REAL_DAY)
    expect(schedule).toHaveBeenLastCalledWith(first.memory, 2, false)
  })

  it('queues unlimited overdue reviews, compound word reviews, and free practice batches', () => {
    const learned = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7']
    const overdue = getOverdueMeaningReviewIds(
      learned,
      {},
      {},
      5,
    )
    expect(overdue).toEqual(learned)

    const wordsDue = getDueWordReviewIds(
      ['L-hecha', 'L-kan-shu'],
      {},
      {},
      5,
    )
    expect(wordsDue).toEqual(['L-hecha', 'L-kan-shu'])

    const practice = getFreePracticeReviewIds(
      learned,
      {},
      4,
      42,
    )
    expect(practice).toHaveLength(4)
  })
})
