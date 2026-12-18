import type { ProgressionStepData } from '@dao-of-ink/data'
import type { CraftedAmulet } from '../../grammar/entities/amulet'
import { allCharacters, chapterNewCharacterIds, chapterRosters, chapterShiftCount, customers, findProgressionLevelViolations, getChapterSteps, getRosterLessonsUpToDayFrom, mysteryScrolls, progressionActionIds, progressionActions, progressionPlan } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { campaignCompletionId } from '../../economy/services/campaign-service'
import { evaluateCustomerAmuletOffer, evaluateCustomerOffer, generateDailyVisitors } from '../../economy/services/trade-service'
import { createCraftedAmulet, validateAmuletSentence } from '../../grammar/services/grammar-service'
import { getChapterZeroStage } from './chapter-zero-service'
import {
  availableCharacterIds,
  completedChapterProgression,
  createProgressionState,
  currentProgressionStep,
  getCharacterLessonOfferIds,
  getProgressionVisitorId,
  isCampaignComplete,
  isChapterComplete,
  isCharacterAvailable,
  isRequirementSatisfied,
  lastPlanChapter,
  markStepStarted,
  migrateProgressionFromLegacy,
  openProgressionSections,
  PROGRESSION_VERSION,
  recordProgressionAction,
  restoreEarlyAmuletActions,
  restoreLateCampaignActions,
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
  it('spreads six new signs across the chapter and retains the previous writing check for 你', () => {
    expect(chapterShiftCount(1)).toBe(11)
    expect(chapterNewCharacterIds(1)).toHaveLength(6)
    expect(new Set(chapterNewCharacterIds(1)).size).toBe(6)
    expect(getChapterSteps(1).filter(step => step.newCharacters.length === 0).map(step => step.shift)).toEqual([1, 2, 6, 7, 11])
  })

  it('opens new signs with 女 and keeps every planned sign inside the HSK 1 band', () => {
    expect(chapterNewCharacterIds(1)[0]).toBe('R-nv')
    expect(chapterNewCharacterIds(1).map(id => byId.get(id)?.char).join('')).toBe('女子好喝茶吗')
    expect(findProgressionLevelViolations(1, 1, allCharacters)).toEqual([])
    expect(chapterNewCharacterIds(1).every(id => byId.has(id))).toBeTrue()
  })

  it('collects the second scroll before the amulets and keeps fire out of the chapter', () => {
    const chapters = progressionPlan.filter(step => step.chapter === 1)
    const scrollSteps = chapters.filter(step => step.requirements.some(item => item.actions.some(id => id.startsWith('scroll:'))))

    expect(scrollSteps.map(step => step.shift)).toEqual([5])
    expect(chapters.filter(step => step.grants?.formula).map(step => step.shift)).toEqual([10])
    expect(chapters.flatMap(step => step.newCharacters)).not.toContain('R-huo')
    expect(getChapterSteps(1).at(-1)?.requirements).toEqual([{ actions: [amulet('你喝茶吗').id] }])
  })

  it('records only actions the plan knows', () => {
    expect(progressionActionIds()).toContain(trace('R-shui').id)
    expect(recordProgressionAction(createProgressionState(), 'trace:missing')).toEqual(createProgressionState())
  })
})

