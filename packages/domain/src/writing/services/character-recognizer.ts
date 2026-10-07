import type { DrawnStroke, StrokePoint } from '../value-objects/stroke-point'

/** Эталон иероглифа для сравнения (структурно совместим с CharacterStrokesData из @dao-of-ink/data) */
export interface RecognitionCandidate {
  id: string
  char: string
  /** Срединные линии штрихов в произвольной системе координат */
  medians: [number, number][][]
}

export interface RecognizedMatch {
  id: string
  char: string
  score: number
}

export interface WritingRecognition {
  found: boolean
  match: RecognizedMatch | null
  /** Топ кандидатов по убыванию score (для отладки и UI-подсказок) */
  candidates: RecognizedMatch[]
}

export interface RecognizerOptions {
  /** Порог score — ниже него честный ответ «не найдено» */
  minScore: number
  /** Минимальный зазор между top-1 и top-2, иначе ответ неоднозначен */
  minGap: number
  /** Допуск по количеству штрихов: |штрихи ввода - штрихи кандидата| <= tolerance */
  strokeTolerance: number
  /** Сколько кандидатов вернуть в списке */
  maxResults: number
}

export const DEFAULT_RECOGNIZER_OPTIONS: RecognizerOptions = {
  minScore: 0.65,
  minGap: 0.04,
  strokeTolerance: 0,
  maxResults: 5,
}

const DIRECTION_BUCKETS = 8
const RESAMPLE_POINTS = 16
/** Штраф за каждый несопоставленный штрих (при strokeTolerance > 0) */
const UNMATCHED_STROKE_PENALTY = 0.2

// Веса признаков в дистанции между двумя штрихами
const W_DIRECTION = 0.45
const W_CENTER = 0.25
const W_ENDPOINTS = 0.15
const W_LENGTH = 0.15

interface StrokeFeatures {
  /** Нормализованная гистограмма направлений сегментов (взвешена длиной) */
  directions: number[]
  center: StrokePoint
  start: StrokePoint
  end: StrokePoint
  /** Длина штриха относительно суммарной длины всех штрихов */
  relativeLength: number
}

function pointDistance(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Пересчёт штриха в K равноотстоящих по длине дуги точек */
function resampleStroke(stroke: StrokePoint[], count: number): StrokePoint[] {
  if (stroke.length === 0)
    return Array.from({ length: count }, () => ({ x: 0, y: 0 }))
  if (stroke.length === 1)
    return Array.from({ length: count }, () => ({ ...stroke[0] }))

  const segmentLengths: number[] = []
  let total = 0
  for (let i = 1; i < stroke.length; i++) {
    const len = pointDistance(stroke[i - 1], stroke[i])
    segmentLengths.push(len)
    total += len
  }
  if (total === 0)
    return Array.from({ length: count }, () => ({ ...stroke[0] }))

  const result: StrokePoint[] = []
  const step = total / (count - 1)
  let segmentIndex = 0
  let walkedBeforeSegment = 0

  for (let i = 0; i < count; i++) {
    const target = i * step
    // Двигаемся по сегментам, пока не достигнем точки на расстоянии target от начала
    while (
      segmentIndex < segmentLengths.length - 1
      && walkedBeforeSegment + segmentLengths[segmentIndex] < target
    ) {
      walkedBeforeSegment += segmentLengths[segmentIndex]
      segmentIndex++
    }
    const segLen = segmentLengths[segmentIndex] || 1
    const t = Math.min(Math.max((target - walkedBeforeSegment) / segLen, 0), 1)
    const a = stroke[segmentIndex]
    const b = stroke[segmentIndex + 1] ?? a
    result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  }
  return result
}

function directionHistogram(points: StrokePoint[]): number[] {
  const hist: number[] = []
  for (let i = 0; i < DIRECTION_BUCKETS; i++) {
    hist.push(0)
  }
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x
    const dy = points[i].y - points[i - 1].y
    const len = Math.hypot(dx, dy)
    if (len === 0)
      continue
    const angle = Math.atan2(dy, dx)
    const bucket = ((Math.round((angle / (2 * Math.PI)) * DIRECTION_BUCKETS) % DIRECTION_BUCKETS) + DIRECTION_BUCKETS) % DIRECTION_BUCKETS
    hist[bucket] += len
    total += len
  }
  return total > 0 ? hist.map(v => v / total) : hist
}

/**
 * Извлекает признаки штрихов, нормализованные в единичный квадрат
 * (масштабно- и сдвиго-инвариантно, с сохранением пропорций).
 */
