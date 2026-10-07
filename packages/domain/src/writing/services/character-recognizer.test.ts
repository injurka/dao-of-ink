import type { DrawnStroke } from '../value-objects/stroke-point'
import { strokeData } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { recognizeCharacter } from './character-recognizer'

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

function toStrokes(medians: [number, number][][]): DrawnStroke[] {
  return medians.map(stroke => stroke.map(([x, y]) => ({ x, y })))
}

/** Имитация руки игрока: сдвиг, масштаб, прореживание точек и дрожание */
function humanize(medians: [number, number][][], seed: number): DrawnStroke[] {
  const rand = mulberry32(seed)
  const dx = (rand() - 0.5) * 400
  const dy = (rand() - 0.5) * 400
  const scale = 0.7 + rand() * 0.8
  return medians.map(stroke =>
    stroke
      .filter((_, i) => i % 2 === 0 || i === stroke.length - 1)
      .map(([x, y]) => ({
        x: (x + dx) * scale + (rand() - 0.5) * 24,
        y: (y + dy) * scale + (rand() - 0.5) * 24,
      })))
}

describe('CharacterRecognizer', () => {
  it('should recognize every game character by its exact reference strokes', () => {
    for (const entry of strokeData) {
      const result = recognizeCharacter(toStrokes(entry.medians), strokeData)
      expect(result.found).toBe(true)
      expect(result.match?.id).toBe(entry.id)
    }
  })

  it('should recognize characters drawn with hand jitter, offset and scaling', () => {
    for (const entry of strokeData) {
      const result = recognizeCharacter(humanize(entry.medians, 42), strokeData)
      expect(result.found).toBe(true)
      expect(result.match?.id).toBe(entry.id)
    }
  })

  it('should be invariant to stroke order', () => {
    const mu = strokeData.find(c => c.id === 'R-mu')!
    const shuffled = [...toStrokes(mu.medians)].reverse()
    const result = recognizeCharacter(shuffled, strokeData)

    expect(result.found).toBe(true)
    expect(result.match?.id).toBe('R-mu')
  })

  it('should be invariant to reversed stroke direction', () => {
    const kou = strokeData.find(c => c.id === 'R-kou')!
    const reversed = toStrokes(kou.medians).map(stroke => [...stroke].reverse())
    const result = recognizeCharacter(reversed, strokeData)

    expect(result.found).toBe(true)
    expect(result.match?.id).toBe('R-kou')
  })

  it('should not confuse characters with the same stroke count (土 vs 士)', () => {
    const shi = strokeData.find(c => c.id === 'R-shi')!
    const result = recognizeCharacter(humanize(shi.medians, 7), strokeData)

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
    const missingOneStroke = toStrokes(mu.medians).slice(0, 3)
    const result = recognizeCharacter(missingOneStroke, strokeData)

    // 3 штриха есть у 土, 士, 口 — но 木 без одного штриха не должен распознаться как что-то уверенное
    expect(result.match?.id ?? null).not.toBe('R-mu')
  })

  it('should return ranked candidates for UI hints', () => {
    const lin = strokeData.find(c => c.id === 'C-lin')!
    const result = recognizeCharacter(toStrokes(lin.medians), strokeData)

    expect(result.candidates.length).toBeGreaterThan(0)
    expect(result.candidates[0].id).toBe('C-lin')
    for (let i = 1; i < result.candidates.length; i++) {
      expect(result.candidates[i - 1].score).toBeGreaterThanOrEqual(result.candidates[i].score)
    }
  })
})
