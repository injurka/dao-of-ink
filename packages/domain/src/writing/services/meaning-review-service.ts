import type { RecallMemory, RecallScheduler } from './srs-service'
import { MS_PER_REAL_DAY } from './srs-service'

export type MeaningReviewDays = Record<string, number>

interface MeaningReviewCard {
  memory: RecallMemory
  dueDay: number
  lastReviewedDay: number
  dueAtMs?: number
  lastReviewedAtMs?: number
}

export type MeaningReviewProgress = Record<string, MeaningReviewCard>

export const MEANING_REVIEW_RULES = {
  dailyCardLimit: 5,
  inkPerCorrectAnswer: 3,
} as const

export function countMeaningReviewsToday(reviewDays: Readonly<MeaningReviewDays>, day: number): number {
  return Object.values(reviewDays).filter(reviewDay => reviewDay === day).length
}

/** Сначала наступившие по реальному времени/дню сроки, затем дополнительные карточки для заработка туши. */
export function getDailyMeaningReviewIds(
  learnedIds: readonly string[],
  reviewDays: Readonly<MeaningReviewDays>,
  progress: Readonly<MeaningReviewProgress>,
  day: number,
  nowMs?: number,
): string[] {
  const remaining = MEANING_REVIEW_RULES.dailyCardLimit - countMeaningReviewsToday(reviewDays, day)

  if (remaining <= 0)
    return []

  return [...new Set(learnedIds)]
    .filter(id => reviewDays[id] !== day)
    .sort((a, b) => {
      if (nowMs !== undefined) {
        const cardA = progress[a]
        const cardB = progress[b]
        const dueAtA = cardA?.dueAtMs ?? (cardA ? cardA.dueDay * MS_PER_REAL_DAY : nowMs)
        const dueAtB = cardB?.dueAtMs ?? (cardB ? cardB.dueDay * MS_PER_REAL_DAY : nowMs)
        const cappedA = Math.min(dueAtA, nowMs + MS_PER_REAL_DAY)
        const cappedB = Math.min(dueAtB, nowMs + MS_PER_REAL_DAY)

        if (cappedA !== cappedB)
          return cappedA - cappedB

        return (reviewDays[a] ?? 0) - (reviewDays[b] ?? 0)
      }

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
  nowMs?: number,
): MeaningReviewCard {
  const isNotYetDue = nowMs !== undefined && existing?.dueAtMs !== undefined
    ? existing.dueAtMs > nowMs
    : Boolean(existing && existing.dueDay > day)

  // Досрочный правильный ответ приносит тушь, сохраняя запланированную проверку памяти.
  if (correct && existing && isNotYetDue)
    return existing

  const elapsedDays = nowMs !== undefined && existing?.lastReviewedAtMs !== undefined
    ? Math.max(0, (nowMs - existing.lastReviewedAtMs) / MS_PER_REAL_DAY)
    : (existing ? Math.max(0, day - existing.lastReviewedDay) : 0)
  const scheduled = scheduleRecall(existing?.memory ?? null, elapsedDays, correct)
  const intervalDays = correct ? scheduled.intervalDays : 1

  return {
    memory: scheduled.memory,
    dueDay: day + intervalDays,
    lastReviewedDay: day,
    ...(nowMs !== undefined
      ? {
          dueAtMs: nowMs + intervalDays * MS_PER_REAL_DAY,
          lastReviewedAtMs: nowMs,
        }
      : {}),
  }
}

export function getMeaningReviewInk(correct: boolean, ink: number, capacity: number): number {
  return correct ? Math.max(0, Math.min(MEANING_REVIEW_RULES.inkPerCorrectAnswer, capacity - ink)) : 0
}

function isMeaningCardDue(card: MeaningReviewCard | undefined, day: number, nowMs?: number): boolean {
  if (!card)
    return true

  if (nowMs !== undefined && card.dueAtMs !== undefined)
    return card.dueAtMs <= nowMs

  return card.dueDay <= day
}

function compareDueOrder(
  a: string,
  b: string,
  progress: Readonly<MeaningReviewProgress>,
  reviewDays: Readonly<MeaningReviewDays>,
  day: number,
  nowMs?: number,
): number {
  const cardA = progress[a]
  const cardB = progress[b]

  if (nowMs !== undefined) {
    const dueAtA = cardA?.dueAtMs ?? (cardA ? cardA.dueDay * MS_PER_REAL_DAY : nowMs)
    const dueAtB = cardB?.dueAtMs ?? (cardB ? cardB.dueDay * MS_PER_REAL_DAY : nowMs)

    if (dueAtA !== dueAtB)
      return dueAtA - dueAtB
  }
  else {
    const dueA = cardA?.dueDay ?? day
    const dueB = cardB?.dueDay ?? day

    if (dueA !== dueB)
      return dueA - dueB
  }

  return (reviewDays[a] ?? 0) - (reviewDays[b] ?? 0) || a.localeCompare(b)
}

/** Все карточки знаков с наступившим сроком FSRS (без дневного потолка в 5 штук). */
export function getOverdueMeaningReviewIds(
  learnedIds: readonly string[],
  reviewDays: Readonly<MeaningReviewDays>,
  progress: Readonly<MeaningReviewProgress>,
  day: number,
  nowMs?: number,
): string[] {
  return [...new Set(learnedIds)]
    .filter(id => reviewDays[id] !== day && isMeaningCardDue(progress[id], day, nowMs))
    .sort((a, b) => compareDueOrder(
      a,
      b,
      progress,
      reviewDays,
      day,
      nowMs,
    ))
}

/** Все карточки двусложных слов с наступившим сроком FSRS или ещё не пройденные сегодня. */
export function getDueWordReviewIds(
  unlockedWordIds: readonly string[],
  wordReviewDays: Readonly<MeaningReviewDays>,
  wordReviewProgress: Readonly<MeaningReviewProgress>,
  day: number,
  nowMs?: number,
): string[] {
  return [...new Set(unlockedWordIds)]
    .filter(id => wordReviewDays[id] !== day && isMeaningCardDue(wordReviewProgress[id], day, nowMs))
    .sort((a, b) => compareDueOrder(
      a,
      b,
      wordReviewProgress,
      wordReviewDays,
      day,
      nowMs,
    ))
}

/** Подбирает пачку для неограниченной свободной тренировки карточек. */
export function getFreePracticeReviewIds(
  candidateIds: readonly string[],
  progress: Readonly<MeaningReviewProgress>,
  limit = 10,
  seed = 0,
): string[] {
  const safeLimit = Math.max(0, Math.floor(limit))

  if (safeLimit === 0)
    return []

  const hashId = (id: string): number => {
    let h = seed >>> 0

    for (let i = 0; i < id.length; i++)
      h = Math.imul(h ^ id.charCodeAt(i), 2654435761) >>> 0

    return h
  }

  return [...new Set(candidateIds)]
    .sort((a, b) => {
      const cardA = progress[a]
      const cardB = progress[b]
      const stabA = cardA?.memory.stability ?? 0
      const stabB = cardB?.memory.stability ?? 0

      if (Math.abs(stabA - stabB) > 0.2)
        return stabA - stabB

      return hashId(a) - hashId(b)
    })
    .slice(0, safeLimit)
}
