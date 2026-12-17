/**
 * Аудит доступности знаков: проверяет, что каждый знак, требуемый сюжетной
 * репликой, имеет источник получения к моменту сцены.
 *
 * Запуск: bun run audit:pacing (из packages/data)
 * По умолчанию печатает отчёт, а с флагом --fail-on-errors падает при
 * нарушениях. Дополнительная практика (optional-study) нарушением не считается.
 */
import type { ChapterRosterData, CharacterData, CustomerData, MerchantOfferData, MysteryScrollData, ProgressionStepData } from '../src/index'
import { allCharacters, chapterNewCharacterIds, chapterRosters, chapterShiftCount, customers, findProgressionLevelViolations, getChapterSteps, initialInventory, merchantOffers, mysteryScrolls, progressionPlan } from '../src/index'

export interface PacingSource {
  label: string
  /** Игровой день, с которого знак доступен. */
  day: number
}

export interface PacingUse {
  glyph: string
  day: number | null
  scene: string
}

export interface PacingGap {
  glyph: string
  uses: PacingUse[]
  earliest: number | null
  kind: 'story' | 'practice'
  classification: 'story' | 'practice' | 'optional-study'
  channel: string
  hskLevel: number | null
  translation: string
}

export interface PacingError {
  kind: 'story' | 'practice' | 'plan'
  message: string
}

export interface PacingChapterScene {
  id: string
  chapter: number
  scene: number
  day: number
  target: string
  late: string[]
}

export interface PacingChapterStat {
  chapter: number
  shifts: number
  ids: string[]
  glyphs: string
  empty: number[]
  roster: ChapterRosterData | undefined
  violations: { id: string, char: string, hskLevel: number | null }[]
  missing: string[]
  repeats: number
}

export interface PacingReport {
  sourceCounts: {
    initialInventory: number
    rosters: number
    scrolls: number
    offers: number
  }
  obtainable: string[]
  hskHistogram: Map<string, number>
  glyphs: string[]
  unreachable: PacingGap[]
  storyGaps: PacingGap[]
  practiceGaps: PacingGap[]
  optionalStudy: PacingGap[]
  unbackedPractice: PacingGap[]
  chapterScenes: PacingChapterScene[]
  brokenChapters: number[]
  chapterStats: PacingChapterStat[]
  planScenes: number
  planGaps: string[]
  errors: PacingError[]
}

export interface PacingAuditInput {
  characters?: readonly CharacterData[]
  chapterRosters?: readonly ChapterRosterData[]
  mysteryScrolls?: readonly MysteryScrollData[]
  merchantOffers?: readonly MerchantOfferData[]
  customers?: readonly CustomerData[]
  initialInventory?: { quantities: Record<string, number> }
  progressionPlan?: readonly ProgressionStepData[]
}

interface PacingContext {
  characters: readonly CharacterData[]
  byId: ReadonlyMap<string, CharacterData>
  byGlyph: ReadonlyMap<string, CharacterData>
  rosters: readonly ChapterRosterData[]
  scrolls: readonly MysteryScrollData[]
  offers: readonly MerchantOfferData[]
  customers: readonly CustomerData[]
  inventory: { quantities: Record<string, number> }
  plan: readonly ProgressionStepData[]
}

/** Каналы получения знака с указанием дня доступности. Письмо источником не считается. */
function acquisitionSources(context: PacingContext): Map<string, PacingSource[]> {
  const sources = new Map<string, PacingSource[]>()

  const add = (characterId: string, source: PacingSource) => {
    const glyph = context.byId.get(characterId)?.char

    if (!glyph)
      return

    sources.set(glyph, [...(sources.get(glyph) ?? []), source])
  }

  for (const id of Object.keys(context.inventory.quantities))
    add(id, { label: 'initial-inventory', day: 1 })

  for (const roster of context.rosters) {
    for (const lesson of roster.lessons) {
      for (const id of lesson.characters)
        add(id, { label: `lesson:глава ${roster.chapter}, день ${lesson.day}`, day: lesson.day })
    }
  }

  for (const scroll of context.scrolls) {
    const fromDay = context.rosters.find(roster => roster.chapter === scroll.chapter)?.fromDay ?? 1
    add(scroll.targetCharacterId, { label: `scroll:${scroll.id}`, day: fromDay })
  }

  for (const offer of context.offers) {
    const fromDay = context.rosters.find(roster => roster.chapter === offer.chapter)?.fromDay ?? 1

    for (const item of offer.items ?? [])
      add(item.characterId, { label: `merchant:${offer.id}`, day: fromDay })
  }

  return sources
}

