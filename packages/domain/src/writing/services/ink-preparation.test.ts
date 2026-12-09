import { describe, expect, it } from 'bun:test'
import { assessPreparedInk, inkGrindingTarget, measureInkGrinding, MIN_INK_TEST_DISTANCE } from './ink-preparation'

describe('приготовление туши', () => {
  function batch(drops: number, share = 0.9) {
    const ground = inkGrindingTarget(drops)

    return { drops, ground, steady: ground * share, testDistance: MIN_INK_TEST_DISTANCE }
  }

  it('требует воду, достаточное растирание и пробный мазок', () => {
    expect(assessPreparedInk(batch(0))).toBeNull()
    expect(assessPreparedInk(batch(7))).toBeNull()
    expect(assessPreparedInk({ ...batch(3), ground: 1, steady: 0 })).toBeNull()
    expect(assessPreparedInk({ ...batch(3), testDistance: 0 })).toBeNull()
  })

  it('учитывает воду и плавность при расчёте густоты, качества и запаса', () => {
    expect(inkGrindingTarget(1)).toBeGreaterThan(inkGrindingTarget(3))
    expect(assessPreparedInk(batch(2))).toEqual({ density: 'thick', quality: 'high', amount: 42 })
    expect(assessPreparedInk(batch(3, 0.4))).toEqual({ density: 'balanced', quality: 'rough', amount: 28 })
    expect(assessPreparedInk(batch(6))).toEqual({ density: 'light', quality: 'good', amount: 35 })
  })

  it('не засчитывает удержание бруска и снижает эффективность рывков', () => {
    const smooth = measureInkGrinding(6, 25)
    const jerk = measureInkGrinding(100, 25)

    expect(measureInkGrinding(0, 25).ground).toBe(0)
    expect(measureInkGrinding(10, 200)).toEqual(measureInkGrinding(10, 50))
    expect(smooth.steady / smooth.ground).toBe(1)
    expect(jerk.ground).toBeLessThan(9)
    expect(jerk.steady).toBeLessThan(smooth.steady)
  })
})
