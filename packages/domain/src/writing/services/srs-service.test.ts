import { describe, expect, it } from 'bun:test'
import {
  createInitialSrsCard,
  evaluateWritingAttempt,
  getDueSrsCharacterIds,
  getMorningInkAfterDawn,
  getSrsMasteryLabel,
  getWritingInkCost,
  isSrsDue,
  isSrsMastered,
  reviewSrsCard,
  WRITING_ECONOMY,
} from './srs-service'

describe('Writing SRS & Ink Economy Service', () => {
  it('advances intervals with SM-2 on memory recall, resets softly on epiphany, and keeps due on miss', () => {
    const first = reviewSrsCard(
      undefined,
      'R-mu',
      5,
      1,
    )
    expect(first.repetitions).toBe(1)
    expect(first.intervalDays).toBe(1)
    expect(first.dueDay).toBe(2)
    expect(first.easeFactor).toBeGreaterThan(2.5)

    const second = reviewSrsCard(
      first,
      'R-mu',
      5,
      2,
    )
    expect(second.repetitions).toBe(2)
    expect(second.intervalDays).toBe(3)
    expect(second.dueDay).toBe(5)

    const third = reviewSrsCard(
      second,
      'R-mu',
      5,
      5,
    )
    expect(third.repetitions).toBe(3)
    expect(third.intervalDays).toBeGreaterThanOrEqual(7)
    expect(third.dueDay).toBe(5 + third.intervalDays)

    // Epiphany (hint) schedules next review for tomorrow and slightly lowers ease
    const epiphany = reviewSrsCard(
      third,
      'R-mu',
      3,
      12,
    )
    expect(epiphany.intervalDays).toBe(1)
    expect(epiphany.dueDay).toBe(13)
    expect(epiphany.easeFactor).toBeLessThan(third.easeFactor)

    // Miss resets repetitions and keeps the card due today
    const miss = reviewSrsCard(
      epiphany,
      'R-mu',
      1,
      13,
    )
    expect(miss.repetitions).toBe(0)
    expect(miss.dueDay).toBe(13)
    expect(miss.lapses).toBe(1)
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
    expect(memoryOk.srsQuality).toBe(5)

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
    expect(epiphanyOk.srsQuality).toBe(3)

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
    expect(wrongChar.srsQuality).toBe(1)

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
    const proficient = reviewSrsCard(
      twice,
      'R-mu',
      5,
      5,
    )

    expect(isSrsMastered(undefined)).toBe(false)
    expect(isSrsMastered(once)).toBe(false)
    expect(isSrsMastered(twice)).toBe(true)
    expect(isSrsMastered(proficient)).toBe(true)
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
})
