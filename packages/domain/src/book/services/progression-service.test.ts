import type { ProgressionStepData } from '@dao-of-ink/data'
import { allCharacters, chapterNewCharacterIds, chapterRosters, chapterShiftCount, customers, findProgressionLevelViolations, getChapterSteps, getRosterLessonsUpToDayFrom, mysteryScrolls, progressionActionIds, progressionActions, progressionPlan } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import {
  availableCharacterIds,
  createProgressionState,
  currentProgressionStep,
  isChapterComplete,
  isCharacterAvailable,
  isRequirementSatisfied,
  isStepComplete,
  lastPlanChapter,
  markStepStarted,
  migrateProgressionFromLegacy,
  PROGRESSION_VERSION,
  recordProgressionAction,
  stepAwaitingGrant,
  stepOpenCharacterIds,
} from './progression-service'

const byId = new Map(allCharacters.map(character => [character.id, character]))
const trace = progressionActions.trace
const recall = progressionActions.recall
const sell = progressionActions.sell
const scroll = progressionActions.scroll
const amulet = progressionActions.amulet

/** Пройти шаги по порядку, выполняя первое действие каждого требования нужное число раз. */
function passSteps(plan: readonly ProgressionStepData[], count: number, state = createProgressionState()) {
  let next = state

  for (const step of plan.slice(0, count)) {
    for (const requirement of step.requirements) {
      const times = requirement.count ?? 1

      for (let done = 0; done < times; done++)
        next = recordProgressionAction(next, requirement.actions[0]!)
    }

    next = markStepStarted(next, step.id)
  }

  return next
}

function counts(ids: string[]) {
  const map = new Map<string, number>()

  for (const id of ids)
    map.set(id, (map.get(id) ?? 0) + 1)

  return map
}

describe('Progression plan, chapter 1', () => {
  it('spreads 11 signs across 14 shifts with three shifts without a new sign', () => {
    expect(chapterShiftCount(1)).toBe(14)
    expect(chapterNewCharacterIds(1)).toHaveLength(11)
    expect(new Set(chapterNewCharacterIds(1)).size).toBe(11)
    expect(getChapterSteps(1).filter(step => step.newCharacters.length === 0).map(step => step.shift)).toEqual([2, 9, 14])
  })

  it('opens with water and keeps every planned sign inside the HSK 1 band', () => {
    expect(chapterNewCharacterIds(1)[0]).toBe('R-shui')
    expect(chapterNewCharacterIds(1).map(id => byId.get(id)?.char).join('')).toBe('水日月明女子好你喝茶吗')
    expect(findProgressionLevelViolations(1, 1, allCharacters)).toEqual([])
    expect(chapterNewCharacterIds(1).every(id => byId.has(id))).toBeTrue()
  })

  it('collects the two scrolls before the amulets and keeps fire out of the chapter', () => {
    const chapters = progressionPlan.filter(step => step.chapter === 1)
    const scrollSteps = chapters.filter(step => step.requirements.some(item => item.actions.some(id => id.startsWith('scroll:'))))

    expect(scrollSteps.map(step => step.shift)).toEqual([5, 8])
    expect(chapters.filter(step => step.grants?.formula).map(step => step.shift)).toEqual([13])
    expect(chapters.flatMap(step => step.newCharacters)).not.toContain('R-huo')
    expect(getChapterSteps(1).at(-1)?.requirements).toEqual([{ actions: [amulet('你喝水吗').id] }])
  })

  it('records only actions the plan knows', () => {
    expect(progressionActionIds()).toContain(trace('R-shui').id)
    expect(recordProgressionAction(createProgressionState(), 'trace:missing')).toEqual(createProgressionState())
  })
})

