export interface SrsCardProgress {
  characterId: string
  intervalDays: number
  easeFactor: number
  repetitions: number
  dueDay: number
  lastReviewedDay: number | null
  lapses: number
}

export type SrsProgressMap = Record<string, SrsCardProgress>

export type WritingPracticeMode = 'srs' | 'free'

export type SrsReviewQuality = 1 | 3 | 5

export type WritingAttemptOutcomeKind
  = | 'memory'
    | 'epiphany'
    | 'free'
    | 'wrong-char'
    | 'unknown-char'
    | 'miss'
    | 'insufficient-ink'

export interface WritingEconomyConfig {
  srsInkCost: number
  epiphanyInkCost: number
  /** Свободная пропись вне первой главы. */
  freeInkCost: number
  /** Свободная пропись в первой главе: мягче, чтобы дни повторения не выжигали запас. */
  firstChapterFreeInkCost: number
  missInkCost: number
  morningInkFloor: number
  memoryTabletReward: number
  memoryReputationReward: number
  epiphanyTabletReward: number
  freeTabletReward: number
}

export const WRITING_ECONOMY: Readonly<WritingEconomyConfig> = {
  srsInkCost: 0,
  epiphanyInkCost: 10,
  freeInkCost: 14,
  firstChapterFreeInkCost: 10,
  missInkCost: 2,
  morningInkFloor: 15,
  memoryTabletReward: 3,
  memoryReputationReward: 2,
  epiphanyTabletReward: 1,
  freeTabletReward: 1,
}

export interface WritingAttemptInput {
  mode: WritingPracticeMode
  /** Глава игрока: в первой свободная пропись дешевле. */
  chapter?: number
  targetCharacterId: string | null
  recognizedCharacterId: string | null
  usedEpiphany: boolean
  currentInk: number
  knownCharacterIds?: readonly string[]
  waiveInk?: boolean
}

export interface WritingAttemptEvaluation {
  kind: WritingAttemptOutcomeKind
  accepted: boolean
  rewardedCharacterId: string | null
  inkCost: number
  tabletsEarned: number
  reputationEarned: number
  srsQuality: SrsReviewQuality | null
}

const MIN_EASE = 1.3
const MAX_EASE = 2.8
const INITIAL_EASE = 2.5

/** Порог «Закреплён»: знак дважды воспроизведён по памяти. */
export const SRS_MASTERED_REPETITIONS = 2

/** Порог «Освоен». */
export const SRS_PROFICIENT_REPETITIONS = 4

/** Закреплён ли знак в памяти (тот же порог, что и метка «Закреплён» в getSrsMasteryLabel). */
export function isSrsMastered(card: SrsCardProgress | undefined): boolean {
  return Boolean(card && card.repetitions >= SRS_MASTERED_REPETITIONS)
}

/**
 * Ждёт ли знак повторения в игровой день currentDay.
 * Знак без карточки считается новым и ждёт повторения.
 */
