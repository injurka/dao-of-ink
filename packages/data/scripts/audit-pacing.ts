/**
 * Аудит доступности знаков: проверяет, что каждый знак, требуемый сюжетной
 * репликой, имеет источник получения к моменту сцены.
 *
 * Запуск: bun run audit:pacing (из packages/data)
 * Это отчёт, а не тест: он не падает, а печатает список разрывов.
 */
import { allCharacters, chapterNewCharacterIds, chapterRosters, chapterShiftCount, customers, findProgressionLevelViolations, getChapterSteps, initialInventory, merchantOffers, mysteryScrolls, progressionPlan } from '../src/index'

interface Source {
  label: string
  /** Игровой день, с которого знак доступен. */
  day: number
}

const byId = new Map(allCharacters.map(character => [character.id, character]))
const byGlyph = new Map(allCharacters.map(character => [character.char, character]))

/** Каналы получения знака с указанием дня доступности. Письмо источником не считается. */
function acquisitionSources(): Map<string, Source[]> {
  const sources = new Map<string, Source[]>()

  const add = (characterId: string, source: Source) => {
    const glyph = byId.get(characterId)?.char

    if (!glyph)
      return

    sources.set(glyph, [...(sources.get(glyph) ?? []), source])
  }

  for (const id of Object.keys(initialInventory.quantities))
    add(id, { label: 'initial-inventory', day: 1 })

  for (const roster of chapterRosters) {
    for (const lesson of roster.lessons) {
      for (const id of lesson.characters)
        add(id, { label: `lesson:глава ${roster.chapter}, день ${lesson.day}`, day: lesson.day })
    }
  }

  for (const scroll of mysteryScrolls) {
    const fromDay = chapterRosters.find(roster => roster.chapter === scroll.chapter)?.fromDay ?? 1
    add(scroll.targetCharacterId, { label: `scroll:${scroll.id}`, day: fromDay })
  }

  for (const offer of merchantOffers) {
    const fromDay = chapterRosters.find(roster => roster.chapter === offer.chapter)?.fromDay ?? 1

    for (const item of offer.items ?? [])
      add(item.characterId, { label: `merchant:${offer.id}`, day: fromDay })
  }

  return sources
}

const sources = acquisitionSources()
const obtainable = new Set(sources.keys())

/** Самый ранний день, когда знак можно получить. */
function earliestDay(glyph: string): number | null {
  const list = sources.get(glyph)

  return list && list.length > 0 ? Math.min(...list.map(source => source.day)) : null
}

const requiredByScene = new Map<string, { glyph: string, day: number | null, scene: string }[]>()

for (const customer of customers) {
  const line = customer.studyLine

  if (!line)
    continue

  for (const glyph of line.target) {
    requiredByScene.set(glyph, [...(requiredByScene.get(glyph) ?? []), {
      glyph,
      day: customer.campaign?.minDay ?? null,
      scene: customer.id,
    }])
  }
}

const glyphs = [...requiredByScene.keys()].sort()

type GapKind = 'story' | 'practice'

/**
 * Самостоятельный курс открывается по главе, а не по календарному дню.
 * Архив HSK 4–9 доступен после кампании. Эти каналы не гарантируют наличие знака в сюжетной сцене.
 */
function independentStudySource(glyph: string): string | null {
  const level = byGlyph.get(glyph)?.hskLevel

  if (level === 1 || level === 2 || level === 3)
    return `том HSK ${level}, с главы ${[2, 4, 7][level - 1]}`

  return level && level >= 4 && level <= 9 ? 'Великий Архив после кампании' : null
}

function gapKind(storyDay: number | null): GapKind {
  return storyDay !== null ? 'story' : 'practice'
}

const unreachable = glyphs.flatMap((glyph) => {
  const uses = requiredByScene.get(glyph) ?? []
  const earliest = earliestDay(glyph)
  const storyUse = uses.find(use => use.day !== null)
  const lateStory = storyUse !== undefined && storyUse.day !== null && (earliest === null || storyUse.day < earliest)

  if (earliest !== null && !lateStory && uses.every(use => use.day === null || use.day >= earliest))
    return []

  if (earliest !== null && !lateStory)
    return []

  return [{ glyph, uses, earliest, kind: gapKind(storyUse?.day ?? null) }]
})

const hskHistogram = new Map<string, number>()

for (const glyph of obtainable) {
  const level = byGlyph.get(glyph)?.hskLevel ?? null
  const key = level === null ? 'нет HSK' : `HSK ${level}`
  hskHistogram.set(key, (hskHistogram.get(key) ?? 0) + 1)
}

console.log('=== Источники получения знаков ===')
console.log(`Каналов: стартовый запас, ${chapterRosters.length} глав-ростеров, ${mysteryScrolls.length} свитков, ${merchantOffers.length} офферов монаха`)
console.log(`Знаков с календарными/каталожными источниками: ${obtainable.size} (без самостоятельного курса HSK)`)

console.log('\n=== Уровни достижимого пула ===')

for (const [level, count] of [...hskHistogram.entries()].sort())
  console.log(`  ${level}: ${count}`)

console.log(`\n=== Требуется сценами: ${glyphs.length} знаков ===`)

const byKind = (kind: GapKind) => unreachable.filter(gap => gap.kind === kind)

