import type { RecallMemory, RecallScheduler } from './srs-service'

export type MeaningReviewDays = Record<string, number>

interface MeaningReviewCard {
  memory: RecallMemory
  dueDay: number
  lastReviewedDay: number
}

export type MeaningReviewProgress = Record<string, MeaningReviewCard>

export const MEANING_REVIEW_RULES = {
  dailyCardLimit: 5,
  inkPerCorrectAnswer: 3,
} as const

export function countMeaningReviewsToday(reviewDays: Readonly<MeaningReviewDays>, day: number): number {
  return Object.values(reviewDays).filter(reviewDay => reviewDay === day).length
}

/** Сначала наступившие сроки, затем дополнительные карточки для заработка туши. */
export function getDailyMeaningReviewIds(
  learnedIds: readonly string[],
  reviewDays: Readonly<MeaningReviewDays>,
  progress: Readonly<MeaningReviewProgress>,
  day: number,
): string[] {
  const remaining = MEANING_REVIEW_RULES.dailyCardLimit - countMeaningReviewsToday(reviewDays, day)

  if (remaining <= 0)
    return []

  return [...new Set(learnedIds)]
    .filter(id => reviewDays[id] !== day)
    .sort((a, b) => {
      const dueA = Math.min(progress[a]?.dueDay ?? day, day + 1)
      const dueB = Math.min(progress[b]?.dueDay ?? day, day + 1)

      return dueA - dueB || (reviewDays[a] ?? 0) - (reviewDays[b] ?? 0)
    })
    .slice(0, remaining)
}

export function reviewMeaningCard(
  existing: MeaningReviewCard | undefined,
  correct: boolean,
  day: number,
  scheduleRecall: RecallScheduler,
): MeaningReviewCard {
  // Досрочный правильный ответ приносит тушь, сохраняя запланированную проверку памяти.
  if (correct && existing && existing.dueDay > day)
    return existing

  const elapsedDays = existing ? Math.max(0, day - existing.lastReviewedDay) : 0
  const scheduled = scheduleRecall(existing?.memory ?? null, elapsedDays, correct)

  return {
    memory: scheduled.memory,
    dueDay: day + (correct ? scheduled.intervalDays : 1),
    lastReviewedDay: day,
  }
}

export function getMeaningReviewInk(correct: boolean, ink: number, capacity: number): number {
  return correct ? Math.max(0, Math.min(MEANING_REVIEW_RULES.inkPerCorrectAnswer, capacity - ink)) : 0
}
