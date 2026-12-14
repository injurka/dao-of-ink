import type { RecallScheduler } from './srs-service'
import { describe, expect, it, mock } from 'bun:test'
import {
  createInitialSrsCard,
  evaluateWritingAttempt,
  getDueSrsCharacterIds,
  getMorningInkAfterDawn,
  getShiftBonusSrsCharacterIds,
  getSrsMasteryLabel,
  getWritingInkCost,
  isSrsDue,
  isSrsMastered,
  MS_PER_REAL_DAY,
  reviewSrsCard,
  WRITING_ECONOMY,
} from './srs-service'

const scheduleRecall: RecallScheduler = () => ({ memory: { stability: 8, difficulty: 4 }, intervalDays: 8 })

describe('Writing SRS & Ink Economy Service', () => {
  it('keeps introductory intervals and uses the next model interval after a third recall', () => {
    const schedule = mock(scheduleRecall)
    const first = reviewSrsCard(
      undefined,
      'R-mu',
      'recalled',
      1,
      schedule,
    )
    expect(first.repetitions).toBe(1)
    expect(first.intervalDays).toBe(1)
    expect(first.dueDay).toBe(2)
    expect(schedule).toHaveBeenLastCalledWith(null, 0, true)

    const second = reviewSrsCard(
      first,
      'R-mu',
      'recalled',
      2,
      schedule,
    )
    expect(second.repetitions).toBe(2)
    expect(second.intervalDays).toBe(3)
    expect(second.dueDay).toBe(5)

    const third = reviewSrsCard(
      second,
      'R-mu',
      'recalled',
      9,
      schedule,
    )
    expect(third.repetitions).toBe(3)
    expect(third.intervalDays).toBe(8)
    expect(third.dueDay).toBe(17)
    expect(schedule).toHaveBeenLastCalledWith(second.memory, 7, true)
  })

  it('keeps a failed recall due today and defers guided writing without grading it again', () => {
    const schedule = mock(scheduleRecall)
    const miss = reviewSrsCard(
      undefined,
      'R-mu',
      'again',
      13,
      schedule,
    )
    expect(miss.repetitions).toBe(0)
    expect(miss.dueDay).toBe(13)
    expect(miss.lapses).toBe(1)
    expect(schedule).toHaveBeenLastCalledWith(null, 0, false)

    const epiphany = reviewSrsCard(
      miss,
      'R-mu',
      'assisted',
      13,
      schedule,
    )
    expect(epiphany.intervalDays).toBe(1)
    expect(epiphany.dueDay).toBe(14)
    expect(epiphany.repetitions).toBe(0)
    expect(epiphany.memory).toBe(miss.memory)
    expect(schedule).toHaveBeenCalledTimes(1)
  })

  it('returns due unlocked writable characters ordered by overdue, then new, then repetitions', () => {
    const unlocked = ['R-mu', 'R-huo', 'R-shui', 'R-tu', 'C-lin']
    const writable = ['R-mu', 'R-huo', 'R-shui', 'R-tu']
    const progress = {
      'R-mu': { ...createInitialSrsCard('R-mu', 1), dueDay: 5, lastReviewedDay: 2, repetitions: 2 },
      'R-huo': { ...createInitialSrsCard('R-huo', 1), dueDay: 2, lastReviewedDay: 1, repetitions: 1 },
      'R-shui': { ...createInitialSrsCard('R-shui', 1), dueDay: 3, lastReviewedDay: 2, repetitions: 1 },
    }

    const dueDay3 = getDueSrsCharacterIds(
      unlocked,
      writable,
      progress,
      3,
    )
    // R-huo is overdue (dueDay 2), R-tu is brand new (dueDay 3, never reviewed), R-shui is due today (reviewed), R-mu is future (day 5), C-lin not writable
    expect(dueDay3).toEqual(['R-huo', 'R-tu', 'R-shui'])
  })

  it('evaluates ink costs and rewards for memory, epiphany, free practice, wrong char, and low ink', () => {
    expect(getWritingInkCost('srs', false)).toBe(0)
    expect(getWritingInkCost('srs', true)).toBe(WRITING_ECONOMY.epiphanyInkCost)
    expect(getWritingInkCost('free', false)).toBe(WRITING_ECONOMY.freeInkCost)
    // Первая глава — мягче: дни повторения не выжигают запас туши.
    expect(getWritingInkCost(
      'free',
      false,
      false,
      1,
    )).toBe(WRITING_ECONOMY.firstChapterFreeInkCost)
    expect(getWritingInkCost(
      'free',
      false,
      false,
      2,
    )).toBe(WRITING_ECONOMY.freeInkCost)
    expect(getWritingInkCost(
      'free',
      false,
      true,
      1,
    )).toBe(0)

    const memoryOk = evaluateWritingAttempt({
      mode: 'srs',
      targetCharacterId: 'R-huo',
      recognizedCharacterId: 'R-huo',
      usedEpiphany: false,
      currentInk: 0,
    })
    expect(memoryOk.kind).toBe('memory')
    expect(memoryOk.accepted).toBe(true)
    expect(memoryOk.tabletsEarned).toBe(WRITING_ECONOMY.memoryTabletReward)
    expect(memoryOk.reputationEarned).toBe(WRITING_ECONOMY.memoryReputationReward)
    expect(memoryOk.inkCost).toBe(0)
    expect(memoryOk.srsQuality).toBe('recalled')

    const epiphanyOk = evaluateWritingAttempt({
      mode: 'srs',
      targetCharacterId: 'R-huo',
      recognizedCharacterId: 'R-huo',
      usedEpiphany: true,
      currentInk: 50,
    })
    expect(epiphanyOk.kind).toBe('epiphany')
    expect(epiphanyOk.tabletsEarned).toBe(WRITING_ECONOMY.epiphanyTabletReward)
    expect(epiphanyOk.reputationEarned).toBe(0)
    expect(epiphanyOk.inkCost).toBe(WRITING_ECONOMY.epiphanyInkCost)
    expect(epiphanyOk.srsQuality).toBe('assisted')

    const wrongChar = evaluateWritingAttempt({
      mode: 'srs',
      targetCharacterId: 'R-huo',
      recognizedCharacterId: 'R-mu',
      usedEpiphany: false,
      currentInk: 0,
    })
    expect(wrongChar.kind).toBe('wrong-char')
    expect(wrongChar.accepted).toBe(false)
    expect(wrongChar.inkCost).toBe(0)
    expect(wrongChar.srsQuality).toBe('again')

    const assistedMiss = evaluateWritingAttempt({
      mode: 'srs',
      targetCharacterId: 'R-huo',
      recognizedCharacterId: null,
      usedEpiphany: true,
      currentInk: WRITING_ECONOMY.epiphanyInkCost,
    })
    expect(assistedMiss.accepted).toBe(false)
    expect(assistedMiss.inkCost).toBe(0)
    expect(assistedMiss.srsQuality).toBeNull()

    const freeOk = evaluateWritingAttempt({
      mode: 'free',
      targetCharacterId: 'R-shui',
      recognizedCharacterId: 'R-shui',
      usedEpiphany: false,
      currentInk: 50,
    })
    expect(freeOk.kind).toBe('free')
    expect(freeOk.accepted).toBe(true)
    expect(freeOk.inkCost).toBe(WRITING_ECONOMY.freeInkCost)
    expect(freeOk.tabletsEarned).toBe(WRITING_ECONOMY.freeTabletReward)
    expect(freeOk.srsQuality).toBeNull()

    const noInk = evaluateWritingAttempt({
      mode: 'free',
      targetCharacterId: 'R-shui',
      recognizedCharacterId: 'R-shui',
      usedEpiphany: false,
      currentInk: 4,
    })
    expect(noInk.kind).toBe('insufficient-ink')
    expect(noInk.accepted).toBe(false)

    // Unknown character in free practice is rejected without revealing or rewarding
    const unknownChar = evaluateWritingAttempt({
      mode: 'free',
      targetCharacterId: null,
      recognizedCharacterId: 'C-fen',
      usedEpiphany: false,
      currentInk: 50,
      knownCharacterIds: ['R-mu', 'R-shui', 'C-lin'],
    })
    expect(unknownChar.kind).toBe('unknown-char')
    expect(unknownChar.accepted).toBe(false)
    expect(unknownChar.rewardedCharacterId).toBeNull()
    expect(unknownChar.tabletsEarned).toBe(0)
    expect(unknownChar.inkCost).toBe(WRITING_ECONOMY.missInkCost)

    // Known character in free practice is rewarded
    const knownFree = evaluateWritingAttempt({
      mode: 'free',
      targetCharacterId: null,
      recognizedCharacterId: 'C-lin',
      usedEpiphany: false,
      currentInk: 50,
      knownCharacterIds: ['R-mu', 'R-shui', 'C-lin'],
    })
    expect(knownFree.kind).toBe('free')
    expect(knownFree.accepted).toBe(true)
    expect(knownFree.rewardedCharacterId).toBe('C-lin')

    // Waived ink during tutorial allows unlimited free attempts even at 0 ink
    expect(getWritingInkCost('free', false, true)).toBe(0)
    const waivedOk = evaluateWritingAttempt({
      mode: 'free',
      targetCharacterId: 'C-lin',
      recognizedCharacterId: 'C-lin',
      usedEpiphany: false,
      currentInk: 0,
      knownCharacterIds: ['R-mu', 'R-shui', 'C-lin'],
      waiveInk: true,
    })
    expect(waivedOk.kind).toBe('free')
    expect(waivedOk.accepted).toBe(true)
    expect(waivedOk.inkCost).toBe(0)
    expect(waivedOk.tabletsEarned).toBe(WRITING_ECONOMY.freeTabletReward)

    const waivedMiss = evaluateWritingAttempt({
      mode: 'free',
      targetCharacterId: 'C-lin',
      recognizedCharacterId: null,
      usedEpiphany: false,
      currentInk: 0,
      knownCharacterIds: ['R-mu', 'R-shui', 'C-lin'],
      waiveInk: true,
    })
    expect(waivedMiss.kind).toBe('miss')
    expect(waivedMiss.inkCost).toBe(0)
  })

  it('restores ink only up to the morning floor at dawn', () => {
    expect(getMorningInkAfterDawn(0)).toBe(WRITING_ECONOMY.morningInkFloor)
    expect(getMorningInkAfterDawn(5)).toBe(WRITING_ECONOMY.morningInkFloor)
    expect(getMorningInkAfterDawn(WRITING_ECONOMY.morningInkFloor)).toBe(WRITING_ECONOMY.morningInkFloor)
    expect(getMorningInkAfterDawn(30)).toBe(30)
  })

  it('formats mastery labels accurately', () => {
    expect(getSrsMasteryLabel(undefined)).toBe('Новый')
    expect(getSrsMasteryLabel({ ...createInitialSrsCard('R-mu', 1), lastReviewedDay: 1, repetitions: 1 })).toBe('В пути')
    expect(getSrsMasteryLabel({ ...createInitialSrsCard('R-mu', 1), lastReviewedDay: 2, repetitions: 2 })).toBe('Закреплён')
    expect(getSrsMasteryLabel({ ...createInitialSrsCard('R-mu', 1), lastReviewedDay: 5, repetitions: 4 })).toBe('Освоен')
  })

  it('shares the mastered threshold and the due rule with every screen', () => {
    const once = { ...createInitialSrsCard('R-mu', 1), lastReviewedDay: 1, repetitions: 1 }
    const twice = { ...createInitialSrsCard('R-mu', 1), lastReviewedDay: 2, repetitions: 2, dueDay: 5 }
    const schedule = mock(scheduleRecall)
    const migrated = reviewSrsCard(
      twice,
      'R-mu',
      'recalled',
      5,
      schedule,
    )

    expect(isSrsMastered(undefined)).toBe(false)
    expect(isSrsMastered(once)).toBe(false)
    expect(isSrsMastered(twice)).toBe(true)
    expect(isSrsMastered(migrated)).toBe(true)
    expect(migrated.repetitions).toBe(3)
    expect(schedule).toHaveBeenCalledWith(null, 0, true)
    expect(getSrsMasteryLabel(twice)).toBe('Закреплён')

    expect(isSrsDue(undefined, 1)).toBe(true)
    expect(isSrsDue(twice, 4)).toBe(false)
    expect(isSrsDue(twice, 5)).toBe(true)
    expect(isSrsDue(twice, 5.9)).toBe(true)

    // Каллиграфия и Трактат считают ожидание одинаково.
    expect(getDueSrsCharacterIds(
      ['R-mu'],
      ['R-mu'],
      { 'R-mu': twice },
      4,
    )).toEqual([])
    expect(getDueSrsCharacterIds(
      ['R-mu'],
      ['R-mu'],
      { 'R-mu': twice },
      5,
    )).toEqual(['R-mu'])
  })

  it('uses real elapsed time when nowMs is provided so rapid game days do not accelerate FSRS', () => {
    const schedule = mock(scheduleRecall)
    const startMs = Date.UTC(
      2026,
      0,
      1,
      10,
      0,
      0,
    )

    const first = reviewSrsCard(
      undefined,
      'R-mu',
      'recalled',
      1,
      schedule,
      startMs,
    )
    expect(first.dueAtMs).toBe(startMs + MS_PER_REAL_DAY)
    expect(first.lastReviewedAtMs).toBe(startMs)

    // Игрок прокрутил 10 игровых смен за 5 реальных минут — знак ещё не созрел к повторению!
    const fiveMinutesLater = startMs + 5 * 60_000
    expect(isSrsDue(first, 11, fiveMinutesLater)).toBe(false)
    expect(getDueSrsCharacterIds(
      ['R-mu'],
      ['R-mu'],
      { 'R-mu': first },
      11,
      fiveMinutesLater,
    )).toEqual([])

    // Через 2 реальных дня знак действительно пора повторять, даже если игровой день тот же.
    const twoDaysLater = startMs + 2 * MS_PER_REAL_DAY
    expect(isSrsDue(first, 1, twoDaysLater)).toBe(true)
    const second = reviewSrsCard(
      first,
      'R-mu',
      'recalled',
      1,
      schedule,
      twoDaysLater,
    )
    expect(schedule).toHaveBeenLastCalledWith(first.memory, 2, true)
    expect(second.intervalDays).toBe(3)
    expect(second.dueAtMs).toBe(twoDaysLater + 3 * MS_PER_REAL_DAY)
  })

  it('supports free practice mode without ink cost, tablet rewards, or SRS mutations', () => {
    expect(getWritingInkCost('practice', false)).toBe(0)
    expect(getWritingInkCost('practice', true)).toBe(0)

    const ok = evaluateWritingAttempt({
      mode: 'practice',
      targetCharacterId: 'R-shui',
      recognizedCharacterId: 'R-shui',
      usedEpiphany: false,
      currentInk: 0,
      knownCharacterIds: ['R-shui'],
    })
    expect(ok.kind).toBe('practice')
    expect(ok.accepted).toBe(true)
    expect(ok.inkCost).toBe(0)
    expect(ok.tabletsEarned).toBe(0)
    expect(ok.reputationEarned).toBe(0)
    expect(ok.srsQuality).toBeNull()

    const wrong = evaluateWritingAttempt({
      mode: 'practice',
      targetCharacterId: 'R-shui',
      recognizedCharacterId: 'R-huo',
      usedEpiphany: false,
      currentInk: 10,
      knownCharacterIds: ['R-shui', 'R-huo'],
    })
    expect(wrong.kind).toBe('wrong-char')
    expect(wrong.accepted).toBe(false)
    expect(wrong.inkCost).toBe(0)
  })

  it('prevents early recall from inflating real-time FSRS intervals and supports shift bonus SRS', () => {
    const schedule = mock(scheduleRecall)
    const startMs = Date.UTC(
      2026,
      0,
      1,
      10,
      0,
      0,
    )
    const first = reviewSrsCard(
      undefined,
      'R-mu',
      'recalled',
      1,
      schedule,
      startMs,
    )
    const earlyRecall = reviewSrsCard(
      first,
      'R-mu',
      'recalled',
      2,
      schedule,
      startMs + 60_000,
    )

    expect(earlyRecall).toBe(first)
    expect(schedule).toHaveBeenCalledTimes(1)

    const bonusEval = evaluateWritingAttempt({
      mode: 'srs',
      targetCharacterId: 'R-mu',
      recognizedCharacterId: 'R-mu',
      usedEpiphany: false,
      currentInk: 0,
      isShiftBonus: true,
    })
    expect(bonusEval.accepted).toBe(true)
    expect(bonusEval.tabletsEarned).toBe(WRITING_ECONOMY.shiftBonusTabletReward)
    expect(bonusEval.reputationEarned).toBe(WRITING_ECONOMY.shiftBonusReputationReward)
    expect(bonusEval.srsQuality).toBeNull()

    const bonusIds = getShiftBonusSrsCharacterIds(
      ['R-mu', 'R-shui', 'R-huo'],
      ['R-mu', 'R-shui', 'R-huo'],
      { 'R-mu': first },
      ['R-shui'],
      3,
    )
    expect(bonusIds).toEqual(['R-huo', 'R-mu'])
  })
})
