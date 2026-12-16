import type { CharacterData, MysteryScrollData, RadicalGroupData } from '@dao-of-ink/data'
import type { SrsProgressMap } from '../../writing/services/srs-service'
import type { TreatiseBranchProgress, TreatiseCharacterSlot, TreatiseOverview, TreatiseTierProgress } from '../entities/treatise'
import { radicalGroups } from '@dao-of-ink/data/book'
import { allCharacters } from '@dao-of-ink/data/characters'
import { mysteryScrolls } from '@dao-of-ink/data/scrolls'
import { getSrsMasteryLabel, isSrsDue, isSrsMastered } from '../../writing/services/srs-service'
import { getTierStep } from '../value-objects/character-levels'

export interface BuildTreatiseInput {
  unlockedCharacters: readonly string[]
  srsProgress: Readonly<SrsProgressMap>
  completedScrollIds: readonly string[]
  currentDay: number
  nowMs?: number
  /** Знаки с эталонными штрихами: только они ждут повторения. Без списка прописываемыми считаются все. */
  writableCharacterIds?: readonly string[]
  catalog?: readonly CharacterData[]
  groups?: readonly RadicalGroupData[]
  scrolls?: readonly MysteryScrollData[]
}

interface SlotSummary {
  totalCount: number
  unlockedCount: number
  masteredCount: number
  dueCount: number
  restoredCount: number
  progress: number
}

export function summarizeTreatiseSlots(slots: readonly TreatiseCharacterSlot[]): SlotSummary {
  const unlockedCount = slots.filter(slot => slot.isUnlocked).length

  return {
    totalCount: slots.length,
    unlockedCount,
    masteredCount: slots.filter(slot => slot.isMastered).length,
    dueCount: slots.filter(slot => slot.isDueForReview).length,
    restoredCount: slots.filter(slot => slot.restoringScroll !== null).length,
    progress: slots.length > 0 ? unlockedCount / slots.length : 0,
  }
}

/**
 * Вычисляет структуру прогресса «Утраченного Небесного Трактата»:
 * заполнение ветвей, ступени постижения по tier и общие счётчики.
 */
export function buildTreatiseOverview(input: BuildTreatiseInput): TreatiseOverview {
  const catalog = input.catalog ?? allCharacters
  const groups = input.groups ?? radicalGroups
  const scrolls = input.scrolls ?? mysteryScrolls
  const safeDay = Math.max(1, Math.floor(input.currentDay))

  const unlockedSet = new Set(input.unlockedCharacters)
  const writableSet = input.writableCharacterIds ? new Set(input.writableCharacterIds) : null
  const completedScrollSet = new Set(input.completedScrollIds)
  const scrollByTarget = new Map<string, MysteryScrollData>()

  for (const scroll of scrolls) {
    if (completedScrollSet.has(scroll.id) && !scrollByTarget.has(scroll.targetCharacterId))
      scrollByTarget.set(scroll.targetCharacterId, scroll)
  }

  const slotsById = new Map<string, TreatiseCharacterSlot>()

  for (const character of catalog) {
    const isUnlocked = unlockedSet.has(character.id)
    const isWritable = writableSet ? writableSet.has(character.id) : true
    const card = input.srsProgress[character.id]

    slotsById.set(character.id, {
      character,
      isUnlocked,
      isMastered: isSrsMastered(card),
      isDueForReview: isUnlocked && isWritable && isSrsDue(card, safeDay, input.nowMs),
      isWritable,
      masteryLabel: getSrsMasteryLabel(card),
      restoringScroll: scrollByTarget.get(character.id) ?? null,
    })
  }

  const branches: TreatiseBranchProgress[] = groups.map((group) => {
    const slots = catalog
      .filter(character => character.themeGroupId === group.id)
      .sort((a, b) => a.tier - b.tier || a.strokeCount - b.strokeCount)
      .map(character => slotsById.get(character.id)!)

    const summary = summarizeTreatiseSlots(slots)

    return {
      group,
      slots,
      ...summary,
      isRestored: summary.totalCount > 0 && summary.unlockedCount === summary.totalCount,
    }
  })

  const steps: TreatiseTierProgress[] = [...new Set(catalog.map(character => character.tier))]
    .sort((a, b) => a - b)
    .map((tier) => {
      const summary = summarizeTreatiseSlots(catalog
        .filter(character => character.tier === tier)
        .map(character => slotsById.get(character.id)!))

      return { step: getTierStep(tier), ...summary }
    })

  const summary = summarizeTreatiseSlots([...slotsById.values()])

  return {
    totalCharacters: summary.totalCount,
    unlockedCount: summary.unlockedCount,
    masteredCount: summary.masteredCount,
    dueCount: summary.dueCount,
    restoredCount: summary.restoredCount,
    completedScrollsCount: scrolls.filter(scroll => completedScrollSet.has(scroll.id)).length,
    totalScrollsCount: scrolls.length,
    overallProgress: summary.progress,
    branches,
    steps,
  }
}
