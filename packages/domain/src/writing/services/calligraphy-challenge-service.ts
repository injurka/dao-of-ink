import type { CharacterData, CharacterStrokesData } from '@dao-of-ink/data'
import type { DrawnStroke } from '../value-objects/stroke-point'
import type { RecognitionCandidate, StrokeFeatures } from './character-recognizer'
import { extractStrokeFeatures, mediansToScreenStrokes } from './character-recognizer'

export const MASTER_SEAL_BONUS_MULTIPLIER = 1.25
export const MASTER_SEAL_BONUS_PERCENT = 25
export const CALLIGRAPHY_EXAM_REWARD = { rewardCopper: 12, rewardReputation: 2 } as const

export interface StrictCalligraphyOptions {
  /** Минимальный общий балл (0..1) для сдачи экзамена. */
  minScore: number
  /** Максимальная допустимая дистанция направления для отдельной черты. */
  maxDirectionDistance: number
}

export const DEFAULT_STRICT_CALLIGRAPHY_OPTIONS: Readonly<StrictCalligraphyOptions> = {
  minScore: 0.62,
  maxDirectionDistance: 0.55,
}

export interface StrictCalligraphyEvaluation {
  passed: boolean
  score: number
  orderAccuracy: number
  directionAccuracy: number
  strokeCountMatched: boolean
  expectedStrokeCount: number
  actualStrokeCount: number
  /** 1-based индексы черт, проведённых в неверном порядке. */
  wrongOrderStrokeIndices: number[]
  /** 1-based индексы черт, проведённых в обратном направлении. */
  reversedStrokeIndices: number[]
  feedback: string
}

export interface UrgentCourierOrder {
  id: string
  courierName: string
  courierRole: string
  dialogue: string
  targetCharacterId: string
  targetChar: string
  targetPinyin: string
  targetTranslation: string
  timeLimitSeconds: number
  baseCopper: number
  copperReward: number
  reputationReward: number
}

export interface UrgentOrderAttemptInput {
  order: UrgentCourierOrder
  recognizedCharacterId: string | null
  elapsedSeconds: number
  timedOut?: boolean
}

export interface UrgentOrderAttemptResult {
  status: 'success' | 'timeout' | 'blot'
  passed: boolean
  blot: boolean
  copperReward: number
  reputationReward: number
  dialogue: string
}

export interface CalligraphyExamVisitor {
  id: string
  examinerName: string
  examinerRole: string
  dialogue: string
  targetCharacterIds: string[]
  rewardCopper: number
  rewardReputation: number
  sealBonusPercent: number
  bonusScrollId?: string
}

const DIRECTION_BUCKETS = 8