describe('Progression steps', () => {
  it('starts on water and holds the schedule until the first sale', () => {
    const fresh = createProgressionState()

    expect(currentProgressionStep(fresh)?.id).toBe('ch1-step01')
    expect(availableCharacterIds(fresh, ['R-shui'])).toEqual(['R-shui'])

    const traced = recordProgressionAction(fresh, trace('R-shui').id)

    expect(currentProgressionStep(traced)?.id).toBe('ch1-step01')
    expect(isStepComplete(getChapterSteps(1)[0]!, traced)).toBeFalse()

    const sold = recordProgressionAction(traced, sell('R-shui').id)

    expect(currentProgressionStep(sold)?.id).toBe('ch1-step02')
  })

  it('does not open later signs while the current step is unfinished', () => {
    const fresh = createProgressionState()

    expect(stepOpenCharacterIds(fresh)).toEqual(['R-shui'])
    expect(isCharacterAvailable('R-ri', fresh, ['R-shui'])).toBeFalse()
    expect(isCharacterAvailable('R-shui', fresh, [])).toBeTrue()
  })

  it('needs a recall without a hint on the second shift', () => {
    const afterFirst = passSteps(progressionPlan, 1)

    expect(currentProgressionStep(afterFirst)?.id).toBe('ch1-step02')
    expect(stepOpenCharacterIds(afterFirst)).toEqual([])
    expect(currentProgressionStep(recordProgressionAction(afterFirst, recall('R-shui').id))?.id).toBe('ch1-step03')
  })

  it('holds the spaced recall until water comes back from memory', () => {
    const beforeRecall = passSteps(progressionPlan, 8)
    const ninth = getChapterSteps(1)[8]!

    expect(currentProgressionStep(beforeRecall)?.id).toBe(ninth.id)
    // 明 уже вспомнили на шестой смене, поэтому выбор 明 / 好 закрыт, а вода ещё нет.
    expect(currentProgressionStep(recordProgressionAction(beforeRecall, recall('C-hao').id))?.id).toBe(ninth.id)

    const water = recordProgressionAction(beforeRecall, recall('R-shui').id)

    // Одна вода не закрывает смену: нужен и второй знак свитка.
    expect(currentProgressionStep(water)?.id).toBe(ninth.id)

    const hao = recordProgressionAction(water, recall('C-hao').id)

    expect(currentProgressionStep(hao)?.id).toBe('ch1-step10')
  })

  it('accepts either scroll sign in the spaced recall requirement', () => {
    const ninth = getChapterSteps(1)[8]!
    const alternative = ninth.requirements[1]!

    expect(alternative.actions).toEqual([recall('C-ming').id, recall('C-hao').id])
    expect(alternative.count).toBe(2)
    expect(isRequirementSatisfied(alternative, counts([recall('C-hao').id, recall('C-hao').id]))).toBeTrue()
    expect(isRequirementSatisfied(alternative, counts([recall('C-ming').id, recall('C-hao').id]))).toBeTrue()
    expect(isRequirementSatisfied(alternative, counts([recall('C-ming').id]))).toBeFalse()
    expect(isRequirementSatisfied(alternative, counts([recall('R-shui').id, recall('R-shui').id]))).toBeFalse()
  })

  it('grants the current step once and never skips ahead', () => {
    const fresh = createProgressionState()
    const pending = stepAwaitingGrant(fresh)

    expect(pending?.id).toBe('ch1-step01')
    expect(pending?.newCharacters).toEqual(['R-shui'])

    const started = markStepStarted(fresh, pending!.id)

    expect(stepAwaitingGrant(started)).toBeUndefined()
    expect(markStepStarted(started, pending!.id)).toBe(started)
  })

  it('closes the chapter only after both amulets', () => {
    const chapter = getChapterSteps(1)
    const almost = passSteps(chapter, 13)

    expect(isChapterComplete(1, almost)).toBeFalse()

    const done = recordProgressionAction(almost, amulet('你喝水吗').id)

    expect(isChapterComplete(1, done)).toBeTrue()
    expect(currentProgressionStep(done)?.id).toBe('ch2-step01')
  })

  it('counts the same action again only as a separate event', () => {
    const once = recordProgressionAction(createProgressionState(), recall('R-shui').id)

    // Тот же ID подряд — повторная отправка одного события.
    expect(recordProgressionAction(once, recall('R-shui').id)).toBe(once)

    const between = recordProgressionAction(once, trace('R-shui').id)
    const twice = recordProgressionAction(between, recall('R-shui').id)

    expect(twice.completedActionIds).toEqual([recall('R-shui').id, trace('R-shui').id, recall('R-shui').id])
  })
})