describe('Progression steps', () => {
  const chapterZero = getChapterSteps(0)

  it('keeps chapter zero active through the first phrase', () => {
    const fresh = createProgressionState()

    expect(currentProgressionStep(fresh)?.id).toBe('ch0-step01')
    expect(availableCharacterIds(fresh, [])).toEqual(['R-shui'])

    const traced = recordProgressionAction(fresh, trace('R-shui').id)
    const sold = recordProgressionAction(traced, sell('R-shui').id)

    expect(currentProgressionStep(traced)?.id).toBe('ch0-step01')
    expect(currentProgressionStep(sold)?.id).toBe('ch0-step01')
    expect(stepOpenCharacterIds(sold)).toEqual(['R-ri'])

    const sun = recordProgressionAction(sold, progressionActions.lesson('R-ri').id)

    expect(currentProgressionStep(sun)?.id).toBe('ch0-step02')
    expect(isChapterComplete(0, sun)).toBeFalse()
    const book = recordProgressionAction(sun, progressionActions.guide('book-water').id)

    expect(currentProgressionStep(book)?.id).toBe('ch0-step03')
    expect(getProgressionVisitorId(currentProgressionStep(book))).toBe('NPC-farmer-day2-sun')

    const secondSale = recordProgressionAction(book, progressionActions.visit('NPC-farmer-day2-sun').id)

    expect(stepOpenCharacterIds(secondSale)).toEqual(['R-yue'])

    const moon = recordProgressionAction(secondSale, progressionActions.lesson('R-yue').id)
    const written = recordProgressionAction(moon, trace('R-yue').id)

    expect(currentProgressionStep(moon)?.id).toBe('ch0-step04')
    expect(currentProgressionStep(written)?.id).toBe('ch0-step05')
    expect(currentProgressionStep(written)?.grants).toMatchObject({ scroll: 'scroll-ming', scrollSource: 'merchant' })
    const light = recordProgressionAction(written, scroll('scroll-ming').id)
    const subject = recordProgressionAction(light, trace('R-ni').id)
    const verb = recordProgressionAction(subject, trace('R-mai').id)
    expect(currentProgressionStep(light)?.id).toBe('ch0-step06')
    expect(currentProgressionStep(subject)?.id).toBe('ch0-step07')
    expect(currentProgressionStep(verb)?.id).toBe('ch0-step08')
    expect(stepOpenCharacterIds(subject)).toEqual(['R-mai'])
    expect(currentProgressionStep(recordProgressionAction(verb, amulet('你买水').id))?.id).toBe('ch1-step01')
  })

  it('offers the first formula only with the full set of tablets', () => {
    const progression = passSteps(chapterZero, 7)
    const facts = {
      step: currentProgressionStep(progression),
      progression,
      day: 2,
      seenHints: [],
      unlockedCharacters: ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-ni', 'R-mai'],
      ownedScrollIds: ['scroll-ming'],
      ownsSvo: false,
      waterTablets: 0,
    }

    expect(getChapterZeroStage({ ...facts, hasSvoTablets: false })).toBe('svo-preparation')
    expect(getChapterZeroStage({ ...facts, hasSvoTablets: true })).toBe('svo-purchase')
    expect(getChapterZeroStage({ ...facts, hasSvoTablets: true, ownsSvo: true })).toBe('svo-assembly')
  })

  it('does not open later signs while the current step is unfinished', () => {
    const fresh = createProgressionState()

    expect(stepOpenCharacterIds(fresh)).toEqual(['R-shui'])
    expect(isCharacterAvailable('R-ri', fresh, ['R-shui'])).toBeFalse()
    expect(isCharacterAvailable('R-shui', fresh, [])).toBeTrue()
  })

  it('needs a recall without a hint on the first shift of chapter one', () => {
    const afterFirst = passSteps(chapterZero, chapterZero.length)

    expect(currentProgressionStep(afterFirst)?.id).toBe('ch1-step01')
    expect(stepOpenCharacterIds(afterFirst)).toEqual([])
    expect(currentProgressionStep(recordProgressionAction(afterFirst, recall('R-shui').id))?.id).toBe('ch1-step02')
  })

  it('holds the spaced recall until water comes back from memory', () => {
    const beforeRecall = passSteps(progressionPlan, chapterZero.length + 5)
    const review = getChapterSteps(1)[5]!

    expect(currentProgressionStep(beforeRecall)?.id).toBe(review.id)
    expect(currentProgressionStep(recordProgressionAction(beforeRecall, recall('C-hao').id))?.id).toBe(review.id)

    const water = recordProgressionAction(beforeRecall, recall('R-shui').id)

    // Одна вода не закрывает смену: нужен и второй знак свитка.
    expect(currentProgressionStep(water)?.id).toBe(review.id)

    const hao = recordProgressionAction(water, recall('C-hao').id)

    expect(currentProgressionStep(hao)?.id).toBe('ch1-step08')
    expect(stepOpenCharacterIds(hao)).toEqual(['R-he'])
    expect(currentProgressionStep(recordProgressionAction(hao, trace('R-he').id))?.id).toBe('ch1-step09')
  })

  it('accepts either scroll sign in the spaced recall requirement', () => {
    const review = getChapterSteps(1)[5]!
    const alternative = review.requirements[1]!

    expect(alternative.actions).toEqual([recall('C-ming').id, recall('C-hao').id])
    expect(alternative.count).toBe(2)
    expect(isRequirementSatisfied(alternative, counts([recall('C-hao').id, recall('C-hao').id]))).toBeTrue()
    expect(isRequirementSatisfied(alternative, counts([recall('C-ming').id, recall('C-hao').id]))).toBeTrue()
    expect(isRequirementSatisfied(alternative, counts([recall('C-ming').id]))).toBeFalse()
    expect(isRequirementSatisfied(alternative, counts([recall('R-shui').id, recall('R-shui').id]))).toBeFalse()
  })

  it('produces every chapter and the full campaign only after the required steps', () => {
    const early = progressionPlan.filter(step => step.chapter < 4)
    const beforeLast = passSteps(getChapterSteps(4).filter(step => step.shift <= 8), 8, passSteps(early, early.length))
    const lastStep = currentProgressionStep(beforeLast)

    expect(lastStep?.id).toBe('ch4-step10')
    expect(getCharacterLessonOfferIds(
      lastStep,
      beforeLast,
      [],
      [],
      30,
    )).toEqual(['R-huo'])

    const withOptional = recordProgressionAction(beforeLast, trace('R-huo').id)

    expect(getCharacterLessonOfferIds(
      lastStep,
      withOptional,
      ['R-huo'],
      [],
      30,
    )).toEqual([])

    const afterChapter4 = completedChapterProgression(4)

    expect(currentProgressionStep(afterChapter4)?.id).toBe('ch5-step01')
    expect(isChapterComplete(4, afterChapter4)).toBeTrue()
    expect(getCharacterLessonOfferIds(
      currentProgressionStep(afterChapter4),
      afterChapter4,
      [],
      [],
      30,
    )).toContain('R-huo')
  })

  it('grants the current step once and never skips ahead', () => {
    const fresh = createProgressionState()
    const pending = stepAwaitingGrant(fresh)

    expect(pending?.id).toBe('ch0-step01')
    expect(pending?.newCharacters).toEqual(['R-shui', 'R-ri'])

    const started = markStepStarted(fresh, pending!.id)

    expect(stepAwaitingGrant(started)).toBeUndefined()
    expect(markStepStarted(started, pending!.id)).toBe(started)
  })

  it('unlocks the full archive only after chapter nine', () => {
    expect(isCampaignComplete(createProgressionState())).toBe(false)

    const completedActionIds = progressionPlan.flatMap(step =>
      step.requirements.flatMap(requirement =>
        Array.from({ length: requirement.count ?? 1 }, () => requirement.actions[0]!)))

    expect(isCampaignComplete({ ...createProgressionState(), completedActionIds })).toBe(true)
  })

  it('closes the chapter only after both amulets', () => {
    const chapter = getChapterSteps(1)
    const ready = passSteps(chapter, 9, passSteps(chapterZero, chapterZero.length))
    const particle = recordProgressionAction(ready, trace('C-ma').id)
    const almost = recordProgressionAction(particle, amulet('你买水吗').id)

    expect(currentProgressionStep(particle)?.id).toBe('ch1-step10')
    expect(currentProgressionStep(almost)?.id).toBe('ch1-step11')
    expect(isChapterComplete(1, almost)).toBeFalse()
    expect(openProgressionSections(almost)).not.toContain('free-synthesis')

    const done = recordProgressionAction(almost, amulet('你喝茶吗').id)

    expect(isChapterComplete(1, done)).toBeTrue()
    expect(currentProgressionStep(done)?.id).toBe('ch2-step01')
    expect(openProgressionSections(done)).toContain('free-synthesis')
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
    expect(migrated.completedActionIds).toEqual([trace('R-shui').id, progressionActions.lesson('R-ri').id, progressionActions.visit('NPC-farmer-day2-sun').id, progressionActions.lesson('R-yue').id, trace('R-yue').id, trace('C-ming').id])
    expect(migrated.startedStepIds).toEqual(['ch0-step01', 'ch0-step04'])
    // Сделки в журнале нет: шаг остаётся на первой смене, но новых карточек перенос не выдаёт.
    expect(currentProgressionStep(migrated)?.id).toBe('ch0-step01')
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
    expect(currentProgressionStep(withScene)?.id).toBe('ch0-step01')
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
    expect(currentProgressionStep(migrated)?.id).toBe('ch0-step01')
  })

  it('keeps the previous first amulet and credits a completed chapter without requiring it again', () => {
    const beforeBuy = passSteps(getChapterSteps(0), 6)
    const oldAmulets = [amulet('你喝水').id, amulet('你喝水吗').id, amulet('你喝茶吗').id]
    const completedActionIds = [...beforeBuy.completedActionIds, ...oldAmulets]
    const restored = restoreEarlyAmuletActions(completedActionIds)
    const migrated = { ...beforeBuy, completedActionIds: [...completedActionIds, ...restored] }

    expect(currentProgressionStep(migrated)?.id).toBe('ch1-step01')
    expect(restored).toEqual(['guide:amulet-already-learned', amulet('你买水吗').id])
    expect(restoreEarlyAmuletActions(migrated.completedActionIds)).toEqual([])
    expect(restoreEarlyAmuletActions([trace('R-he').id])).toEqual([])
  })

  it('leaves the save on the nearest required step, not on a calendar day', () => {
    const migrated = migrateProgressionFromLegacy({
      unlockedCharacterIds: ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-nv', 'R-zi', 'C-hao', 'R-ni', 'R-he', 'R-cha', 'C-ma'],
      srsProgress: {},
      completedScrollIds: ['scroll-ming', 'scroll-hao'],
      completedOrderIds: ['story:NPC-farmer-day1:1'],
      craftedAmuletTexts: ['你喝茶吗'],
      firstTradeSceneId: 'NPC-farmer-day1',
      day: 15,
    })

    expect(currentProgressionStep(migrated)?.id).toBe('ch1-step01')
    expect(isChapterComplete(1, migrated)).toBeFalse()
    expect(migrated.startedStepIds).toHaveLength(7)
  })
})