function pointDistance(a: { x: number, y: number }, b: { x: number, y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function l1Distance(a: readonly number[], b: readonly number[]): number {
  let sum = 0

  for (let i = 0; i < a.length; i++)
    sum += Math.abs((a[i] ?? 0) - (b[i] ?? 0))

  return sum
}

function rotateHistogram(hist: readonly number[], shift: number): number[] {
  return hist.map((_, i) => hist[(i + shift) % hist.length] ?? 0)
}

/** Строгая дистанция между штрихами с учётом точного направления (без разворота). */
function directedStrokeDistance(a: StrokeFeatures, b: StrokeFeatures): { total: number, direction: number, reversedDirection: number, forwardEndpoints: number, reversedEndpoints: number } {
  const direction = l1Distance(a.directions, b.directions) / 2
  const reversedDirection = l1Distance(rotateHistogram(a.directions, DIRECTION_BUCKETS / 2), b.directions) / 2
  const center = pointDistance(a.center, b.center)
  const forwardEndpoints = (pointDistance(a.start, b.start) + pointDistance(a.end, b.end)) / 2
  const reversedEndpoints = (pointDistance(a.start, b.end) + pointDistance(a.end, b.start)) / 2
  const length = Math.abs(a.relativeLength - b.relativeLength)

  const total = 0.4 * direction + 0.2 * center + 0.25 * forwardEndpoints + 0.15 * length

  return {
    total,
    direction,
    reversedDirection,
    forwardEndpoints,
    reversedEndpoints,
  }
}

function undirectedStrokeDistance(a: StrokeFeatures, b: StrokeFeatures): number {
  const halfTurn = DIRECTION_BUCKETS / 2
  const direction = Math.min(l1Distance(a.directions, b.directions), l1Distance(rotateHistogram(a.directions, halfTurn), b.directions)) / 2
  const center = pointDistance(a.center, b.center)
  const endpoints = Math.min((pointDistance(a.start, b.start) + pointDistance(a.end, b.end)) / 2, (pointDistance(a.start, b.end) + pointDistance(a.end, b.start)) / 2)
  const length = Math.abs(a.relativeLength - b.relativeLength)

  return 0.4 * direction + 0.2 * center + 0.2 * endpoints + 0.2 * length
}

/**
 * Строгая проверка каллиграфии для «Экзамена каллиграфа»:
 * проверяет точное количество черт, последовательный порядок (1-к-1) и направление каждой черты.
 */
export function evaluateStrictCalligraphy(strokes: DrawnStroke[], target: RecognitionCandidate, options: Partial<StrictCalligraphyOptions> = {}): StrictCalligraphyEvaluation {
  const resolved: StrictCalligraphyOptions = { ...DEFAULT_STRICT_CALLIGRAPHY_OPTIONS, ...options }
  const drawable = strokes.filter(s => s.length > 0)
  const expectedCount = target.medians.length
  const actualCount = drawable.length

  if (actualCount !== expectedCount) {
    return {
      passed: false,
      score: 0,
      orderAccuracy: 0,
      directionAccuracy: 0,
      strokeCountMatched: false,
      expectedStrokeCount: expectedCount,
      actualStrokeCount: actualCount,
      wrongOrderStrokeIndices: [],
      reversedStrokeIndices: [],
      feedback: `Нужно ровно ${expectedCount} черт, а выведено ${actualCount}. Наставник требует точности.`,
    }
  }

  const inputFeatures = extractStrokeFeatures(drawable).features
  const referenceFeatures = extractStrokeFeatures(mediansToScreenStrokes(target.medians)).features

  const wrongOrderStrokeIndices: number[] = []
  const reversedStrokeIndices: number[] = []
  let totalDistance = 0
  let correctOrderCount = 0
  let correctDirectionCount = 0

  for (let i = 0; i < expectedCount; i++) {
    const inputStroke = inputFeatures[i]!
    const expectedRef = referenceFeatures[i]!
    const strict = directedStrokeDistance(inputStroke, expectedRef)
    const ownUndirected = undirectedStrokeDistance(inputStroke, expectedRef)

    // Проверяем, подходит ли эта черта гораздо лучше другой позиции в эталоне (нарушен порядок)
    let bestRefIndex = i
    let bestUndirected = ownUndirected

    for (let j = 0; j < expectedCount; j++) {
      const dist = undirectedStrokeDistance(inputStroke, referenceFeatures[j]!)

      if (dist < bestUndirected) {
        bestUndirected = dist
        bestRefIndex = j
      }
    }

    const isWrongOrder = bestRefIndex !== i && ownUndirected - bestUndirected > 0.14

    if (isWrongOrder)
      wrongOrderStrokeIndices.push(i + 1)
    else
      correctOrderCount += 1

    // Проверяем направление (если перевёрнутая черта заметно ближе, чем прямая)
    const isReversed = !isWrongOrder && (
      (strict.direction > resolved.maxDirectionDistance && strict.reversedDirection + 0.18 < strict.direction)
      || (strict.forwardEndpoints > 0.25 && strict.reversedEndpoints + 0.18 < strict.forwardEndpoints)
    )

    if (isReversed)
      reversedStrokeIndices.push(i + 1)
    else
      correctDirectionCount += 1

    totalDistance += strict.total
  }

  const avgDistance = expectedCount > 0 ? totalDistance / expectedCount : 1
  const score = Math.max(0, Math.min(1, 1 - avgDistance))
  const orderAccuracy = expectedCount > 0 ? correctOrderCount / expectedCount : 0
  const directionAccuracy = expectedCount > 0 ? correctDirectionCount / expectedCount : 0

  const passed = score >= resolved.minScore
    && wrongOrderStrokeIndices.length === 0
    && reversedStrokeIndices.length === 0

  let feedback: string

  if (passed) {
    feedback = `Безупречное движение кисти! Порядок и направление всех ${expectedCount} черт верны (${Math.round(score * 100)}%).`
  }
  else if (wrongOrderStrokeIndices.length > 0) {
    feedback = `Нарушен порядок черт (черта №${wrongOrderStrokeIndices.join(', ')}). Наставник следит за каждой последовательностью.`
  }
  else if (reversedStrokeIndices.length > 0) {
    feedback = `Черта №${reversedStrokeIndices.join(', ')} проведена в обратном направлении. Ведите кисть сверху вниз и слева направо.`
  }
  else {
    feedback = `Силуэт знака «${target.char}» не дотянул до эталона (${Math.round(score * 100)}%). Попробуйте вывести черты увереннее.`
  }

  return {
    passed,
    score,
    orderAccuracy,
    directionAccuracy,
    strokeCountMatched: true,
    expectedStrokeCount: expectedCount,
    actualStrokeCount: actualCount,
    wrongOrderStrokeIndices,
    reversedStrokeIndices,
    feedback,
  }
}

function deterministicUnit(seed: number): number {
  let a = (seed | 0) + 0x6D2B79F5
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  a = t ^ (t >>> 14)

  return (a >>> 0) / 4294967296
}

/**
 * Экзамен гильдии каллиграфов проходит раз в 3 дня начиная с 4-го дня.
 */
export function isCalligraphyExamDay(day: number): boolean {
  const safeDay = Math.floor(day)

  return safeDay >= 4 && (safeDay - 4) % 3 === 0
}

/**
 * Срочный гонец под дождём появляется раз в 3 дня (в дни 2, 5, 8, 11...),
 * не пересекаясь с днём экзамена каллиграфа.
 */
export function isUrgentCourierDay(day: number): boolean {
  const safeDay = Math.floor(day)

  return safeDay >= 2 && !isCalligraphyExamDay(safeDay) && (safeDay - 2) % 3 === 0
}

/**
 * Формирует срочный заказ «Спешка vs. Качество» (гонец под дождём).
 */
export function getUrgentCourierReward(strokeCount: number): Pick<UrgentCourierOrder, 'baseCopper' | 'copperReward' | 'reputationReward'> {
  const baseCopper = 9 + Math.min(6, strokeCount)

  return { baseCopper, copperReward: baseCopper * 2, reputationReward: 2 }
}

export function buildUrgentCourierOrder(
  day: number,
  unlockedIds: readonly string[],
  catalog: readonly CharacterData[],
  strokesCatalog: readonly CharacterStrokesData[],
): UrgentCourierOrder | null {
  const writableSet = new Set(strokesCatalog.map(s => s.id))
  const byId = new Map(catalog.map(c => [c.id, c]))
  const eligible = [...new Set(unlockedIds)]
    .filter(id => writableSet.has(id))
    .map(id => byId.get(id))
    .filter((c): c is CharacterData => c !== undefined && Boolean(c.translation.trim()))

  if (eligible.length === 0)
    return null

  const preferred = eligible.filter(c => c.strokeCount >= 3 && c.strokeCount <= 10)
  const pool = preferred.length > 0 ? preferred : eligible
  const pickIndex = Math.floor(deterministicUnit(day * 4099 + 17) * pool.length)
  const target = pool[pickIndex]!
  const timeLimitSeconds = Math.min(12, Math.max(8, 7 + Math.floor(target.strokeCount * 0.6)))

  return {
    id: `urgent-courier-day-${day}-${target.id}`,
    courierName: 'Гонец под дождём',
    courierRole: 'Срочная депеша с перевала',
    dialogue: `Ливень смывает чернила! Мне срочно нужен знак «${target.translation}» прямо из-под кисти — напиши по памяти за ${timeLimitSeconds} сек. без единой ошибки! Заплачу вдвое.`,
    targetCharacterId: target.id,
    targetChar: target.char,
    targetPinyin: target.pinyin,
    targetTranslation: target.translation,
    timeLimitSeconds,
    ...getUrgentCourierReward(target.strokeCount),
  }
}

export function evaluateUrgentOrderAttempt(input: UrgentOrderAttemptInput): UrgentOrderAttemptResult {
  const { order, recognizedCharacterId, elapsedSeconds, timedOut } = input

  if (timedOut || elapsedSeconds > order.timeLimitSeconds) {
    return {
      status: 'timeout',
      passed: false,
      blot: true,
      copperReward: 0,
      reputationReward: -1,
      dialogue: 'Время вышло — песочные часы опустели, и гонец умчался под проливной дождь без таблички.',
    }
  }

  if (recognizedCharacterId !== order.targetCharacterId) {
    return {
      status: 'blot',
      passed: false,
      blot: true,
      copperReward: 0,
      reputationReward: -1,
      dialogue: `Рука дрогнула в спешке — по рисовой бумаге расползлась клякса! Нужен был знак «${order.targetChar}».`,
    }
  }

  return {
    status: 'success',
    passed: true,
    blot: false,
    copperReward: order.copperReward,
    reputationReward: order.reputationReward,
    dialogue: `Молниеносная и чистая кисть! Знак «${order.targetChar}» готов в срок — гонец оставил двойную плату.`,
  }
}

/**
 * Формирует визит Наставника гильдии каллиграфов для строгого экзамена по порядку и направлению черт.
 */
export function buildCalligraphyExam(
  day: number,
  unlockedIds: readonly string[],
  catalog: readonly CharacterData[],
  strokesCatalog: readonly CharacterStrokesData[],
  unownedScrollIds: readonly string[] = [],
): CalligraphyExamVisitor | null {
  const writableSet = new Set(strokesCatalog.map(s => s.id))
  const byId = new Map(catalog.map(c => [c.id, c]))
  const eligible = [...new Set(unlockedIds)]
    .filter(id => writableSet.has(id))
    .map(id => byId.get(id))
    .filter((c): c is CharacterData => c !== undefined && c.strokeCount >= 2 && c.strokeCount <= 10)

  if (eligible.length === 0)
    return null

  const sorted = [...eligible].sort((a, b) => a.id.localeCompare(b.id))
  const firstIdx = Math.floor(deterministicUnit(day * 6173 + 29) * sorted.length)
  const first = sorted[firstIdx]!
  const targets = [first.id]

  if (sorted.length >= 2) {
    const remaining = sorted.filter(c => c.id !== first.id)
    const secondIdx = Math.floor(deterministicUnit(day * 8191 + 43) * remaining.length)
    targets.push(remaining[secondIdx]!.id)
  }

  const bonusScrollId = unownedScrollIds.length > 0
    ? unownedScrollIds[Math.floor(deterministicUnit(day * 3119 + 5) * unownedScrollIds.length)]
    : undefined

  return {
    id: `calligraphy-exam-day-${day}`,
    examinerName: 'Наставник Цзинь',
    examinerRole: 'Инспектор гильдии каллиграфов',
    dialogue: `Я пришёл проверить чистоту твоей кисти. Выведи ${targets.length === 2 ? 'два знака' : 'знак'} в безупречном порядке и направлении черт — и получишь Красную Печать Мастера (+${MASTER_SEAL_BONUS_PERCENT}% к цене всех сделок и амулетов до конца дня).`,
    targetCharacterIds: targets,
    ...CALLIGRAPHY_EXAM_REWARD,
    sealBonusPercent: MASTER_SEAL_BONUS_PERCENT,
    bonusScrollId,
  }
}

export function applyMasterSealBonus(copper: number, hasMasterSeal: boolean): number {
  if (!hasMasterSeal || copper <= 0)
    return copper

  return Math.round(copper * MASTER_SEAL_BONUS_MULTIPLIER)
}