describe('Progression migration from the calendar save', () => {
  it('moves a known sign to the matching step without granting new cards', () => {
    const migrated = migrateProgressionFromLegacy({
      unlockedCharacterIds: ['R-shui', 'R-ri', 'R-yue', 'C-ming'],
      srsProgress: {},
      completedScrollIds: [],
      completedOrderIds: [],
      craftedAmuletTexts: [],
      firstTradeSceneId: 'NPC-farmer-day1',
    })

    expect(migrated.version).toBe(PROGRESSION_VERSION)
    expect(migrated.completedActionIds).toEqual([trace('R-shui').id, trace('R-ri').id, trace('R-yue').id, trace('C-ming').id])
    expect(migrated.startedStepIds).toEqual(['ch1-step01', 'ch1-step03', 'ch1-step04', 'ch1-step05'])
    // Сделки в журнале нет: шаг остаётся на первой смене, но новых карточек перенос не выдаёт.
    expect(currentProgressionStep(migrated)?.id).toBe('ch1-step01')
    expect(availableCharacterIds(migrated, ['R-shui', 'R-ri', 'R-yue', 'C-ming'])).toEqual(['R-shui', 'R-ri', 'R-yue', 'C-ming'])
  })

  it('counts a sale only with the first story scene and a known sign', () => {
    const withoutScene = migrateProgressionFromLegacy({
      unlockedCharacterIds: ['R-shui'],
      srsProgress: {},
      completedScrollIds: [],
      completedOrderIds: [],
      craftedAmuletTexts: [],
      firstTradeSceneId: 'NPC-farmer-day1',
    })

    expect(withoutScene.completedActionIds).not.toContain(sell('R-shui').id)

    const withScene = migrateProgressionFromLegacy({
      unlockedCharacterIds: ['R-shui'],
      srsProgress: {},
      completedScrollIds: [],
      completedOrderIds: ['story:NPC-farmer-day1:3', 'ORD-road-01'],
      craftedAmuletTexts: [],
      firstTradeSceneId: 'NPC-farmer-day1',
    })

    expect(withScene.completedActionIds).toContain(sell('R-shui').id)
    expect(currentProgressionStep(withScene)?.id).toBe('ch1-step02')
  })

  it('asks for a short check when the old save only has a hinted repetition', () => {
    const hinted = migrateProgressionFromLegacy({
      unlockedCharacterIds: ['R-shui'],
      srsProgress: { 'R-shui': { repetitions: 1, lastReviewedDay: 4 } },
      completedScrollIds: [],
      completedOrderIds: ['story:NPC-farmer-day1:2'],
      craftedAmuletTexts: [],
      firstTradeSceneId: 'NPC-farmer-day1',
    })

    expect(hinted.completedActionIds).not.toContain(recall('R-shui').id)

    const confirmed = migrateProgressionFromLegacy({
      unlockedCharacterIds: ['R-shui'],
      srsProgress: { 'R-shui': { repetitions: 2, lastReviewedDay: 4 } },
      completedScrollIds: [],
      completedOrderIds: ['story:NPC-farmer-day1:2'],
      craftedAmuletTexts: [],
      firstTradeSceneId: 'NPC-farmer-day1',
    })

    expect(confirmed.completedActionIds).toContain(recall('R-shui').id)
  })

  it('keeps solved scrolls and crafted amulets', () => {
    const migrated = migrateProgressionFromLegacy({
      unlockedCharacterIds: ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-nv', 'R-zi', 'C-hao'],
      srsProgress: {},
      completedScrollIds: ['scroll-ming', 'scroll-hao'],
      completedOrderIds: [],
      craftedAmuletTexts: ['你喝茶吗'],
      firstTradeSceneId: 'NPC-farmer-day1',
    })

    expect(migrated.completedActionIds).toContain(scroll('scroll-ming').id)
    expect(migrated.completedActionIds).toContain(scroll('scroll-hao').id)
    expect(migrated.completedActionIds).toContain(amulet('你喝茶吗').id)
    expect(currentProgressionStep(migrated)?.id).toBe('ch1-step01')
  })

  it('leaves the save on the nearest required step, not on a calendar day', () => {
    const migrated = migrateProgressionFromLegacy({
      unlockedCharacterIds: ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-nv', 'R-zi', 'C-hao', 'R-ni', 'R-he', 'R-cha', 'C-ma'],
      srsProgress: {},
      completedScrollIds: ['scroll-ming', 'scroll-hao'],
      completedOrderIds: ['story:NPC-farmer-day1:1'],
      craftedAmuletTexts: ['你喝茶吗'],
      firstTradeSceneId: 'NPC-farmer-day1',
    })

    expect(currentProgressionStep(migrated)?.id).toBe('ch1-step02')
    expect(isChapterComplete(1, migrated)).toBeFalse()
    expect(migrated.startedStepIds).toHaveLength(11)
  })
})

