import type { DrawnStroke, StrokePoint } from '../value-objects/stroke-point'

/** Верхняя граница оси Y в эталонах MakeMeAHanzi (ось Y направлена вверх: ~900 сверху, ~0 снизу) */
export const MEDIAN_Y_ORIGIN = 900

/** Эталон иероглифа для сравнения (структурно совместим с CharacterStrokesData из @dao-of-ink/data) */
export interface RecognitionCandidate {
  id: string
  char: string
  /** Срединные линии штрихов в системе координат MakeMeAHanzi (ось Y направлена вверх) */
  medians: [number, number][][]
}

export interface RecognitionDistanceBreakdown {
  direction: number
  center: number
  endpoints: number
  length: number
  unmatchedPenalty: number
}

export interface RecognizedMatch {
  id: string
  char: string
  score: number
  strokeCount: number
  distance: number
  breakdown: RecognitionDistanceBreakdown
  normalizedStrokes: StrokePoint[][]
}

export type RecognitionReason
  = | 'matched'
    | 'empty-input'
    | 'no-stroke-count-match'
    | 'below-min-score'
    | 'ambiguous'

export interface WritingRecognitionDiagnostics {
  inputStrokeCount: number
  eligibleCount: number
  totalCandidates: number
  topScore: number | null
  scoreGap: number | null
  options: RecognizerOptions
  normalizedInput: StrokePoint[][]
}

export interface WritingRecognition {
  found: boolean
  reason: RecognitionReason
  match: RecognizedMatch | null
  /** Топ кандидатов по убыванию score (для отладки и UI-подсказок) */
  candidates: RecognizedMatch[]
  diagnostics: WritingRecognitionDiagnostics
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
  minGap: 0.03,
  strokeTolerance: 0,
  maxResults: 5,
}

const DIRECTION_BUCKETS = 8
const RESAMPLE_POINTS = 16
/** Штраф за каждый несопоставленный штрих (при strokeTolerance > 0) */
const UNMATCHED_STROKE_PENALTY = 0.2

// Веса признаков в дистанции между двумя штрихами
const W_DIRECTION = 0.4
const W_CENTER = 0.2
const W_ENDPOINTS = 0.2
const W_LENGTH = 0.2

export interface StrokeFeatures {
  /** Нормализованная гистограмма направлений сегментов (взвешена длиной) */
  directions: number[]
  center: StrokePoint
  start: StrokePoint
  end: StrokePoint
  /** Длина штриха относительно суммарной длины всех штрихов */
  relativeLength: number
}

export interface ExtractedStrokeFeatures {
  features: StrokeFeatures[]
  normalizedStrokes: StrokePoint[][]
}

interface StrokeDistanceComponents {
  total: number
  direction: number
  center: number
  endpoints: number
  length: number
}

/**
 * Переводит срединные линии из системы координат MakeMeAHanzi (ось Y вверх)
 * в экранную систему координат HTML Canvas / SVG (ось Y вниз).
 */
