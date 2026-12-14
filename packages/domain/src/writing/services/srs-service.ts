export interface RecallMemory {
  readonly stability: number
  readonly difficulty: number
}

export type RecallScheduler = (memory: RecallMemory | null, elapsedDays: number, recalled: boolean) => {
  memory: RecallMemory
  intervalDays: number
}

export const MS_PER_REAL_DAY = 86_400_000

export interface SrsCardProgress {
  characterId: string
  intervalDays: number
  memory?: RecallMemory
  repetitions: number
  dueDay: number
  lastReviewedDay: number | null
  /** Реальное время следующего повторения (epoch ms), чтобы FSRS не искажался темпом игровых смен. */
  dueAtMs?: number
  /** Реальное время последнего повторения (epoch ms). */
  lastReviewedAtMs?: number
  lapses: number
}

export type SrsProgressMap = Record<string, SrsCardProgress>

export type WritingPracticeMode = 'srs' | 'free' | 'practice'

export type SrsReviewQuality = 'again' | 'assisted' | 'recalled'

export type WritingAttemptOutcomeKind
  = | 'memory'
    | 'epiphany'
    | 'free'
    | 'practice'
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
  shiftBonusTabletReward: number
  shiftBonusReputationReward: number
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
  shiftBonusTabletReward: 2,
  shiftBonusReputationReward: 1,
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
  /** Дополнительная практика в пределах длинной игровой смены (не раздувает интервал FSRS). */
  isShiftBonus?: boolean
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

// Первые два самостоятельных повтора задают темп учебных смен.
const WRITING_LEARNING_INTERVALS = [1, 3]

/** Порог «Закреплён»: знак дважды воспроизведён по памяти. */
export const SRS_MASTERED_REPETITIONS = 2

/** Порог «Освоен». */
export const SRS_PROFICIENT_REPETITIONS = 4

/** Закреплён ли знак в памяти (тот же порог, что и метка «Закреплён» в getSrsMasteryLabel). */
export function isSrsMastered(card: SrsCardProgress | undefined): boolean {
  return Boolean(card && card.repetitions >= SRS_MASTERED_REPETITIONS)
}

/**
 * Ждёт ли знак повторения.
 * Если передано реальное время nowMs и у карточки зафиксировано dueAtMs, срок
 * проверяется по реальному времени, иначе — по игровому дню.
 */
export function isSrsDue(card: SrsCardProgress | undefined, currentDay: number, nowMs?: number): boolean {
  if (!card)
    return true

  if (nowMs !== undefined && card.dueAtMs !== undefined)
    return card.dueAtMs <= nowMs

  const safeDay = Math.max(0, Math.floor(currentDay))

  return card.dueDay <= safeDay
}

export function createInitialSrsCard(characterId: string, currentDay = 1): SrsCardProgress {
  const safeDay = Math.max(0, Math.floor(currentDay))

  return {
    characterId,
    intervalDays: 0,
    repetitions: 0,
    dueDay: safeDay,
    lastReviewedDay: null,
    lapses: 0,
  }
}

export function reviewSrsCard(
  existing: SrsCardProgress | undefined,
  characterId: string,
  quality: SrsReviewQuality,
  currentDay: number,
  scheduleRecall: RecallScheduler,
  nowMs?: number,
): SrsCardProgress {
  const safeDay = Math.max(0, Math.floor(currentDay))
  const prev = existing ?? createInitialSrsCard(characterId, safeDay)

  if (quality === 'assisted') {
    return {
      ...prev,
      intervalDays: 1,
      dueDay: safeDay + 1,
      ...(nowMs !== undefined ? { dueAtMs: nowMs + MS_PER_REAL_DAY } : {}),
    }
  }

  const recalled = quality === 'recalled'
  const isNotYetDue = existing
    ? (nowMs !== undefined && prev.dueAtMs !== undefined
        ? prev.dueAtMs > nowMs
        : prev.dueDay > safeDay)
    : false

  if (recalled && isNotYetDue)
    return prev

  const elapsedDays = nowMs !== undefined && prev.lastReviewedAtMs !== undefined
    ? Math.max(0, (nowMs - prev.lastReviewedAtMs) / MS_PER_REAL_DAY)
    : (prev.memory && prev.lastReviewedDay !== null ? Math.max(0, safeDay - prev.lastReviewedDay) : 0)
  const scheduled = scheduleRecall(prev.memory ?? null, elapsedDays, recalled)
  const repetitions = recalled ? prev.repetitions + 1 : 0
  const intervalDays = recalled ? (WRITING_LEARNING_INTERVALS[repetitions - 1] ?? scheduled.intervalDays) : 0

  return {
    characterId,
    intervalDays,
    memory: scheduled.memory,
    repetitions,
    dueDay: safeDay + intervalDays,
    lastReviewedDay: safeDay,
    ...(nowMs !== undefined
      ? {
          dueAtMs: nowMs + intervalDays * MS_PER_REAL_DAY,
          lastReviewedAtMs: nowMs,
        }
      : {}),
    lapses: prev.lapses + Number(!recalled),
  }
}