describe('Progression plan, chapters 0–9', () => {
  const planChars = progressionPlan.flatMap(entry => entry.newCharacters)

  it('covers 64 planned signs and one optional sign', () => {
    expect(lastPlanChapter()).toBe(9)
    expect(planChars).toHaveLength(80)
    expect(new Set(planChars).size).toBe(80)

    const optional = progressionPlan.filter(entry => entry.optional)

    expect(optional.map(entry => entry.newCharacters)).toEqual([['R-huo']])
  })

  it('keeps every shift inside its chapter HSK band and in the catalog', () => {
    const shifts = [8, 11, 9, 10, 10, 12, 12, 7, 6, 6]

    expect(getChapterSteps(0).length).toBe(shifts[0]!)

    for (const chapter of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const roster = chapterRosters.find(item => item.chapter === chapter)!

      expect(getChapterSteps(chapter).length).toBe(shifts[chapter]!)
      expect(getChapterSteps(chapter).every(step => step.newCharacters.length <= roster.maxNewPerDay)).toBeTrue()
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
  it('lets the current late scene proceed without its old date or reputation gate', () => {
    const known = ['C-dng-21']
    const visit = { chapter: 5, visitorId: 'NPC-road-05-1' }
    const visitors = (day: number, completed: string[], lesson: { chapter: number, visitorId?: string }) =>
      generateDailyVisitors(
        day,
        0,
        undefined,
        undefined,
        [],
        [],
        [],
        completed,
        known,
        lesson,
      )
        .flatMap(visitor => visitor.type === 'customer' && visitor.customer.campaign ? [visitor.customer.id] : [])

    expect(visitors(15, [], visit)).toEqual(['NPC-road-05-1'])
    expect(visitors(70, [], { chapter: 5 })).not.toContain('NPC-road-05-1')
    expect(visitors(15, [campaignCompletionId('NPC-road-04-3', 15)], visit)).toEqual([])
    expect(visitors(16, [campaignCompletionId('NPC-road-04-3', 15)], visit)).toEqual(['NPC-road-05-1'])
  })

  it('serves all 20 late scenes using only the signs and formulas available at their steps', () => {
    const early = progressionPlan.filter(step => step.chapter < 5)
    let state = passSteps(early, early.length)
    const known = new Set(early.flatMap(step => step.newCharacters))
    const formulas: CraftedAmulet['formulaId'][] = []
    const completed: string[] = []
    let day = 15

    for (const step of progressionPlan.filter(step => step.chapter >= 5)) {
      expect(currentProgressionStep(state)?.id).toBe(step.id)

      for (const id of step.newCharacters)
        known.add(id)

      if (step.grants?.formula)
        formulas.push(step.grants.formula as CraftedAmulet['formulaId'])

      const visitorId = getProgressionVisitorId(step)

      if (visitorId) {
        const queue = generateDailyVisitors(
          day,
          0,
          undefined,
          undefined,
          [],
          [],
          formulas,
          completed,
          [...known],
          { chapter: step.chapter, visitorId },
        )
        const customer = queue.find(entry => entry.type === 'customer' && entry.customer.id === visitorId)

        expect(customer?.type).toBe('customer')

        if (customer?.type !== 'customer')
          throw new Error(`Missing guest ${visitorId}`)

        const glyphs = Array.from(customer.customer.studyLine!.target)
        const signs = glyphs.map(glyph => allCharacters.find(character => character.char === glyph && known.has(character.id))!)

        expect(signs.every(Boolean)).toBeTrue()

        if (customer.customer.requiredFormulaId) {
          const ids = signs.map(sign => sign.id)
          const validation = validateAmuletSentence(ids, customer.customer.requiredFormulaId as CraftedAmulet['formulaId'])
          const crafted = createCraftedAmulet(
            validation,
            ids,
            day,
            'test-amulet',
          )

          expect(crafted).toBeTruthy()
          expect(evaluateCustomerAmuletOffer(customer.customer, crafted!).accepted).toBeTrue()
        }
        else {
          expect(evaluateCustomerOffer(customer.customer, signs[0]!).accepted).toBeTrue()
        }

        completed.push(campaignCompletionId(visitorId, day++))
      }

      state = passSteps([step], 1, state)
    }

    expect(completed).toHaveLength(20)
    expect(currentProgressionStep(state)).toBeUndefined()
  })

  it('restores late lessons and only logged scene completions from a previous save', () => {
    const completed = [campaignCompletionId('NPC-road-05-1', 42)]

    expect(restoreLateCampaignActions(['C-zi', 'C-dng-21'], completed))
      .toEqual(['trace:C-zi', 'trace:C-dng-21', 'visit:NPC-road-05-1'])
  })

  it('leaves the calendar only for chapters the plan does not cover', () => {
    const mandatory = new Set(progressionPlan.filter(entry => !entry.optional).flatMap(entry => entry.newCharacters))
    const late = getRosterLessonsUpToDayFrom(70, lastPlanChapter() + 1).flatMap(lesson => lesson.characters)

    expect(late.length).toBeGreaterThan(0)
    // Пересечение только по 火: он остаётся факультативным в главе 4 и поздним в Трактате.
    expect(late.filter(id => mandatory.has(id))).toEqual([])
    expect(late).toContain('R-huo')
  })
})