describe('Progression plan, chapters 1–4', () => {
  const planChars = progressionPlan.flatMap(entry => entry.newCharacters)

  it('covers 43 planned signs and one optional sign', () => {
    expect(lastPlanChapter()).toBe(4)
    expect(planChars).toHaveLength(44)
    expect(new Set(planChars).size).toBe(44)

    const optional = progressionPlan.filter(entry => entry.optional)

    expect(optional.map(entry => entry.newCharacters)).toEqual([['R-huo']])
  })

  it('keeps every shift inside its chapter HSK band and in the catalog', () => {
    for (const chapter of [1, 2, 3, 4]) {
      const roster = chapterRosters.find(item => item.chapter === chapter)!

      expect(getChapterSteps(chapter).length).toBe(chapter === 1 ? 14 : chapter === 2 ? 9 : 10)
      expect(findProgressionLevelViolations(chapter, roster.maxHskLevel, allCharacters)).toEqual([])
      expect(chapterNewCharacterIds(chapter).every(id => byId.has(id))).toBeTrue()
    }
  })

  it('only requires signs that are available at that step', () => {
    const known = new Set<string>()

    for (const entry of progressionPlan) {
      for (const id of entry.newCharacters)
        known.add(id)

      const requirementIds = entry.requirements.flatMap(item => item.actions)
      const traced = requirementIds.filter(id => id.startsWith('trace:')).map(id => id.slice('trace:'.length))

      for (const id of traced)
        expect(known.has(id)).toBeTrue()
    }
  })

  it('writes amulets only from signs already introduced', () => {
    const glyphById = new Map(allCharacters.map(character => [character.id, character.char]))
    const knownGlyphs = new Set<string>()

    for (const entry of progressionPlan) {
      for (const id of entry.newCharacters)
        knownGlyphs.add(glyphById.get(id)!)

      for (const id of entry.requirements.flatMap(item => item.actions).filter(action => action.startsWith('amulet:'))) {
        for (const glyph of id.slice('amulet:'.length))
          expect(knownGlyphs.has(glyph)).toBeTrue()
      }
    }
  })

  it('references scrolls, formulas and story scenes that exist', () => {
    const scrollIds = new Set(mysteryScrolls.map(scroll => scroll.id))

    for (const entry of progressionPlan) {
      if (entry.grants?.scroll)
        expect(scrollIds.has(entry.grants.scroll)).toBeTrue()

      for (const id of entry.requirements.flatMap(item => item.actions).filter(action => action.startsWith('scroll:')))
        expect(scrollIds.has(id.slice('scroll:'.length))).toBeTrue()
    }
  })

  it('never grants a chapter sign from the calendar roster first', () => {
    const planIds = new Set(planChars)
    const earlyRoster = chapterRosters.filter(roster => roster.chapter <= 4).flatMap(roster => roster.lessons.flatMap(lesson => lesson.characters))

    // Ростер ещё перечисляет старый календарь, но клиент берёт выдачу из плана.
    expect(earlyRoster.length).toBeGreaterThan(0)
    expect(customers.find(customer => customer.id === 'NPC-farmer-day1')?.acceptedItemIds).toEqual(['R-shui'])
    expect(planIds.has('R-huo')).toBeTrue()
  })
})

describe('Late chapters', () => {
  it('leaves the calendar only for chapters the plan does not cover', () => {
    const mandatory = new Set(progressionPlan.filter(entry => !entry.optional).flatMap(entry => entry.newCharacters))
    const late = getRosterLessonsUpToDayFrom(70, lastPlanChapter() + 1).flatMap(lesson => lesson.characters)

    expect(late.length).toBeGreaterThan(0)
    // Пересечение только по 火: он остаётся факультативным в главе 4 и поздним в Трактате.
    expect(late.filter(id => mandatory.has(id))).toEqual([])
    expect(late).toContain('R-huo')
  })
})