for (const gap of unreachable) {
  const info = byGlyph.get(gap.glyph)
  const firstDay = gap.uses.map(use => use.day).filter((day): day is number => day !== null).sort((a, b) => a - b)[0]
  const where = firstDay === undefined ? gap.uses[0]?.scene ?? '—' : `день ${firstDay}`

  const channel = sources.get(gap.glyph)?.[0]?.label ?? independentStudySource(gap.glyph) ?? 'нет'
  const kind = gap.kind === 'practice' && independentStudySource(gap.glyph) ? 'optional-study' : gap.kind

  console.log(`  [${kind}] ${gap.glyph}  HSK ${info?.hskLevel ?? '—'}  ${info?.translation ?? ''}  | ${where}  | источник: ${channel}`)
}

console.log('\n=== Сводка по главам (сюжетные реплики) ===')

const chapterScenes = customers.filter(customer => customer.campaign && customer.studyLine)
const brokenChapters = new Set<number>()

for (const customer of chapterScenes) {
  const line = customer.studyLine!
  const chapter = customer.campaign!.chapter
  const day = customer.campaign!.minDay
  const late = [...line.target].filter((glyph) => {
    const earliest = earliestDay(glyph)

    return earliest === null || earliest > day
  })

  if (late.length > 0)
    brokenChapters.add(chapter)

  console.log(`  Глава ${chapter}.${customer.campaign!.scene} (день ${day}): ${line.target} — ${late.length === 0 ? 'ок' : `недоступно: ${late.join(' ')}`}`)
}

const storyGaps = byKind('story')

console.log(`\nСюжет: ${brokenChapters.size === 0 ? `все ${chapterScenes.length} сцен обеспечены` : `разрывы в главах ${[...brokenChapters].sort((a, b) => a - b).join(', ')}`} (${storyGaps.length} нарушений).`)
const practiceGaps = byKind('practice')
const optionalStudy = practiceGaps.filter(gap => independentStudySource(gap.glyph))
console.log(`Дополнительная практика: ${optionalStudy.length} знаков доступны через самостоятельный курс/архив HSK; ${practiceGaps.length - optionalStudy.length} без указанного источника. До изучения скрыты фильтром.`)

/**
 * План учебных шагов проверяется отдельно от календаря: он описывает целевой сценарий
 * из `docs/detailed/01 pacing and chapters.md`. Ростер нужен для календарных проверок.
 */
console.log('\n=== План учебных шагов ===')

for (const chapter of [...new Set(progressionPlan.map(entry => entry.chapter))].sort((a, b) => a - b)) {
  const roster = chapterRosters.find(item => item.chapter === chapter)
  const ids = chapterNewCharacterIds(chapter)
  const glyphs = ids.map(id => byId.get(id)?.char ?? `?${id}`).join('')
  const empty = getChapterSteps(chapter).filter(entry => entry.newCharacters.length === 0).map(entry => entry.shift)
  const violations = findProgressionLevelViolations(chapter, roster?.maxHskLevel ?? 1, allCharacters)
  const missing = ids.filter(id => !byId.has(id))
  const repeats = ids.length - new Set(ids).size

  console.log(`  Глава ${chapter}: ${chapterShiftCount(chapter)} смен, ${ids.length} новых знаков (${glyphs}), без новых знаков: ${empty.join(', ') || '—'}`)
  console.log(`    Ростер дней: ${roster ? `${roster.fromDay}–${roster.toDay}, ${roster.lessons.flatMap(lesson => lesson.characters).length} знаков` : 'нет'}`)
  console.log(`    Полоса HSK: ${violations.length === 0 ? 'в пределах' : violations.map(item => `${item.char} ${item.hskLevel}`).join(', ')}`)
  console.log(`    Каталог: ${missing.length === 0 ? 'все знаки есть' : `нет ${missing.join(', ')}`}${repeats > 0 ? `, повторов ${repeats}` : ''}`)
}

// Проверяем знаки первых глав по главе, поздних — по шагу конкретной встречи.
const firstGlyphStep = new Map<string, { chapter: number, index: number }>()
const visitStep = new Map<string, number>()

for (const [index, entry] of progressionPlan.entries()) {
  for (const action of entry.requirements.flatMap(requirement => requirement.actions)) {
    if (action.startsWith('visit:'))
      visitStep.set(action.slice('visit:'.length), index)
  }

  for (const id of entry.newCharacters) {
    const glyph = byId.get(id)?.char

    if (glyph && !firstGlyphStep.has(glyph))
      firstGlyphStep.set(glyph, { chapter: entry.chapter, index })
  }
}

const planScenes = customers.filter(customer => customer.campaign && customer.studyLine && customer.campaign.chapter <= 9)
const planGaps: string[] = []

for (const customer of planScenes) {
  const line = customer.studyLine!
  const chapter = customer.campaign!.chapter
  const visit = visitStep.get(customer.id)

  if (chapter >= 5 && visit === undefined)
    planGaps.push(`глава ${chapter}.${customer.campaign!.scene}: нет шага встречи ${customer.id}`)

  const late = [...line.target].filter((glyph) => {
    const planned = firstGlyphStep.get(glyph)

    return !planned || planned.chapter > chapter || (visit !== undefined && planned.index >= visit)
  })

  if (late.length > 0)
    planGaps.push(`глава ${chapter}.${customer.campaign!.scene}: ${line.target} — не хватает ${late.join(' ')}`)
}

console.log(`\n=== Сцены глав 1–9 против плана: ${planScenes.length} проверено ===`)

for (const gap of planGaps)
  console.log(`  ${gap}`)

console.log(planGaps.length === 0 ? '  все сцены обеспечены шагами' : `  разрывов: ${planGaps.length}`)