function computeFeatures(strokes: DrawnStroke[]): StrokeFeatures[] {
  const all = strokes.flat()
  if (all.length === 0)
    return []

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const p of all) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }
  const scale = Math.max(maxX - minX, maxY - minY) || 1
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  const normalize = (p: StrokePoint): StrokePoint => ({
    x: (p.x - centerX) / scale + 0.5,
    y: (p.y - centerY) / scale + 0.5,
  })

  const resampled = strokes.map(stroke => resampleStroke(stroke.map(normalize), RESAMPLE_POINTS))
  const lengths = resampled.map((points) => {
    let len = 0
    for (let i = 1; i < points.length; i++) len += pointDistance(points[i - 1], points[i])
    return len
  })
  const totalLength = lengths.reduce((a, b) => a + b, 0) || 1

  return resampled.map((points, i) => ({
    directions: directionHistogram(points),
    center: points.reduce((acc, p) => ({ x: acc.x + p.x / points.length, y: acc.y + p.y / points.length }), { x: 0, y: 0 }),
    start: points[0],
    end: points[points.length - 1],
    relativeLength: lengths[i] / totalLength,
  }))
}

function l1(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i])
  return sum
}

function rotateHistogram(hist: number[], shift: number): number[] {
  return hist.map((_, i) => hist[(i + shift) % hist.length])
}

/**
 * Дистанция между двумя штрихами (0 — идентичны).
 * Устойчива к рисованию штриха в обратном направлении.
 */
function strokeDistance(a: StrokeFeatures, b: StrokeFeatures): number {
  const halfTurn = DIRECTION_BUCKETS / 2
  const direction = Math.min(l1(a.directions, b.directions), l1(rotateHistogram(a.directions, halfTurn), b.directions)) / 2

  const center = pointDistance(a.center, b.center)

  const endpoints = Math.min((pointDistance(a.start, b.start) + pointDistance(a.end, b.end)) / 2, (pointDistance(a.start, b.end) + pointDistance(a.end, b.start)) / 2)

  const length = Math.abs(a.relativeLength - b.relativeLength)

  return W_DIRECTION * direction + W_CENTER * center + W_ENDPOINTS * endpoints + W_LENGTH * length
}

/** Жадное оптимальное сопоставление штрихов ввода эталонным (глобальный минимум пар) */
function characterDistance(input: StrokeFeatures[], reference: StrokeFeatures[]): number {
  const pairs: { i: number, j: number, d: number }[] = []
  for (let i = 0; i < input.length; i++) {
    for (let j = 0; j < reference.length; j++) {
      pairs.push({ i, j, d: strokeDistance(input[i], reference[j]) })
    }
  }
  pairs.sort((a, b) => a.d - b.d)

  const usedInput = new Set<number>()
  const usedRef = new Set<number>()
  let sum = 0
  let matched = 0
  for (const pair of pairs) {
    if (usedInput.has(pair.i) || usedRef.has(pair.j))
      continue
    usedInput.add(pair.i)
    usedRef.add(pair.j)
    sum += pair.d
    matched++
  }

  const unmatched = Math.max(input.length, reference.length) - matched
  const avgMatched = matched > 0 ? sum / matched : 1
  return avgMatched + unmatched * UNMATCHED_STROKE_PENALTY
}

/**
 * Распознаёт нарисованные штрихи среди переданных эталонов.
 * Чистая функция домена: без DOM, workers и внешних зависимостей.
 */
export function recognizeCharacter(strokes: DrawnStroke[], candidates: RecognitionCandidate[], options: RecognizerOptions = DEFAULT_RECOGNIZER_OPTIONS): WritingRecognition {
  const empty: WritingRecognition = { found: false, match: null, candidates: [] }
  const drawable = strokes.filter(s => s.length > 0)
  if (drawable.length === 0)
    return empty

  // Жёсткий фильтр по количеству штрихов — самый дешёвый отсекатель ложных срабатываний
  const eligible = candidates.filter(c => Math.abs(c.medians.length - drawable.length) <= options.strokeTolerance)
  if (eligible.length === 0)
    return empty

  const inputFeatures = computeFeatures(drawable)

  const scored = eligible
    .map((candidate) => {
      const referenceFeatures = computeFeatures(candidate.medians.map(stroke => stroke.map(([x, y]) => ({ x, y }))))
      const distance = characterDistance(inputFeatures, referenceFeatures)
      return { id: candidate.id, char: candidate.char, score: Math.max(0, 1 - distance) }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, options.maxResults)

  const top = scored[0]
  const second = scored[1]
  if (!top || top.score < options.minScore)
    return { found: false, match: null, candidates: scored }

  // Неоднозначность: второй кандидат тоже выше порога и слишком близко к первому
  const ambiguous = second !== undefined
    && second.score >= options.minScore
    && top.score - second.score < options.minGap
  if (ambiguous)
    return { found: false, match: null, candidates: scored }

  return { found: true, match: top, candidates: scored }
}