export function getDueSrsCharacterIds(
  unlockedCharacters: readonly string[],
  writableCharacterIds: readonly string[],
  progressMap: Readonly<SrsProgressMap>,
  currentDay: number,
  nowMs?: number,
): string[] {
  const safeDay = Math.max(0, Math.floor(currentDay))
  const writableSet = new Set(writableCharacterIds)
  const uniqueUnlocked = [...new Set(unlockedCharacters)].filter(id => writableSet.has(id))

  const due = uniqueUnlocked.filter(id => isSrsDue(progressMap[id], safeDay, nowMs))

  return due.sort((a, b) => {
    const cardA = progressMap[a]
    const cardB = progressMap[b]

    if (nowMs !== undefined) {
      const dueAtA = cardA?.dueAtMs ?? (cardA ? cardA.dueDay * MS_PER_REAL_DAY : nowMs)
      const dueAtB = cardB?.dueAtMs ?? (cardB ? cardB.dueDay * MS_PER_REAL_DAY : nowMs)

      if (dueAtA !== dueAtB)
        return dueAtA - dueAtB
    }
    else {
      const dueA = cardA?.dueDay ?? safeDay
      const dueB = cardB?.dueDay ?? safeDay

      if (dueA !== dueB)
        return dueA - dueB
    }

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

/**
 * Подбирает знаки для дополнительной игровой смены, когда реальные сроки FSRS ещё не наступили:
 * позволяет тренироваться и получать таблички без искусственного раздувания интервалов памяти.
 */
export function getShiftBonusSrsCharacterIds(
  unlockedCharacters: readonly string[],
  writableCharacterIds: readonly string[],
  progressMap: Readonly<SrsProgressMap>,
  completedBonusIds: readonly string[] = [],
  limit = 3,
): string[] {
  const safeLimit = Math.max(0, Math.floor(limit))

  if (safeLimit === 0)
    return []

  const writableSet = new Set(writableCharacterIds)
  const completedSet = new Set(completedBonusIds)

  return [...new Set(unlockedCharacters)]
    .filter(id => writableSet.has(id) && !completedSet.has(id))
    .sort((a, b) => {
      const cardA = progressMap[a]
      const cardB = progressMap[b]
      const repA = cardA?.repetitions ?? 0
      const repB = cardB?.repetitions ?? 0

      if (repA !== repB)
        return repA - repB

      const dueAtA = cardA?.dueAtMs ?? (cardA ? cardA.dueDay * MS_PER_REAL_DAY : 0)
      const dueAtB = cardB?.dueAtMs ?? (cardB ? cardB.dueDay * MS_PER_REAL_DAY : 0)

      if (dueAtA !== dueAtB)
        return dueAtA - dueAtB

      const revA = cardA?.lastReviewedAtMs ?? ((cardA?.lastReviewedDay ?? 0) * MS_PER_REAL_DAY)
      const revB = cardB?.lastReviewedAtMs ?? ((cardB?.lastReviewedDay ?? 0) * MS_PER_REAL_DAY)

      if (revA !== revB)
        return revA - revB

      return a.localeCompare(b)
    })
    .slice(0, safeLimit)
}

export function getWritingInkCost(
  mode: WritingPracticeMode,
  usedEpiphany: boolean,
  waiveInk = false,
  chapter?: number,
): number {
  if (waiveInk || mode === 'practice')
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
        srsQuality: input.targetCharacterId && !input.usedEpiphany ? 'again' : null,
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
        srsQuality: input.usedEpiphany ? null : 'again',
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
        srsQuality: 'assisted',
      }
    }

    if (input.isShiftBonus) {
      return {
        kind: 'memory',
        accepted: true,
        rewardedCharacterId: input.targetCharacterId,
        inkCost: requiredInk,
        tabletsEarned: WRITING_ECONOMY.shiftBonusTabletReward,
        reputationEarned: WRITING_ECONOMY.shiftBonusReputationReward,
        srsQuality: null,
      }
    }

    return {
      kind: 'memory',
      accepted: true,
      rewardedCharacterId: input.targetCharacterId,
      inkCost: requiredInk,
      tabletsEarned: WRITING_ECONOMY.memoryTabletReward,
      reputationEarned: WRITING_ECONOMY.memoryReputationReward,
      srsQuality: 'recalled',
    }
  }

  // Режим «Свободная практика» и бесплатная «Тренировка»
  const isPractice = input.mode === 'practice'
  const effectiveMissCost = isPractice ? 0 : missInkCost

  if (!input.recognizedCharacterId) {
    return {
      kind: 'miss',
      accepted: false,
      rewardedCharacterId: null,
      inkCost: effectiveMissCost,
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
      inkCost: effectiveMissCost,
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
      inkCost: effectiveMissCost,
      tabletsEarned: 0,
      reputationEarned: 0,
      srsQuality: null,
    }
  }

  if (isPractice) {
    return {
      kind: 'practice',
      accepted: true,
      rewardedCharacterId: input.recognizedCharacterId,
      inkCost: 0,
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