export function isSrsDue(card: SrsCardProgress | undefined, currentDay: number): boolean {
  const safeDay = Math.max(0, Math.floor(currentDay))

  return !card || card.dueDay <= safeDay
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function roundEase(value: number): number {
  return Math.round(clamp(value, MIN_EASE, MAX_EASE) * 100) / 100
}

export function createInitialSrsCard(characterId: string, currentDay = 1): SrsCardProgress {
  const safeDay = Math.max(0, Math.floor(currentDay))

  return {
    characterId,
    intervalDays: 0,
    easeFactor: INITIAL_EASE,
    repetitions: 0,
    dueDay: safeDay,
    lastReviewedDay: null,
    lapses: 0,
  }
}

/**
 * Упрощённый SM-2 по игровым дням:
 * - quality 5 (по памяти без подсказки): интервал 1 → 3 → round(interval * EF), рост EF
 * - quality 3 (с «Прозрением»): интервал сбрасывается до 1 дня, лёгкое снижение EF
 * - quality 1 (ошибка / неверный знак): карточка остаётся на сегодня, рост lapses
 */
export function reviewSrsCard(
  existing: SrsCardProgress | undefined,
  characterId: string,
  quality: SrsReviewQuality,
  currentDay: number,
): SrsCardProgress {
  const safeDay = Math.max(0, Math.floor(currentDay))
  const prev = existing ?? createInitialSrsCard(characterId, safeDay)

  if (quality === 1) {
    return {
      characterId,
      intervalDays: 0,
      easeFactor: roundEase(prev.easeFactor - 0.2),
      repetitions: 0,
      dueDay: safeDay,
      lastReviewedDay: safeDay,
      lapses: prev.lapses + 1,
    }
  }

  if (quality === 3) {
    return {
      characterId,
      intervalDays: 1,
      easeFactor: roundEase(prev.easeFactor - 0.14),
      repetitions: Math.max(1, prev.repetitions),
      dueDay: safeDay + 1,
      lastReviewedDay: safeDay,
      lapses: prev.lapses,
    }
  }

  const nextRepetitions = prev.repetitions + 1
  const nextEase = roundEase(prev.easeFactor + 0.1)
  let nextInterval = 1

  if (nextRepetitions === 2)
    nextInterval = 3
  else if (nextRepetitions > 2)
    nextInterval = Math.max(4, Math.round(Math.max(1, prev.intervalDays) * nextEase))

  return {
    characterId,
    intervalDays: nextInterval,
    easeFactor: nextEase,
    repetitions: nextRepetitions,
    dueDay: safeDay + nextInterval,
    lastReviewedDay: safeDay,
    lapses: prev.lapses,
  }
}

export function getDueSrsCharacterIds(
  unlockedCharacters: readonly string[],
  writableCharacterIds: readonly string[],
  progressMap: Readonly<SrsProgressMap>,
  currentDay: number,
): string[] {
  const safeDay = Math.max(0, Math.floor(currentDay))
  const writableSet = new Set(writableCharacterIds)
  const uniqueUnlocked = [...new Set(unlockedCharacters)].filter(id => writableSet.has(id))

  const due = uniqueUnlocked.filter(id => isSrsDue(progressMap[id], safeDay))

  return due.sort((a, b) => {
    const cardA = progressMap[a]
    const cardB = progressMap[b]
    const dueA = cardA?.dueDay ?? safeDay
    const dueB = cardB?.dueDay ?? safeDay

    if (dueA !== dueB)
      return dueA - dueB

    const reviewedA = cardA?.lastReviewedDay === null || !cardA ? 0 : 1
    const reviewedB = cardB?.lastReviewedDay === null || !cardB ? 0 : 1

    if (reviewedA !== reviewedB)
      return reviewedA - reviewedB

    const repA = cardA?.repetitions ?? 0
    const repB = cardB?.repetitions ?? 0

    if (repA !== repB)
      return repA - repB

    return a.localeCompare(b)
  })
}

export function getWritingInkCost(
  mode: WritingPracticeMode,
  usedEpiphany: boolean,
  waiveInk = false,
  chapter?: number,
): number {
  if (waiveInk)
    return 0

  if (mode === 'free')
    return chapter === 1 ? WRITING_ECONOMY.firstChapterFreeInkCost : WRITING_ECONOMY.freeInkCost

  if (usedEpiphany)
    return WRITING_ECONOMY.epiphanyInkCost

  return WRITING_ECONOMY.srsInkCost
}

/**
 * На рассвете нового дня доводит запас туши до базового минимума (защита от софтлока),
 * но не даёт лишнюю бесплатную тушь, если у игрока уже достаточно запаса.
 */
export function getMorningInkAfterDawn(currentInk: number): number {
  const safeInk = Number.isFinite(currentInk) ? Math.max(0, Math.round(currentInk)) : 0

  return Math.max(safeInk, WRITING_ECONOMY.morningInkFloor)
}

export function evaluateWritingAttempt(input: WritingAttemptInput): WritingAttemptEvaluation {
  const waiveInk = Boolean(input.waiveInk)
  const requiredInk = getWritingInkCost(
    input.mode,
    input.usedEpiphany,
    waiveInk,
    input.chapter,
  )
  const missInkCost = waiveInk ? 0 : Math.min(input.currentInk, WRITING_ECONOMY.missInkCost)

  if (input.currentInk < requiredInk) {
    return {
      kind: 'insufficient-ink',
      accepted: false,
      rewardedCharacterId: null,
      inkCost: requiredInk,
      tabletsEarned: 0,
      reputationEarned: 0,
      srsQuality: null,
    }
  }

  if (input.mode === 'srs') {
    if (!input.targetCharacterId || !input.recognizedCharacterId) {
      return {
        kind: 'miss',
        accepted: false,
        rewardedCharacterId: null,
        inkCost: 0,
        tabletsEarned: 0,
        reputationEarned: 0,
        srsQuality: input.targetCharacterId && !input.usedEpiphany ? 1 : null,
      }
    }

    if (input.recognizedCharacterId !== input.targetCharacterId) {
      return {
        kind: 'wrong-char',
        accepted: false,
        rewardedCharacterId: null,
        inkCost: 0,
        tabletsEarned: 0,
        reputationEarned: 0,
        srsQuality: input.usedEpiphany ? null : 1,
      }
    }

    if (input.usedEpiphany) {
      return {
        kind: 'epiphany',
        accepted: true,
        rewardedCharacterId: input.targetCharacterId,
        inkCost: requiredInk,
        tabletsEarned: WRITING_ECONOMY.epiphanyTabletReward,
        reputationEarned: 0,
        srsQuality: 3,
      }
    }

    return {
      kind: 'memory',
      accepted: true,
      rewardedCharacterId: input.targetCharacterId,
      inkCost: requiredInk,
      tabletsEarned: WRITING_ECONOMY.memoryTabletReward,
      reputationEarned: WRITING_ECONOMY.memoryReputationReward,
      srsQuality: 5,
    }
  }

  // Режим «Свободная практика»
  if (!input.recognizedCharacterId) {
    return {
      kind: 'miss',
      accepted: false,
      rewardedCharacterId: null,
      inkCost: missInkCost,
      tabletsEarned: 0,
      reputationEarned: 0,
      srsQuality: null,
    }
  }

  if (input.targetCharacterId && input.recognizedCharacterId !== input.targetCharacterId) {
    return {
      kind: 'wrong-char',
      accepted: false,
      rewardedCharacterId: null,
      inkCost: missInkCost,
      tabletsEarned: 0,
      reputationEarned: 0,
      srsQuality: null,
    }
  }

  if (input.knownCharacterIds && !input.knownCharacterIds.includes(input.recognizedCharacterId)) {
    return {
      kind: 'unknown-char',
      accepted: false,
      rewardedCharacterId: null,
      inkCost: missInkCost,
      tabletsEarned: 0,
      reputationEarned: 0,
      srsQuality: null,
    }
  }

  return {
    kind: 'free',
    accepted: true,
    rewardedCharacterId: input.recognizedCharacterId,
    inkCost: requiredInk,
    tabletsEarned: WRITING_ECONOMY.freeTabletReward,
    reputationEarned: 0,
    srsQuality: null,
  }
}

export function getSrsMasteryLabel(card: SrsCardProgress | undefined): string {
  if (!card || card.lastReviewedDay === null)
    return 'Новый'

  if (card.repetitions >= SRS_PROFICIENT_REPETITIONS)
    return 'Освоен'

  if (isSrsMastered(card))
    return 'Закреплён'

  return 'В пути'
}