/**
 * Самостоятельный курс открывается по главе, а не по календарному дню.
 * Архив HSK 4–9 доступен после кампании. Эти каналы не гарантируют наличие знака в сюжетной сцене.
 */
function independentStudySource(character: CharacterData | undefined): string | null {
  const level = character?.hskLevel

  if (level === 1 || level === 2 || level === 3)
    return `том HSK ${level}, с главы ${[2, 4, 7][level - 1]}`

  return level && level >= 4 && level <= 9 ? 'Великий Архив после кампании' : null
}

function gapKind(storyDay: number | null): 'story' | 'practice' {
  return storyDay !== null ? 'story' : 'practice'
}

/** Чистый расчёт аудита: принимает данные, чтобы негативные ветки можно было проверить фикстурами. */
export function auditPacing(input: PacingAuditInput = {}): PacingReport {
  const characters = input.characters ?? allCharacters
  const context: PacingContext = {
    characters,
    byId: new Map(characters.map(character => [character.id, character])),
    byGlyph: new Map(characters.map(character => [character.char, character])),
    rosters: input.chapterRosters ?? chapterRosters,
    scrolls: input.mysteryScrolls ?? mysteryScrolls,
    offers: input.merchantOffers ?? merchantOffers,
    customers: input.customers ?? customers,
    inventory: input.initialInventory ?? initialInventory,
    plan: input.progressionPlan ?? progressionPlan,
  }
  const sources = acquisitionSources(context)
  const obtainable = new Set(sources.keys())

  /** Самый ранний день, когда знак можно получить. */
  const earliestDay = (glyph: string): number | null => {
    const list = sources.get(glyph)

    return list && list.length > 0 ? Math.min(...list.map(source => source.day)) : null
  }

  const requiredByScene = new Map<string, PacingUse[]>()

  for (const customer of context.customers) {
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
  const unreachable: PacingGap[] = glyphs.flatMap((glyph) => {
    const uses = requiredByScene.get(glyph) ?? []
    const earliest = earliestDay(glyph)
    const storyUses = uses.filter(use => use.day !== null)
    const lateStoryUses = storyUses.filter(use => earliest === null || use.day! < earliest)

    if (earliest !== null && lateStoryUses.length === 0)
      return []

    const kind = gapKind(storyUses.length > 0 ? storyUses[0]!.day : null)
    const info = context.byGlyph.get(glyph)
    const studySource = independentStudySource(info)
    const channel = sources.get(glyph)?.[0]?.label ?? studySource ?? 'нет'

    return [{
      glyph,
      uses,
      earliest,
      kind,
      classification: kind === 'practice' && studySource ? 'optional-study' : kind,
      channel,
      hskLevel: info?.hskLevel ?? null,
      translation: info?.translation ?? '',
    }]
  })

  const storyGaps = unreachable.filter(gap => gap.kind === 'story')
  const practiceGaps = unreachable.filter(gap => gap.kind === 'practice')
  const optionalStudy = practiceGaps.filter(gap => gap.classification === 'optional-study')
  const unbackedPractice = practiceGaps.filter(gap => gap.classification === 'practice')

  const hskHistogram = new Map<string, number>()

  for (const glyph of obtainable) {
    const level = context.byGlyph.get(glyph)?.hskLevel ?? null
    const key = level === null ? 'нет HSK' : `HSK ${level}`

    hskHistogram.set(key, (hskHistogram.get(key) ?? 0) + 1)
  }

  const chapterScenes: PacingChapterScene[] = []
  const brokenChapters = new Set<number>()

  for (const customer of context.customers) {
    if (!customer.campaign || !customer.studyLine)
      continue

    const line = customer.studyLine
    const chapter = customer.campaign.chapter
    const day = customer.campaign.minDay
    const late = [...line.target].filter((glyph) => {
      const earliest = earliestDay(glyph)

      return earliest === null || earliest > day
    })

    if (late.length > 0)
      brokenChapters.add(chapter)

    chapterScenes.push({
      id: customer.id,
      chapter,
      scene: customer.campaign.scene,
      day,
      target: line.target,
      late,
    })
  }

  const chapters = [...new Set(context.plan.map(entry => entry.chapter))].sort((a, b) => a - b)
  const chapterStats: PacingChapterStat[] = chapters.map((chapter) => {
    const roster = context.rosters.find(item => item.chapter === chapter)
    const ids = chapterNewCharacterIds(chapter, context.plan)
    const empty = getChapterSteps(chapter, context.plan)
      .filter(entry => entry.newCharacters.length === 0)
      .map(entry => entry.shift)
    const violations = findProgressionLevelViolations(
      chapter,
      roster?.maxHskLevel ?? 1,
      context.characters,
      context.plan,
    )

    return {
      chapter,
      shifts: chapterShiftCount(chapter, context.plan),
      ids,
      glyphs: ids.map(id => context.byId.get(id)?.char ?? `?${id}`).join(''),
      empty,
      roster,
      violations,
      missing: ids.filter(id => !context.byId.has(id)),
      repeats: ids.length - new Set(ids).size,
    }
  })

  // Проверяем знаки первых глав по главе, поздних — по шагу конкретной встречи.
  const firstGlyphStep = new Map<string, { chapter: number, index: number }>()
  const visitStep = new Map<string, number>()

  for (const [index, entry] of context.plan.entries()) {
    for (const action of entry.requirements.flatMap(requirement => requirement.actions)) {
      if (action.startsWith('visit:'))
        visitStep.set(action.slice('visit:'.length), index)
    }

    for (const id of entry.newCharacters) {
      const glyph = context.byId.get(id)?.char

      if (glyph && !firstGlyphStep.has(glyph))
        firstGlyphStep.set(glyph, { chapter: entry.chapter, index })
    }
  }

  const planScenes = context.customers.filter(customer => customer.campaign && customer.studyLine && customer.campaign.chapter <= 9)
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

  const errors: PacingError[] = [
    ...storyGaps.map((gap) => {
      const use = gap.uses.find(item => item.day !== null && (gap.earliest === null || item.day < gap.earliest))
        ?? gap.uses.find(item => item.day !== null)
      const day = use?.day

      return {
        kind: 'story' as const,
        message: `${gap.glyph} (${use?.scene ?? 'сцена'}): сюжетная сцена${day === undefined ? '' : ` дня ${day}`} требует знак раньше источника (${gap.earliest === null ? 'источника нет' : `доступен с дня ${gap.earliest}`})`,
      }
    }),
    ...unbackedPractice.map(gap => ({
      kind: 'practice' as const,
      message: `${gap.glyph} (${gap.uses[0]?.scene ?? 'практика'}): знак требуется в практике, но не имеет указанного источника`,
    })),
    ...planGaps.map(message => ({ kind: 'plan' as const, message })),
  ]

  return {
    sourceCounts: {
      initialInventory: Object.keys(context.inventory.quantities).length,
      rosters: context.rosters.length,
      scrolls: context.scrolls.length,
      offers: context.offers.length,
    },
    obtainable: [...obtainable].sort(),
    hskHistogram,
    glyphs,
    unreachable,
    storyGaps,
    practiceGaps,
    optionalStudy,
    unbackedPractice,
    chapterScenes,
    brokenChapters: [...brokenChapters].sort((a, b) => a - b),
    chapterStats,
    planScenes: planScenes.length,
    planGaps,
    errors,
  }
}

/** Печатает отчёт в прежнем человекочитаемом формате. */
export function printPacingReport(report: PacingReport): void {
  console.log('=== Источники получения знаков ===')
  console.log(`Каналов: стартовый запас, ${report.sourceCounts.rosters} глав-ростеров, ${report.sourceCounts.scrolls} свитков, ${report.sourceCounts.offers} офферов монаха`)
  console.log(`Знаков с календарными/каталожными источниками: ${report.obtainable.length} (без самостоятельного курса HSK)`)

  console.log('\n=== Уровни достижимого пула ===')

  for (const [level, count] of [...report.hskHistogram.entries()].sort())
    console.log(`  ${level}: ${count}`)

  console.log(`\n=== Требуется сценами: ${report.glyphs.length} знаков ===`)

  for (const gap of report.unreachable) {
    const firstDay = gap.uses.map(use => use.day).filter((day): day is number => day !== null).sort((a, b) => a - b)[0]
    const where = firstDay === undefined ? gap.uses[0]?.scene ?? '—' : `день ${firstDay}`

    console.log(`  [${gap.classification}] ${gap.glyph}  HSK ${gap.hskLevel ?? '—'}  ${gap.translation}  | ${where}  | источник: ${gap.channel}`)
  }

  console.log('\n=== Сводка по главам (сюжетные реплики) ===')

  for (const scene of report.chapterScenes) {
    console.log(`  Глава ${scene.chapter}.${scene.scene} (день ${scene.day}): ${scene.target} — ${scene.late.length === 0 ? 'ок' : `недоступно: ${scene.late.join(' ')}`}`)
  }

  console.log(`\nСюжет: ${report.brokenChapters.length === 0 ? `все ${report.chapterScenes.length} сцен обеспечены` : `разрывы в главах ${report.brokenChapters.join(', ')}`} (${report.storyGaps.length} нарушений).`)
  console.log(`Дополнительная практика: ${report.optionalStudy.length} знаков доступны через самостоятельный курс/архив HSK; ${report.unbackedPractice.length} без указанного источника. До изучения скрыты фильтром.`)

  /**
   * План учебных шагов проверяется отдельно от календаря: он описывает целевой сценарий
   * из `docs/detailed/01 pacing and chapters.md`. Ростер нужен для календарных проверок.
   */
  console.log('\n=== План учебных шагов ===')

  for (const stat of report.chapterStats) {
    console.log(`  Глава ${stat.chapter}: ${stat.shifts} смен, ${stat.ids.length} новых знаков (${stat.glyphs}), без новых знаков: ${stat.empty.join(', ') || '—'}`)
    console.log(`    Ростер дней: ${stat.roster ? `${stat.roster.fromDay}–${stat.roster.toDay}, ${stat.roster.lessons.flatMap(lesson => lesson.characters).length} знаков` : 'нет'}`)
    console.log(`    Полоса HSK: ${stat.violations.length === 0 ? 'в пределах' : stat.violations.map(item => `${item.char} ${item.hskLevel}`).join(', ')}`)
    console.log(`    Каталог: ${stat.missing.length === 0 ? 'все знаки есть' : `нет ${stat.missing.join(', ')}`}${stat.repeats > 0 ? `, повторов ${stat.repeats}` : ''}`)
  }

  console.log(`\n=== Сцены глав 1–9 против плана: ${report.planScenes} проверено ===`)

  for (const gap of report.planGaps)
    console.log(`  ${gap}`)

  console.log(report.planGaps.length === 0 ? '  все сцены обеспечены шагами' : `  разрывов: ${report.planGaps.length}`)
}

/** Код выхода CLI: нарушения важны только при явном --fail-on-errors. */
export function pacingExitCode(report: PacingReport, failOnErrors: boolean): number {
  return failOnErrors && report.errors.length > 0 ? 1 : 0
}

interface RuntimeProcess {
  argv: string[]
  exit: (code?: number) => never
}

const runtimeProcess = (globalThis as unknown as { process?: RuntimeProcess }).process
const invokedDirectly = Boolean(runtimeProcess?.argv?.[1]?.endsWith('audit-pacing.ts'))

if (invokedDirectly && runtimeProcess) {
  const report = auditPacing()
  const failOnErrors = runtimeProcess.argv.slice(2).includes('--fail-on-errors')

  printPacingReport(report)

  if (pacingExitCode(report, failOnErrors) !== 0) {
    console.error(`\nНарушения pacing (${report.errors.length}):`)

    for (const error of report.errors)
      console.error(`  [${error.kind}] ${error.message}`)

    runtimeProcess.exit(1)
  }
}
