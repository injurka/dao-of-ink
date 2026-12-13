import type { CharacterData } from '../types'
import rostersData from './json/chapter-rosters.json'

export interface ChapterLessonData {
  /** Игровой день, в который знак входит в оборот. */
  day: number
  /** ID знаков урока. Не больше maxNewPerDay на день. */
  characters: string[]
  /** Свиток, который открывается вместе с уроком. */
  scrollId?: string
  /** Формула, которую приносит монах в этот день. */
  formulaId?: string
  /** В этот день приходит странствующий монах. */
  merchant?: boolean
}

export interface ChapterRosterData {
  chapter: number
  title: string
  fromDay: number
  toDay: number
  /** Жёсткий лимит новых знаков в день. */
  maxNewPerDay: number
  /** Сколько гостей приходит к прилавку в день главы. */
  visitorsPerDay: number
  /** Потолок полосы HSK для знаков главы. */
  maxHskLevel: number
  /** Дни визита монаха; null — каждый день главы. */
  merchantDays: number[] | null
  lessons: ChapterLessonData[]
}

function validate(rosters: readonly ChapterRosterData[]): ChapterRosterData[] {
  const seen = new Map<string, number>()

  for (const roster of rosters) {
    if (!Number.isSafeInteger(roster.chapter) || roster.chapter < 1)
      throw new Error(`Chapter roster: invalid chapter ${roster.chapter}`)

    if (roster.fromDay > roster.toDay)
      throw new Error(`Chapter ${roster.chapter}: fromDay > toDay`)

    let previousDay = roster.fromDay - 1

    for (const lesson of roster.lessons) {
      if (!Number.isSafeInteger(lesson.day) || lesson.day < roster.fromDay || lesson.day > roster.toDay)
        throw new Error(`Chapter ${roster.chapter}: lesson day ${lesson.day} outside ${roster.fromDay}–${roster.toDay}`)

      if (lesson.day < previousDay)
        throw new Error(`Chapter ${roster.chapter}: lessons are not sorted by day`)

      if (lesson.characters.length > roster.maxNewPerDay)
        throw new Error(`Chapter ${roster.chapter}: day ${lesson.day} exceeds ${roster.maxNewPerDay} new signs`)

      for (const id of lesson.characters) {
        const owner = seen.get(id)

        if (owner !== undefined && owner !== roster.chapter)
          throw new Error(`Character ${id} appears in chapters ${owner} and ${roster.chapter}`)

        seen.set(id, roster.chapter)
      }

      previousDay = lesson.day
    }
  }

  return [...rosters].sort((a, b) => a.fromDay - b.fromDay)
}

export const chapterRosters: readonly ChapterRosterData[] = validate(rostersData as ChapterRosterData[])

export function getChapterRoster(day: number): ChapterRosterData | undefined {
  return chapterRosters.find(roster => day >= roster.fromDay && day <= roster.toDay)
}

/** Глава, к которой относится день; после последней ростерной главы — последняя. */
export function getChapterNumber(day: number): number {
  return getChapterRoster(day)?.chapter ?? chapterRosters[chapterRosters.length - 1]?.chapter ?? 1
}

export function getChapterByNumber(chapter: number): ChapterRosterData | undefined {
  return chapterRosters.find(roster => roster.chapter === chapter)
}

/** Урок конкретного дня, если он есть в ростере. */
export function getChapterLesson(day: number): { roster: ChapterRosterData, lesson: ChapterLessonData } | undefined {
  const roster = getChapterRoster(day)
  const lesson = roster?.lessons.find(item => item.day === day)

  return roster && lesson ? { roster, lesson } : undefined
}

/** Уроки поздних глав: календарь определяет доступный ассортимент монаха. */
export function getRosterLessonsUpToDayFrom(day: number, fromChapter: number): ChapterLessonData[] {
  return chapterRosters
    .filter(roster => roster.chapter >= fromChapter && roster.fromDay <= day)
    .flatMap(roster => roster.lessons.filter(lesson => lesson.day <= day))
}

/** Все уроки, которые должны быть открыты к указанному дню. */
export function getLessonsUpToDay(day: number): ChapterLessonData[] {
  return chapterRosters
    .filter(roster => roster.fromDay <= day)
    .flatMap(roster => roster.lessons.filter(lesson => lesson.day <= day))
}

export function getChapterCharacterIds(chapter: number): string[] {
  const roster = getChapterByNumber(chapter)

  return roster ? roster.lessons.flatMap(lesson => lesson.characters) : []
}

/** Знаки главы, чья полоса HSK выше потолка главы. Радикалы проверяет отдельный список. */
export function findRosterLevelViolations(chapter: number, catalog: readonly CharacterData[]): { id: string, char: string, hskLevel: number | null }[] {
  const roster = getChapterByNumber(chapter)
  const byId = new Map(catalog.map(character => [character.id, character]))

  if (!roster)
    return []

  return getChapterCharacterIds(chapter).flatMap((id) => {
    const character = byId.get(id)

    if (!character || character.hskLevel === null || character.hskLevel <= roster.maxHskLevel)
      return []

    return [{ id, char: character.char, hskLevel: character.hskLevel }]
  })
}
