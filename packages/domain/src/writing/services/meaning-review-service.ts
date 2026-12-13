export type MeaningReviewDays = Record<string, number>

export const MEANING_REVIEW_RULES = {
  dailyCardLimit: 5,
  inkPerCorrectAnswer: 3,
} as const

export function countMeaningReviewsToday(reviewDays: Readonly<MeaningReviewDays>, day: number): number {
  return Object.values(reviewDays).filter(reviewDay => reviewDay === day).length
}

/** Новые знаки идут первыми, затем те, что дольше всего не попадались в карточках. */
export function getDailyMeaningReviewIds(learnedIds: readonly string[], reviewDays: Readonly<MeaningReviewDays>, day: number): string[] {
  const remaining = MEANING_REVIEW_RULES.dailyCardLimit - countMeaningReviewsToday(reviewDays, day)

  if (remaining <= 0)
    return []

  return [...new Set(learnedIds)]
    .filter(id => reviewDays[id] !== day)
    .sort((a, b) => (reviewDays[a] ?? 0) - (reviewDays[b] ?? 0))
    .slice(0, remaining)
}

export function getMeaningReviewInk(correct: boolean, ink: number, capacity: number): number {
  return correct ? Math.max(0, Math.min(MEANING_REVIEW_RULES.inkPerCorrectAnswer, capacity - ink)) : 0
}
