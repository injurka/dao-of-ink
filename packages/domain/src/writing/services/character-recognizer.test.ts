import type { DrawnStroke } from '../value-objects/stroke-point'
import type { RecognitionCandidate } from './character-recognizer'
import { describe, expect, it } from 'bun:test'
import legacyStrokeData from '../../../../data/src/strokes/stroke-data.json'
import { mediansToScreenStrokes, recognizeCharacter } from './character-recognizer'

const strokeData = legacyStrokeData.map(entry => ({
  ...entry,
  medians: entry.medians as RecognitionCandidate['medians'],
}))

/** Детерминированный PRNG, чтобы тесты были стабильными */
function mulberry32(seed: number): () => number {
  let a = seed

  return () => {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Переводит MakeMeAHanzi-эталоны (Y вверх) в координаты HTML Canvas (Y вниз, 0..400px) */
function toCanvasStrokes(medians: [number, number][][], canvasSize = 400): DrawnStroke[] {
  const scale = canvasSize / 1024

  return mediansToScreenStrokes(medians).map(stroke =>
    stroke.map(({ x, y }) => ({ x: x * scale, y: y * scale })))
}

/** Имитация руки игрока на HTML Canvas (ось Y вниз): сдвиг, масштаб, прореживание точек и дрожание */
function humanizeCanvas(medians: [number, number][][], seed: number): DrawnStroke[] {
  const rand = mulberry32(seed)
  const dx = (rand() - 0.5) * 160
  const dy = (rand() - 0.5) * 160
  const scale = 0.7 + rand() * 0.8

  return toCanvasStrokes(medians).map(stroke =>
    stroke
      .filter((_, i) => i % 2 === 0 || i === stroke.length - 1)
      .map(({ x, y }) => ({
        x: (x + dx) * scale + (rand() - 0.5) * 10,
        y: (y + dy) * scale + (rand() - 0.5) * 10,
      })))
}

describe('CharacterRecognizer', () => {
  it('should recognize the original game profiles drawn in HTML canvas coordinates (Y-down)', () => {
    for (const entry of strokeData) {
      const result = recognizeCharacter(toCanvasStrokes(entry.medians), strokeData)
      expect(result.found).toBe(true)
      expect(result.reason).toBe('matched')
      expect(result.match?.id).toBe(entry.id)
      expect(result.match?.score).toBeGreaterThan(0.99)
    }
  })

  it('should recognize characters drawn with hand jitter, offset and scaling in canvas coordinates', () => {
    for (const entry of strokeData) {
      const result = recognizeCharacter(humanizeCanvas(entry.medians, 42), strokeData)
      expect(result.found).toBe(true)
      expect(result.match?.id).toBe(entry.id)
    }
  })

  it('regression: should distinguish upright canvas drawings of 土 and 士 (Y-axis orientation)', () => {
    // В экранных координатах (Y вниз):
    // 土: короткая верхняя горизонталь (y=150), длинная нижняя горизонталь (y=320)
    const tuOnCanvas: DrawnStroke[] = [
      [{ x: 110, y: 170 }, { x: 290, y: 160 }],
      [{ x: 200, y: 60 }, { x: 200, y: 310 }],
      [{ x: 50, y: 325 }, { x: 350, y: 315 }],
    ]

    // 士: длинная верхняя горизонталь (y=170), короткая нижняя горизонталь (y=315)
    const shiOnCanvas: DrawnStroke[] = [
      [{ x: 50, y: 185 }, { x: 350, y: 175 }],
      [{ x: 200, y: 60 }, { x: 200, y: 310 }],
      [{ x: 115, y: 320 }, { x: 285, y: 315 }],
    ]

    const tuResult = recognizeCharacter(tuOnCanvas, strokeData)
    const shiResult = recognizeCharacter(shiOnCanvas, strokeData)

    expect(tuResult.found).toBe(true)
    expect(tuResult.match?.id).toBe('R-tu')

    expect(shiResult.found).toBe(true)
    expect(shiResult.match?.id).toBe('R-shi')
  })

  it('regression: should recognize upright canvas drawings of 火 and 心 instead of rejecting them', () => {
    const huo = strokeData.find(c => c.id === 'R-huo')!
    const xin = strokeData.find(c => c.id === 'R-xin')!

    const huoUpright = recognizeCharacter(toCanvasStrokes(huo.medians), strokeData)
    const xinUpright = recognizeCharacter(toCanvasStrokes(xin.medians), strokeData)

    expect(huoUpright.found).toBe(true)
    expect(huoUpright.match?.id).toBe('R-huo')

    expect(xinUpright.found).toBe(true)
    expect(xinUpright.match?.id).toBe('R-xin')

    // Перевёрнутые вверх ногами сырые MakeMeAHanzi-координаты (Y вверх) не должны распознаваться как 火 или 心
    const huoUpsideDown = huo.medians.map(s => s.map(([x, y]) => ({ x, y })))
    const xinUpsideDown = xin.medians.map(s => s.map(([x, y]) => ({ x, y })))

    expect(recognizeCharacter(huoUpsideDown, strokeData).match?.id ?? null).not.toBe('R-huo')
    expect(recognizeCharacter(xinUpsideDown, strokeData).match?.id ?? null).not.toBe('R-xin')
  })

  it('should be invariant to stroke order', () => {
    const mu = strokeData.find(c => c.id === 'R-mu')!
    const shuffled = [...toCanvasStrokes(mu.medians)].reverse()
    const result = recognizeCharacter(shuffled, strokeData)

    expect(result.found).toBe(true)
    expect(result.match?.id).toBe('R-mu')
  })

  it('should be invariant to reversed stroke direction', () => {
    const kou = strokeData.find(c => c.id === 'R-kou')!
    const reversed = toCanvasStrokes(kou.medians).map(stroke => [...stroke].reverse())
    const result = recognizeCharacter(reversed, strokeData)

    expect(result.found).toBe(true)
    expect(result.match?.id).toBe('R-kou')
  })

  it('should not confuse characters with the same stroke count (土 vs 士)', () => {
    const shi = strokeData.find(c => c.id === 'R-shi')!
    const result = recognizeCharacter(humanizeCanvas(shi.medians, 7), strokeData)

    expect(result.found).toBe(true)
    expect(result.match?.id).toBe('R-shi')
  })

  it('should honestly refuse on a random scribble', () => {
    const rand = mulberry32(1337)
    const scribble: DrawnStroke[] = Array.from({ length: 4 }, () =>
      Array.from({ length: 12 }, () => ({ x: rand() * 1024, y: rand() * 1024 })))
    const result = recognizeCharacter(scribble, strokeData)

    expect(result.found).toBe(false)
  })

  it('should refuse when stroke count does not match any candidate', () => {
    const mu = strokeData.find(c => c.id === 'R-mu')!
    const missingOneStroke = toCanvasStrokes(mu.medians).slice(0, 3)
    const result = recognizeCharacter(missingOneStroke, strokeData)

    // 3 штриха есть у 土, 士, 口 — но 木 без одного штриха не должен распознаться как 木
    expect(result.match?.id ?? null).not.toBe('R-mu')
  })

  it('should report no-stroke-count-match and normalized input diagnostics for unsupported stroke counts', () => {
    const unsupportedStrokes: DrawnStroke[] = Array.from({ length: 17 }, (_, idx) => [
      { x: 60 + idx * 14, y: 60 },
      { x: 60 + idx * 14, y: 340 },
    ])
    const result = recognizeCharacter(unsupportedStrokes, strokeData)

    expect(result.found).toBe(false)
    expect(result.reason).toBe('no-stroke-count-match')
    expect(result.diagnostics.inputStrokeCount).toBe(17)
    expect(result.diagnostics.eligibleCount).toBe(0)
    expect(result.diagnostics.normalizedInput).toHaveLength(17)
  })

  it('should return ranked candidates with distance breakdown for UI hints and debugging', () => {
    const lin = strokeData.find(c => c.id === 'C-lin')!
    const result = recognizeCharacter(toCanvasStrokes(lin.medians), strokeData)

    expect(result.candidates.length).toBeGreaterThan(0)
    expect(result.candidates[0].id).toBe('C-lin')
    expect(result.candidates[0].distance).toBeCloseTo(0, 5)
    expect(result.candidates[0].breakdown.direction).toBeCloseTo(0, 5)
    expect(result.candidates[0].normalizedStrokes).toHaveLength(lin.medians.length)

    for (let i = 1; i < result.candidates.length; i++) {
      expect(result.candidates[i - 1].score).toBeGreaterThanOrEqual(result.candidates[i].score)
    }
  })

  it('prefers the requested profile on a tie and still rejects a different best match', () => {
    const tu = strokeData.find(c => c.id === 'R-tu')!
    const shi = strokeData.find(c => c.id === 'R-shi')!
    const identicalProfile = { ...tu, id: 'alternate' }
    const candidates = [identicalProfile, tu, shi]
    const tuStrokes = toCanvasStrokes(tu.medians)
    const shiStrokes = toCanvasStrokes(shi.medians)

    expect(recognizeCharacter(tuStrokes, candidates).reason).toBe('ambiguous')
    expect(recognizeCharacter(
      tuStrokes,
      candidates,
      {},
      tu.id,
    ).match?.id).toBe(tu.id)
    expect(recognizeCharacter(
      shiStrokes,
      candidates,
      {},
      tu.id,
    ).match?.id).toBe(shi.id)
  })
})
