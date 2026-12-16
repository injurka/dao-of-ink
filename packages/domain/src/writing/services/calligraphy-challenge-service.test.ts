import { allCharacters, strokeData, writableCharacterIds } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import {
  applyMasterSealBonus,
  buildCalligraphyExam,
  buildUrgentCourierOrder,
  evaluateStrictCalligraphy,
  evaluateUrgentOrderAttempt,
  isCalligraphyExamDay,
  isUrgentCourierDay,
  MASTER_SEAL_BONUS_MULTIPLIER,
} from './calligraphy-challenge-service'
import { mediansToScreenStrokes } from './character-recognizer'

describe('CalligraphyChallengeService', () => {
  const shuiStroke = strokeData.find(s => s.id === 'R-shui')!
  const riStroke = strokeData.find(s => s.id === 'R-ri')!

  it('passes strict calligraphy check when stroke order and direction match the reference', () => {
    const referenceStrokes = mediansToScreenStrokes(shuiStroke.medians)
    const result = evaluateStrictCalligraphy(referenceStrokes, shuiStroke)

    expect(result.passed).toBe(true)
    expect(result.strokeCountMatched).toBe(true)
    expect(result.wrongOrderStrokeIndices).toEqual([])
    expect(result.reversedStrokeIndices).toEqual([])
    expect(result.score).toBeGreaterThan(0.95)
  })

  it('rejects strokes drawn in wrong order during strict exam', () => {
    const referenceStrokes = mediansToScreenStrokes(riStroke.medians)
    // Меняем местами первую и последнюю черты
    const swapped = [...referenceStrokes]
    const first = swapped[0]!
    swapped[0] = swapped[swapped.length - 1]!
    swapped[swapped.length - 1] = first

    const result = evaluateStrictCalligraphy(swapped, riStroke)

    expect(result.passed).toBe(false)
    expect(result.wrongOrderStrokeIndices.length).toBeGreaterThan(0)
    expect(result.feedback).toContain('порядок')
  })

  it('rejects strokes drawn in reversed direction during strict exam', () => {
    const referenceStrokes = mediansToScreenStrokes(riStroke.medians)
    const reversed = referenceStrokes.map((stroke, idx) => idx === 0 ? [...stroke].reverse() : stroke)

    const result = evaluateStrictCalligraphy(reversed, riStroke)

    expect(result.passed).toBe(false)
    expect(result.reversedStrokeIndices).toContain(1)
    expect(result.feedback).toContain('обратном направлении')
  })

  it('rejects when stroke count differs from reference', () => {
    const referenceStrokes = mediansToScreenStrokes(shuiStroke.medians)
    const result = evaluateStrictCalligraphy(referenceStrokes.slice(0, 2), shuiStroke)

    expect(result.passed).toBe(false)
    expect(result.strokeCountMatched).toBe(false)
    expect(result.expectedStrokeCount).toBe(shuiStroke.medians.length)
    expect(result.actualStrokeCount).toBe(2)
  })

  it('schedules exam days and courier days without overlapping', () => {
    expect(isCalligraphyExamDay(1)).toBe(false)
    expect(isCalligraphyExamDay(4)).toBe(true)
    expect(isCalligraphyExamDay(7)).toBe(true)

    for (let day = 1; day <= 30; day++)
      expect(isCalligraphyExamDay(day) && isUrgentCourierDay(day)).toBe(false)
  })

  it('builds and evaluates urgent courier orders for success, timeout, and blot', () => {
    const unlocked = ['R-shui', 'R-ri', 'R-yue', 'C-ming']
    const order = buildUrgentCourierOrder(
      2,
      unlocked,
      allCharacters,
      writableCharacterIds,
    )

    expect(order).not.toBeNull()
    expect(order!.timeLimitSeconds).toBeGreaterThanOrEqual(8)
    expect(order!.timeLimitSeconds).toBeLessThanOrEqual(12)
    expect(order!.copperReward).toBe(order!.baseCopper * 2)

    const success = evaluateUrgentOrderAttempt({
      order: order!,
      recognizedCharacterId: order!.targetCharacterId,
      elapsedSeconds: 5,
    })
    expect(success.status).toBe('success')
    expect(success.passed).toBe(true)
    expect(success.copperReward).toBe(order!.copperReward)

    const timeout = evaluateUrgentOrderAttempt({
      order: order!,
      recognizedCharacterId: order!.targetCharacterId,
      elapsedSeconds: order!.timeLimitSeconds + 2,
    })
    expect(timeout.status).toBe('timeout')
    expect(timeout.blot).toBe(true)
    expect(timeout.copperReward).toBe(0)

    const blot = evaluateUrgentOrderAttempt({
      order: order!,
      recognizedCharacterId: null,
      elapsedSeconds: 5,
    })
    expect(blot.status).toBe('blot')
    expect(blot.blot).toBe(true)
  })

  it('builds calligrapher exam and applies Master Seal bonus cleanly', () => {
    const unlocked = ['R-shui', 'R-ri', 'R-yue', 'C-ming']
    const exam = buildCalligraphyExam(
      4,
      unlocked,
      allCharacters,
      writableCharacterIds,
      ['scroll-hao'],
    )

    expect(exam).not.toBeNull()
    expect(exam!.targetCharacterIds).toHaveLength(2)
    expect(exam!.bonusScrollId).toBe('scroll-hao')
    expect(applyMasterSealBonus(20, false)).toBe(20)
    expect(applyMasterSealBonus(20, true)).toBe(Math.round(20 * MASTER_SEAL_BONUS_MULTIPLIER))
  })
})