export function mediansToScreenStrokes(medians: [number, number][][]): DrawnStroke[] {
  return medians.map(stroke => stroke.map(([x, y]) => ({ x, y: MEDIAN_Y_ORIGIN - y })))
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
export function extractStrokeFeatures(strokes: DrawnStroke[]): ExtractedStrokeFeatures {
  const all = strokes.flat()

  if (all.length === 0)
    return { features: [], normalizedStrokes: [] }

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

  const features = resampled.map((points, i) => ({
    directions: directionHistogram(points),
    center: points.reduce((acc, p) => ({ x: acc.x + p.x / points.length, y: acc.y + p.y / points.length }), { x: 0, y: 0 }),
    start: points[0],
    end: points[points.length - 1],
    relativeLength: lengths[i] / totalLength,
  }))

  return { features, normalizedStrokes: resampled }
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
function strokeDistance(a: StrokeFeatures, b: StrokeFeatures): StrokeDistanceComponents {
  const halfTurn = DIRECTION_BUCKETS / 2
  const direction = Math.min(l1(a.directions, b.directions), l1(rotateHistogram(a.directions, halfTurn), b.directions)) / 2

  const center = pointDistance(a.center, b.center)

  const endpoints = Math.min((pointDistance(a.start, b.start) + pointDistance(a.end, b.end)) / 2, (pointDistance(a.start, b.end) + pointDistance(a.end, b.start)) / 2)

  const length = Math.abs(a.relativeLength - b.relativeLength)

  const total = W_DIRECTION * direction + W_CENTER * center + W_ENDPOINTS * endpoints + W_LENGTH * length

  return {
    total,
    direction: W_DIRECTION * direction,
    center: W_CENTER * center,
    endpoints: W_ENDPOINTS * endpoints,
    length: W_LENGTH * length,
  }
}

/** Жадное оптимальное сопоставление штрихов ввода эталонным (глобальный минимум пар) */
function characterDistance(input: StrokeFeatures[], reference: StrokeFeatures[]): { distance: number, breakdown: RecognitionDistanceBreakdown } {
  const pairs: { i: number, j: number, comp: StrokeDistanceComponents }[] = []

  for (let i = 0; i < input.length; i++) {
    for (let j = 0; j < reference.length; j++) {
      pairs.push({ i, j, comp: strokeDistance(input[i], reference[j]) })
    }
  }

  pairs.sort((a, b) => a.comp.total - b.comp.total)

  const usedInput = new Set<number>()
  const usedRef = new Set<number>()
  let sumTotal = 0
  let sumDirection = 0
  let sumCenter = 0
  let sumEndpoints = 0
  let sumLength = 0
  let matched = 0

  for (const pair of pairs) {
    if (usedInput.has(pair.i) || usedRef.has(pair.j))
      continue

    usedInput.add(pair.i)
    usedRef.add(pair.j)
    sumTotal += pair.comp.total
    sumDirection += pair.comp.direction
    sumCenter += pair.comp.center
    sumEndpoints += pair.comp.endpoints
    sumLength += pair.comp.length
    matched++
  }

  const unmatched = Math.max(input.length, reference.length) - matched
  const unmatchedPenalty = unmatched * UNMATCHED_STROKE_PENALTY
  const avgMatched = matched > 0 ? sumTotal / matched : 1

  return {
    distance: avgMatched + unmatchedPenalty,
    breakdown: {
      direction: matched > 0 ? sumDirection / matched : 0,
      center: matched > 0 ? sumCenter / matched : 0,
      endpoints: matched > 0 ? sumEndpoints / matched : 0,
      length: matched > 0 ? sumLength / matched : 0,
      unmatchedPenalty,
    },
  }
}

/**
 * Распознаёт нарисованные штрихи (в экранных координатах: ось Y направлена вниз)
 * среди переданных эталонов MakeMeAHanzi (ось Y направлена вверх).
 * Чистая функция домена: без DOM, workers и внешних зависимостей.
 */
export function recognizeCharacter(
  strokes: DrawnStroke[],
  candidates: readonly RecognitionCandidate[],
  options: Partial<RecognizerOptions> = {},
  targetId?: string,
): WritingRecognition {
  const resolvedOptions: RecognizerOptions = { ...DEFAULT_RECOGNIZER_OPTIONS, ...options }
  const drawable = strokes.filter(s => s.length > 0)

  if (drawable.length === 0) {
    return {
      found: false,
      reason: 'empty-input',
      match: null,
      candidates: [],
      diagnostics: {
        inputStrokeCount: 0,
        eligibleCount: 0,
        totalCandidates: candidates.length,
        topScore: null,
        scoreGap: null,
        options: resolvedOptions,
        normalizedInput: [],
      },
    }
  }

  const inputExtracted = extractStrokeFeatures(drawable)

  // Жёсткий фильтр по количеству штрихов — самый дешёвый отсекатель ложных срабатываний
  const eligible = candidates.filter(c => Math.abs(c.medians.length - drawable.length) <= resolvedOptions.strokeTolerance)

  if (eligible.length === 0) {
    return {
      found: false,
      reason: 'no-stroke-count-match',
      match: null,
      candidates: [],
      diagnostics: {
        inputStrokeCount: drawable.length,
        eligibleCount: 0,
        totalCandidates: candidates.length,
        topScore: null,
        scoreGap: null,
        options: resolvedOptions,
        normalizedInput: inputExtracted.normalizedStrokes,
      },
    }
  }

  const scored: RecognizedMatch[] = eligible
    .map((candidate) => {
      const referenceExtracted = extractStrokeFeatures(mediansToScreenStrokes(candidate.medians))
      const { distance, breakdown } = characterDistance(inputExtracted.features, referenceExtracted.features)

      return {
        id: candidate.id,
        char: candidate.char,
        score: Math.max(0, 1 - distance),
        strokeCount: candidate.medians.length,
        distance,
        breakdown,
        normalizedStrokes: referenceExtracted.normalizedStrokes,
      }
    })
    .sort((a, b) => b.score - a.score || Number(b.id === targetId) - Number(a.id === targetId))
    .slice(0, resolvedOptions.maxResults)

  const top = scored[0]
  const second = scored[1]
  const scoreGap = top && second ? top.score - second.score : null

  const diagnostics: WritingRecognitionDiagnostics = {
    inputStrokeCount: drawable.length,
    eligibleCount: eligible.length,
    totalCandidates: candidates.length,
    topScore: top?.score ?? null,
    scoreGap,
    options: resolvedOptions,
    normalizedInput: inputExtracted.normalizedStrokes,
  }

  if (!top || top.score < resolvedOptions.minScore) {
    return {
      found: false,
      reason: 'below-min-score',
      match: null,
      candidates: scored,
      diagnostics,
    }
  }

  // Неоднозначность: второй кандидат тоже выше порога и слишком близко к первому
  const ambiguous = second !== undefined
    && top.id !== targetId
    && second.score >= resolvedOptions.minScore
    && top.score - second.score < resolvedOptions.minGap

  if (ambiguous) {
    return {
      found: false,
      reason: 'ambiguous',
      match: null,
      candidates: scored,
      diagnostics,
    }
  }

  return {
    found: true,
    reason: 'matched',
    match: top,
    candidates: scored,
    diagnostics,
  }
}
