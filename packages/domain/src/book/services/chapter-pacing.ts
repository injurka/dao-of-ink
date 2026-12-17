import type { CharacterData, CustomerData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data/characters'
import { chapterRosters, getChapterLesson, getChapterNumber, getChapterRoster, getLessonsUpToDay } from '@dao-of-ink/data/curriculum'
import { constructions as SPELL_FORMULAS } from '@dao-of-ink/data/grammar'
import { canBuildRequestedPhrase } from '../../grammar/services/phrase-request'

export interface ChapterGate {
  chapter: number
  title: string
  fromDay: number
  toDay: number
  visitorsPerDay: number
  maxNewPerDay: number
  maxHskLevel: number
}

const catalogById = new Map(allCharacters.map(character => [character.id, character]))
const catalogByGlyph = new Map(allCharacters.map(character => [character.char, character]))

/** Глава, к которой относится игровой день (после последней — последняя). */
export function chapterOfDay(day: number): number {
  return getChapterNumber(day)
}

export function chapterGate(day: number): ChapterGate | undefined {
  const roster = getChapterRoster(day)

  if (!roster)
    return undefined

  return {
    chapter: roster.chapter,
    title: roster.title,
    fromDay: roster.fromDay,
    toDay: roster.toDay,
    visitorsPerDay: roster.visitorsPerDay,
    maxNewPerDay: roster.maxNewPerDay,
    maxHskLevel: roster.maxHskLevel,
  }
}

/** ID знаков, которые уроки открыли к этому дню. */
export function scheduledCharacterIds(day: number): string[] {
  return getLessonsUpToDay(day).flatMap(lesson => lesson.characters)
}

/** Знаки сегодняшнего урока — их и стоит прописывать в первую очередь. */
export function todayLessonCharacterIds(day: number): string[] {
  return getChapterLesson(day)?.lesson.characters ?? []
}

export function chapterCharacterIds(chapter: number): string[] {
  const roster = chapterRosters.find(item => item.chapter === chapter)

  return roster ? roster.lessons.flatMap(lesson => lesson.characters) : []
}

/** Входит ли знак в программу главы (а не просто существует в каталоге). */
export function isChapterCharacter(id: string, chapter: number): boolean {
  return chapterCharacterIds(chapter).includes(id)
}

/** Может ли глава требовать этот знак: он в программе и не выше потолка полосы. */
export function canChapterRequire(id: string, chapter: number): boolean {
  const roster = chapterRosters.find(item => item.chapter === chapter)
  const character = catalogById.get(id)

  if (!roster || !character || !isChapterCharacter(id, chapter))
    return false

  if (character.hskLevel === null || character.hskLevel === 0)
    return true

  return character.hskLevel <= roster.maxHskLevel
}

/** Знак уже должен быть открыт к этому дню по расписанию уроков. */
export function isCharacterScheduledBy(id: string, day: number): boolean {
  return scheduledCharacterIds(day).includes(id)
}

export interface AvailabilityInput {
  unlockedCharacterIds: readonly string[]
  ownedFormulaIds: readonly string[]
}

function glyphToId(glyph: string): string | undefined {
  return catalogByGlyph.get(glyph)?.id
}

/**
 * Гость дня должен быть обслуживаемым: игра не показывает просьбу о знаке,
 * которого у игрока нет и который нельзя получить в этот день.
 */
export function canCustomerSpawn(customer: CustomerData, input: AvailabilityInput): boolean {
  const unlocked = new Set(input.unlockedCharacterIds)
  const formulas = new Set(input.ownedFormulaIds)

  if (customer.requestKind === 'amulet') {
    if (input.ownedFormulaIds.length === 0)
      return false

    if (customer.requiredFormulaId && !formulas.has(customer.requiredFormulaId))
      return false
  }

  if (customer.studyLine) {
    const glyphIds = [...customer.studyLine.target].map(glyphToId)

    if (glyphIds.some(id => !id))
      return false

    if (customer.requestKind === 'amulet')
      return glyphIds.every(id => unlocked.has(id!))

    const [targetId] = glyphIds

    return Boolean(targetId && unlocked.has(targetId))
  }

  if (customer.requestKind === 'amulet') {
    const request = customer.phraseRequest

    if (request) {
      return SPELL_FORMULAS.some(formula => formulas.has(formula.id)
        && (!customer.requiredFormulaId || customer.requiredFormulaId === formula.id)
        && canBuildRequestedPhrase(request, formula, input.unlockedCharacterIds))
    }

    const required = customer.requiredCharacterIds ?? []

    return required.length === 0 || required.some(id => unlocked.has(id))
  }

  return customer.acceptedItemIds.some(id => unlocked.has(id))
}

export interface ChapterPacingViolation {
  kind: 'too-many-new' | 'level-cap' | 'unknown-character'
  chapter: number
  detail: string
}

/** Проверка ростера: бюджет дня, потолок полосы и существование знаков. */
export function validateChapterRosters(catalog: readonly CharacterData[] = allCharacters): ChapterPacingViolation[] {
  const byId = new Map(catalog.map(character => [character.id, character]))
  const violations: ChapterPacingViolation[] = []

  for (const roster of chapterRosters) {
    for (const lesson of roster.lessons) {
      if (lesson.characters.length > roster.maxNewPerDay)
        violations.push({ kind: 'too-many-new', chapter: roster.chapter, detail: `день ${lesson.day}: ${lesson.characters.length} знаков` })

      for (const id of lesson.characters) {
        const character = byId.get(id)

        if (!character) {
          violations.push({ kind: 'unknown-character', chapter: roster.chapter, detail: id })

          continue
        }

        if (character.hskLevel !== null && character.hskLevel !== 0 && character.hskLevel > roster.maxHskLevel)
          violations.push({ kind: 'level-cap', chapter: roster.chapter, detail: `${character.char} — полоса ${character.hskLevel}` })
      }
    }
  }

  return violations
}
