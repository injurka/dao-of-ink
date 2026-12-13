import type { CharacterData } from '../types'
import type { ProgressionStepData } from './progression-model'
import { chapterZero } from './chapters/chapter-00'
import { chapterOne } from './chapters/chapter-01'
import { chapterTwo } from './chapters/chapter-02'
import { chapterThree } from './chapters/chapter-03'
import { chapterFour } from './chapters/chapter-04'
import { chapterFive } from './chapters/chapter-05'
import { chapterSix } from './chapters/chapter-06'
import { chapterSeven } from './chapters/chapter-07'
import { chapterEight } from './chapters/chapter-08'
import { chapterNine } from './chapters/chapter-09'

export type {
  ProgressionAction,
  ProgressionActionKind,
  ProgressionRequirement,
  ProgressionSection,
  ProgressionStepData,
} from './progression-model'
export { progressionActions } from './progression-model'

function validatePlan(plan: readonly ProgressionStepData[]): readonly ProgressionStepData[] {
  const stepIds = new Set<string>()
  const actionIds = new Set<string>()

  for (const entry of plan) {
    if (stepIds.has(entry.id))
      throw new Error(`Progression: duplicate step id ${entry.id}`)

    stepIds.add(entry.id)

    if (!Number.isSafeInteger(entry.chapter) || !Number.isSafeInteger(entry.shift) || entry.shift < 1)
      throw new Error(`Progression: invalid position for ${entry.id}`)

    if (entry.requirements.length === 0)
      throw new Error(`Progression: step ${entry.id} has no requirements`)

    for (const item of entry.requirements) {
      if (item.actions.length === 0)
        throw new Error(`Progression: empty requirement in ${entry.id}`)

      if (item.count !== undefined && (!Number.isSafeInteger(item.count) || item.count < 1))
        throw new Error(`Progression: invalid requirement count in ${entry.id}`)

      for (const id of item.actions) {
        if (!/^[a-z]+:.+$/.test(id))
          throw new Error(`Progression: malformed action id ${id} in ${entry.id}`)

        actionIds.add(id)
      }
    }
  }

  const chapters = [...new Set(plan.map(entry => entry.chapter))]

  for (const chapter of chapters) {
    const shifts = plan.filter(entry => entry.chapter === chapter).map(entry => entry.shift)

    if (shifts.some((shift, index) => shift !== index + 1))
      throw new Error(`Progression: chapter ${chapter} shifts are not contiguous`)
  }

  return [...plan]
}

/** План шагов. Проверяется при загрузке: дубли, разрывы в нумерации и пустые требования падают сразу. */
export const progressionPlan: readonly ProgressionStepData[] = validatePlan([
  ...chapterZero,
  ...chapterOne,
  ...chapterTwo,
  ...chapterThree,
  ...chapterFour,
  ...chapterFive,
  ...chapterSix,
  ...chapterSeven,
  ...chapterEight,
  ...chapterNine,
])

/** Все действия, которые план вообще умеет засчитывать. */
export function progressionActionIds(plan: readonly ProgressionStepData[] = progressionPlan): string[] {
  return [...new Set(plan.flatMap(entry => entry.requirements.flatMap(item => item.actions)))]
}

export function getChapterSteps(chapter: number, plan: readonly ProgressionStepData[] = progressionPlan): ProgressionStepData[] {
  return plan.filter(entry => entry.chapter === chapter).sort((a, b) => a.shift - b.shift)
}

/** Смены главы: минимум смен первого прохождения. */
export function chapterShiftCount(chapter: number, plan: readonly ProgressionStepData[] = progressionPlan): number {
  return getChapterSteps(chapter, plan).length
}

/** Новые знаки главы в порядке появления. */
export function chapterNewCharacterIds(chapter: number, plan: readonly ProgressionStepData[] = progressionPlan): string[] {
  return getChapterSteps(chapter, plan).flatMap(entry => entry.newCharacters)
}

/** Шаги, чьи знаки выше полосы главы: проверка уровня для отчёта и тестов. */
export function findProgressionLevelViolations(
  chapter: number,
  maxHskLevel: number,
  catalog: readonly CharacterData[],
  plan: readonly ProgressionStepData[] = progressionPlan,
): { id: string, char: string, hskLevel: number | null }[] {
  const byId = new Map(catalog.map(character => [character.id, character]))

  return chapterNewCharacterIds(chapter, plan).flatMap((id) => {
    const character = byId.get(id)

    if (!character || character.hskLevel === null || character.hskLevel === 0 || character.hskLevel <= maxHskLevel)
      return []

    return [{ id, char: character.char, hskLevel: character.hskLevel }]
  })
}
