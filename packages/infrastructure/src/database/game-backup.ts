import type { GameState } from './dao-database'
import { passTrials } from '@dao-of-ink/domain'

type Snapshot = Omit<GameState, 'id' | 'revision'>
type Row = Record<string, unknown>

function object(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

function rows(value: unknown, valid: (row: Row) => boolean) {
  return Array.isArray(value) && value.every(row => object(row) && valid(row))
}

function counts(value: unknown) {
  return object(value) && Object.values(value).every(count)
}

function visitor(entry: Row) {
  switch (entry.type) {
    case 'customer': {
      const guest = entry.customer

      return object(guest) && typeof guest.id === 'string' && typeof guest.name === 'string'
        && strings(guest.acceptedItemIds) && strings(guest.requiredMeaningTags)
        && object(guest.reward) && count(guest.reward.copper) && count(guest.reward.reputation)
    }
    case 'merchant': return object(entry.merchant) && typeof entry.merchant.id === 'string' && strings(entry.merchant.offerIds)
    case 'exam': return object(entry.exam) && strings(entry.exam.targetCharacterIds) && entry.exam.targetCharacterIds.length > 0
    case 'urgent': return object(entry.order) && typeof entry.order.targetCharacterId === 'string' && count(entry.order.timeLimitSeconds)
    case 'inspection': {
      const item = entry.inspection

      return object(item) && (item.mode === 'lookalike'
        ? strings(item.presentedChars) && strings(item.correctionChoices)
        : item.mode === 'scrambled-amulet' && strings(item.correctChars) && strings(item.scrambledChars) && Array.isArray(item.swapIndices))
    }
    default: return false
  }
}

function validShift(shift: unknown, day: unknown) {
  if (shift == null)
    return true

  if (!object(shift) || shift.day !== day || !Array.isArray(shift.visitors) || !rows(shift.visitors, visitor)
    || !count(shift.visitorIndex) || shift.visitorIndex > shift.visitors.length || !counts(shift.boughtToday)) {
    return false
  }

  if ((shift.closed !== undefined && typeof shift.closed !== 'boolean')
    || (shift.completedAtMs != null && !count(shift.completedAtMs))) {
    return false
  }

  const stats = shift.dayStats

  return object(stats) && ['servedCount', 'perfectCount', 'dismissedCount', 'copperEarned', 'copperSpent'].every(key => count(stats[key]))
    && Number.isSafeInteger(stats.reputationEarned) && rows(stats.dealsLog, row => count(row.id) && typeof row.label === 'string'
      && typeof row.timestamp === 'string' && Number.isSafeInteger(row.copperDelta)
      && Number.isSafeInteger(row.reputationDelta) && (row.kind === 'sale' || row.kind === 'merchant'))
}

function phrase(row: Row) {
  return strings(row.characterIds) && ['formulaId', 'text', 'formulaTitle', 'translation', 'pinyin'].every(key => typeof row[key] === 'string')
}

function validHistory(history: unknown) {
  return history === undefined || (object(history) && count(history.attempts) && count(history.correct)
    && history.correct <= history.attempts && rows(history.mistakes, item =>
    (item.kind === 'writing' || item.kind === 'char' || item.kind === 'word') && typeof item.id === 'string'
    && count(item.misses) && item.misses > 0 && count(item.day)))
}

function validCards(input: unknown, writing = false) {
  return object(input) && Object.entries(input).every(([id, card]) => {
    if (!object(card) || !count(card.dueDay) || (card.dueAtMs !== undefined && !Number.isFinite(card.dueAtMs))
      || (card.lastReviewedAtMs !== undefined && !Number.isFinite(card.lastReviewedAtMs))) {
      return false
    }

    const hasMemory = object(card.memory) && Number.isFinite(card.memory.stability) && Number.isFinite(card.memory.difficulty)

    if (!writing)
      return hasMemory && count(card.lastReviewedDay)

    return (card.memory === undefined || hasMemory) && card.characterId === id && count(card.intervalDays)
      && count(card.repetitions) && count(card.lapses) && (card.lastReviewedDay === null || count(card.lastReviewedDay))
  })
}

function validSnapshot(s: unknown): s is Snapshot {
  if (!object(s) || !count(s.day) || s.day < 1 || !count(s.ink) || !count(s.inkCapacity) || s.ink > s.inkCapacity
    || !count(s.coins) || !count(s.reputation) || !count(s.writingHearts) || !counts(s.quantities)
    || !object(s.progression) || !strings(s.progression.completedActionIds) || !strings(s.progression.startedStepIds)
    || (s.progression.passAnswers !== undefined && (!count(s.progression.passAnswers) || s.progression.passAnswers > passTrials.length))
    || !object(s.shopTraffic) || !count(s.shopTraffic.customerTarget) || !(s.shopTraffic.trend === 0 || s.shopTraffic.trend === 1 || s.shopTraffic.trend === -1)) {
    return false
  }

  if (!['discoveredScreens', 'seenHints', 'completedOrderIds', 'unlockedCharacters', 'dailyStudyCharacterIds', 'ownedScrollIds', 'completedScrollIds', 'revealedScrollMapIds', 'ownedFormulaIds'].every(key => strings(s[key]))) {
    return false
  }

  if (!validCards(s.srsProgress, true) || !validCards(s.meaningReviewProgress) || !validCards(s.wordReviewProgress))
    return false

  return validShift(s.shopShift, s.day) && validHistory(s.studyHistory)
    && typeof s.tutorialStep === 'string' && ['write', 'scroll', 'sell', 'done'].includes(s.tutorialStep)
    && counts(s.meaningReviewDays) && counts(s.wordReviewDays)
    && Array.isArray(s.passedExamDays) && s.passedExamDays.every(count)
    && (s.masterSealDay === null || count(s.masterSealDay))
    && rows(s.craftedAmulets, row => phrase(row) && typeof row.id === 'string' && count(row.baseValueCopper))
    && rows(s.phraseJournal, row => phrase(row) && counts(row.sourceCounts) && count(row.times) && count(row.firstDay)
      && count(row.lastDay) && (row.source === 'lesson' || row.source === 'free'))
    && object(s.customerMemories) && rows(Object.values(s.customerMemories), item => count(item.visitsServed) && typeof item.customerName === 'string')
    && object(s.completedScrollSolutions) && rows(Object.values(s.completedScrollSolutions), item =>
    rows(item.nodes, node => typeof node.id === 'string' && Number.isFinite(node.q) && Number.isFinite(node.r))
    && rows(item.connections, edge => typeof edge.id === 'string' && typeof edge.active === 'boolean'
      && [edge.q1, edge.q2, edge.r1, edge.r2].every(Number.isFinite)) && Number.isFinite(item.radius) && Number.isFinite(item.hexSize))
}

export function exportGame(state: Snapshot) {
  return JSON.stringify({ format: 'dao-of-ink', version: 1, state })
}

export function parseBackup(text: string): Snapshot {
  const data: unknown = JSON.parse(text, (key, value: unknown) => {
    if (['__proto__', 'constructor', 'prototype'].includes(key))
      throw new Error('Недопустимый ключ')

    return value
  })

  if (!object(data) || data.format !== 'dao-of-ink' || data.version !== 1 || !validSnapshot(data.state))
    throw new Error('Повреждённая или несовместимая копия')

  return data.state
}

export function validateSlot(state: GameState) {
  if (!validSnapshot(state) || (state.revision !== undefined && !count(state.revision)))
    throw new Error('Повреждённое сохранение')
}
