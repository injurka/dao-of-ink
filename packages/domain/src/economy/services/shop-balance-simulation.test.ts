import type { CustomerData } from '@dao-of-ink/data'
import {
  allCharacters,
  chapterRosters,
  customers,
  getChapterSteps,
  merchantOffers,
  progressionPlan,
} from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { canCustomerSpawn } from '../../book/services/chapter-pacing'
import { getProgressionVisitorId } from '../../book/services/progression-service'
import { createCraftedAmulet, validateAmuletSentence } from '../../grammar/services/grammar-service'
import { AMULET_TABLET_COST_COPPER } from '../../grammar/value-objects/amulet-values'
import { WRITING_ECONOMY } from '../../writing/services/srs-service'
import { campaignCompletionId } from './campaign-service'
import { customerRequestKey } from './customer-rotation'
import { evaluateCustomerAmuletOffer, generateDailyVisitors } from './trade-service'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const cheapestInkOffer = merchantOffers.find(offer => offer.id === 'M-ink-imperial')!
const inkCopperPerTablet = WRITING_ECONOMY.freeInkCost * cheapestInkOffer.priceCopper / cheapestInkOffer.inkAmount!

function availabilityFor(chapter: number) {
  const planThrough = progressionPlan.filter(step => step.chapter <= Math.min(chapter, 9))
  const unlockedCharacterIds = [...new Set([
    ...getChapterSteps(0).flatMap(step => step.newCharacters),
    ...planThrough.flatMap(step => step.newCharacters),
    ...(chapter >= 10 ? chapterRosters.filter(roster => roster.chapter === 10).flatMap(roster => roster.lessons.flatMap(lesson => lesson.characters)) : []),
  ])]
  const ownedFormulaIds = [...new Set([
    'F-svo',
    ...planThrough.flatMap(step => step.grants?.formula ? [step.grants.formula] : []),
  ])]
  const completedOrderIds = customers
    .filter(customer => customer.campaign && customer.campaign.chapter < chapter)
    .map(customer => campaignCompletionId(customer.id, customer.campaign!.minDay))

  return { unlockedCharacterIds, ownedFormulaIds, completedOrderIds }
}

interface StageProfile {
  name: string
  chapter: number
  days: number[]
  window: number
  reputation: number
}

const STAGES: StageProfile[] = [
  {
    name: 'early',
    chapter: 1,
    days: Array.from({ length: 8 }, (_, index) => index + 1),
    window: 6,
    reputation: 10,
  },
  {
    name: 'mid',
    chapter: 4,
    days: Array.from({ length: 10 }, (_, index) => index + 25),
    window: 8,
    reputation: 50,
  },
  {
    name: 'late',
    chapter: 7,
    days: Array.from({ length: 7 }, (_, index) => index + 48),
    window: 5,
    reputation: 120,
  },
  {
    name: 'postgame',
    chapter: 10,
    days: Array.from({ length: 14 }, (_, index) => index + 67),
    window: 10,
    reputation: 200,
  },
]

const SEEDS = [1, 2, 3] as const

function maxConsecutiveDays(daysByKey: Map<string, Set<number>>): number {
  let max = 0

  for (const days of daysByKey.values()) {
    const sorted = [...days].sort((a, b) => a - b)
    let run = 1

    for (let index = 1; index < sorted.length; index++) {
      if (sorted[index] === sorted[index - 1]! + 1)
        run += 1
      else
        run = 1

      max = Math.max(max, run)
    }

    max = Math.max(max, sorted.length > 0 ? 1 : 0)
  }

  return max
}

function simulateStage(stage: StageProfile, seed: number) {
  const availability = availabilityFor(stage.chapter)
  const knownIds = new Set(availability.unlockedCharacterIds)
  const visitStep = getChapterSteps(Math.min(stage.chapter, 9)).find(step => getProgressionVisitorId(step))
  const lesson = {
    chapter: Math.min(stage.chapter, 10),
    visitorId: stage.chapter >= 5 && stage.chapter <= 9 ? getProgressionVisitorId(visitStep) : undefined,
  }
  const days = stage.days.slice(seed - 1, seed - 1 + stage.window)
  let completedOrderIds = [...availability.completedOrderIds]
  const errors: string[] = []
  const stories: string[] = []
  const customerDays = new Map<string, Set<number>>()
  const requestDays = new Map<string, Set<number>>()
  const formulaDays = new Map<string, Set<number>>()
  let maxSameFormulaPerDay = 0

  for (const day of days) {
    const queue = generateDailyVisitors(
      day,
      stage.reputation,
      customers,
      merchantOffers,
      [],
      [],
      availability.ownedFormulaIds,
      completedOrderIds,
      availability.unlockedCharacterIds,
      lesson,
      4,
      true,
    )
    const dayCustomers = queue
      .filter((visit): visit is { type: 'customer', customer: CustomerData } => visit.type === 'customer')
      .map(visit => visit.customer)
    const requestKeys = dayCustomers.map(customer => customerRequestKey(customer, knownIds))

    if (new Set(requestKeys).size !== requestKeys.length)
      errors.push(`day ${day}: duplicate request key`)

    if (new Set(dayCustomers.map(customer => customer.name)).size !== dayCustomers.length)
      errors.push(`day ${day}: duplicate customer name`)

    const formulasToday = new Map<string, number>()

    for (const customer of dayCustomers) {
      if (!canCustomerSpawn(customer, availability))
        errors.push(`day ${day}: ${customer.id} spawned without learned formula or signs`)

      if (customer.requestKind === 'amulet' && customer.studyLine && customer.requiredFormulaId) {
        const glyphs = [...customer.studyLine.target]
        const ids = glyphs.map(glyph => byGlyph.get(glyph)?.id)

        if (ids.some(id => !id)) {
          errors.push(`day ${day}: unknown glyph in ${customer.id}`)
          continue
        }

        const validation = validateAmuletSentence(ids as string[], customer.requiredFormulaId as never, allCharacters)
        const amulet = createCraftedAmulet(
          validation,
          ids as string[],
          day,
          `AMU-${seed}-${customer.id}`,
        )

        if (!amulet) {
          errors.push(`day ${day}: cannot craft ${customer.id}`)
          continue
        }

        const evaluation = evaluateCustomerAmuletOffer(customer, amulet, allCharacters)

        if (!evaluation.accepted)
          errors.push(`day ${day}: ${customer.id} rejected matching amulet`)

        if (evaluation.copperReward < glyphs.length * inkCopperPerTablet)
          errors.push(`day ${day}: ${customer.id} pays ${evaluation.copperReward} below ink cost ${(glyphs.length * inkCopperPerTablet).toFixed(1)}`)
      }

      if (customer.campaign) {
        stories.push(customer.id)
        completedOrderIds = [...completedOrderIds, campaignCompletionId(customer.id, day)]
      }

      if (customer.kind !== 'regular')
        continue

      const key = customerRequestKey(customer, knownIds)
      customerDays.set(customer.id, (customerDays.get(customer.id) ?? new Set()).add(day))
      requestDays.set(key, (requestDays.get(key) ?? new Set()).add(day))

      if (customer.requestKind === 'amulet') {
        const formula = customer.requiredFormulaId ?? 'none'
        formulaDays.set(formula, (formulaDays.get(formula) ?? new Set()).add(day))
        formulasToday.set(formula, (formulasToday.get(formula) ?? 0) + 1)
      }
    }

    maxSameFormulaPerDay = Math.max(maxSameFormulaPerDay, ...formulasToday.values(), 0)
  }

  const totalAmuletDays = [...formulaDays.values()].reduce((sum, set) => sum + set.size, 0)
  const maxFormulaShare = [...formulaDays.values()].reduce((max, set) => Math.max(max, set.size), 0) / Math.max(1, totalAmuletDays)

  return {
    days,
    errors,
    stories,
    distinctFormulas: formulaDays.size,
    maxFormulaShare,
    maxSameFormulaPerDay,
    maxConsecutiveCustomerDays: maxConsecutiveDays(customerDays),
    maxConsecutiveRequestDays: maxConsecutiveDays(requestDays),
  }
}

describe('Shop balance and seeded order simulation (S04)', () => {
  it('runs deterministic early/mid/late/postgame scenarios with three seeds and no formula spam', () => {
    for (const stage of STAGES) {
      const availability = availabilityFor(stage.chapter)
      const minDistinctFormulas = Math.min(availability.ownedFormulaIds.length, 5)

      for (const seed of SEEDS) {
        const first = simulateStage(stage, seed)
        const second = simulateStage(stage, seed)

        expect(second, `${stage.name} seed ${seed} deterministic`).toEqual(first)
        expect(first.errors, `${stage.name} seed ${seed} errors`).toEqual([])
        expect(first.maxSameFormulaPerDay, `${stage.name} seed ${seed} one amulet order per day`).toBeLessThanOrEqual(1)
        expect(first.maxFormulaShare, `${stage.name} seed ${seed} formula share`).toBeLessThanOrEqual(0.5)
        expect(first.distinctFormulas, `${stage.name} seed ${seed} formula variety`).toBeGreaterThanOrEqual(minDistinctFormulas)
        expect(first.maxConsecutiveCustomerDays, `${stage.name} seed ${seed} repeat customer`).toBeLessThanOrEqual(2)
        expect(first.maxConsecutiveRequestDays, `${stage.name} seed ${seed} repeat request`).toBeLessThanOrEqual(2)

        if (stage.chapter < 10)
          expect(first.stories.length, `${stage.name} seed ${seed} story guest`).toBeGreaterThan(0)
      }
    }
  })

  it('opens formulas and signs only after their progression step and has no cyclic unlock', () => {
    const stepIndex = new Map<string, number>()
    const formulaGrantIndex = new Map<string, number>()
    const formulaGrantChapter = new Map<string, number>()
    const offerChapter = new Map(merchantOffers.filter(offer => offer.formulaId).map(offer => [offer.formulaId!, offer.chapter]))
    const glyphStep = new Map<string, { index: number, chapter: number }>()

    progressionPlan.forEach((step, index) => {
      stepIndex.set(step.id, index)

      if (step.grants?.formula) {
        formulaGrantIndex.set(step.grants.formula, index)
        formulaGrantChapter.set(step.grants.formula, step.chapter)
      }

      for (const id of step.newCharacters) {
        const glyph = allCharacters.find(character => character.id === id)?.char

        if (glyph && !glyphStep.has(glyph))
          glyphStep.set(glyph, { index, chapter: step.chapter })
      }
    })

    for (const customer of customers.filter(item => item.campaign)) {
      const scene = customer.campaign!
      const visitIndex = customer.id
        ? progressionPlan.findIndex(step => step.requirements.some(requirement => requirement.actions.includes(`visit:${customer.id}`)))
        : -1

      if (customer.requiredFormulaId) {
        const formulaId = customer.requiredFormulaId
        const grantIndex = formulaGrantIndex.get(formulaId)
        const chapter = offerChapter.get(formulaId)

        if (grantIndex !== undefined) {
          const grantChapter = formulaGrantChapter.get(formulaId)!

          if (visitIndex >= 0)
            expect(grantIndex, `${customer.id} formula ${formulaId}`).toBeLessThanOrEqual(visitIndex)
          else
            expect(grantChapter, `${customer.id} formula ${formulaId}`).toBeLessThanOrEqual(scene.chapter)
        }
        else {
          expect(chapter, `${customer.id} formula ${formulaId}`).toBeDefined()
          expect(chapter!, `${customer.id} formula ${formulaId}`).toBeLessThanOrEqual(scene.chapter)
        }
      }

      if (customer.studyLine) {
        for (const glyph of customer.studyLine.target) {
          const source = glyphStep.get(glyph)

          expect(source, `${customer.id} glyph ${glyph}`).toBeDefined()

          if (visitIndex >= 0)
            expect(source!.index, `${customer.id} glyph ${glyph}`).toBeLessThan(visitIndex)
          else
            expect(source!.chapter, `${customer.id} glyph ${glyph}`).toBeLessThanOrEqual(scene.chapter)
        }
      }
    }

    // Каждое учебное действие-амулет опирается на формулу, уже выданную к этому шагу (или раньше).
    for (const [index, step] of progressionPlan.entries()) {
      for (const action of step.requirements.flatMap(requirement => requirement.actions).filter(id => id.startsWith('amulet:'))) {
        const text = action.slice('amulet:'.length)
        const customer = customers.find(item => item.requestKind === 'amulet' && item.studyLine?.target === text)

        expect(customer, `${step.id} ${action}`).toBeDefined()

        const formulaId = customer!.requiredFormulaId ?? 'F-svo'
        const grantIndex = formulaGrantIndex.get(formulaId)

        if (grantIndex !== undefined)
          expect(grantIndex, `${step.id} ${formulaId}`).toBeLessThanOrEqual(index)
        else if (formulaId === 'F-svo')
          expect(step.chapter, `${step.id} ${formulaId}`).toBeGreaterThanOrEqual(0)
        else
          expect(offerChapter.get(formulaId)!, `${step.id} ${formulaId}`).toBeLessThanOrEqual(step.chapter)
      }
    }

    // Без выученной формулы любой амулетный гость заблокирован, даже если знаки известны.
    for (const customer of customers.filter(item => item.requestKind === 'amulet' && !item.campaign)) {
      const spawnsWithoutFormula = canCustomerSpawn(customer, {
        unlockedCharacterIds: allCharacters.map(character => character.id),
        ownedFormulaIds: [],
      })

      expect(spawnsWithoutFormula, customer.id).toBeFalse()
    }
  })

  it('keeps merchant stock on the current progression chapter when the calendar day advances', () => {
    for (const lessonChapter of [1, 2, 3, 4]) {
      const availability = availabilityFor(lessonChapter)
      const offersById = new Map(merchantOffers.map(offer => [offer.id, offer]))

      for (const day of [9, 20, 30]) {
        const queue = generateDailyVisitors(
          day,
          100,
          customers,
          merchantOffers,
          [],
          [],
          availability.ownedFormulaIds,
          [],
          availability.unlockedCharacterIds,
          { chapter: lessonChapter },
          3,
          true,
        )
        const merchant = queue.find(visit => visit.type === 'merchant')

        if (merchant?.type !== 'merchant')
          continue

        for (const offerId of merchant.merchant.offerIds) {
          const offer = offersById.get(offerId)

          expect(offer, offerId).toBeDefined()
          expect(offer!.chapter, `${offerId} at lesson chapter ${lessonChapter} day ${day}`).toBeLessThanOrEqual(lessonChapter)
        }
      }
    }

    const heldBack = generateDailyVisitors(
      9,
      100,
      customers,
      merchantOffers,
      [],
      [],
      ['F-svo', 'F-question'],
      [],
      availabilityFor(1).unlockedCharacterIds,
      { chapter: 1 },
      3,
      true,
    )
    const merchant = heldBack.find(visit => visit.type === 'merchant')

    if (merchant?.type === 'merchant') {
      expect(merchant.merchant.offerIds).not.toContain('M-formula-possession')
      expect(merchant.merchant.offerIds).not.toContain('M-bundle-hsk1-life')
    }
  })

  it('covers ink cost for every long amulet order and keeps short orders unchanged', () => {
    expect(AMULET_TABLET_COST_COPPER).toBeGreaterThanOrEqual(inkCopperPerTablet)

    let checked = 0

    for (const customer of customers.filter(item => item.requestKind === 'amulet' && item.studyLine && item.requiredFormulaId)) {
      const glyphs = [...customer.studyLine!.target]
      const ids = glyphs.map(glyph => byGlyph.get(glyph)?.id)

      expect(ids.every(Boolean), customer.id).toBeTrue()

      const validation = validateAmuletSentence(ids as string[], customer.requiredFormulaId as never, allCharacters)
      const amulet = createCraftedAmulet(
        validation,
        ids as string[],
        1,
        `AMU-${customer.id}`,
      )

      expect(amulet, customer.id).toBeTruthy()

      const evaluation = evaluateCustomerAmuletOffer(customer, amulet!, allCharacters)

      expect(evaluation.accepted, customer.id).toBeTrue()
      expect(evaluation.copperReward, customer.id).toBeGreaterThanOrEqual(glyphs.length * inkCopperPerTablet)
      checked += 1
    }

    expect(checked).toBe(590)

    const teaMaster = customers.find(customer => customer.id === 'NPC-amulet-tea')!
    const teaIds = ['R-wo', 'R-ai', 'R-cha']
    const teaAmulet = createCraftedAmulet(
      validateAmuletSentence(teaIds, 'F-svo', allCharacters),
      teaIds,
      1,
      'AMU-tea',
    )!

    expect(evaluateCustomerAmuletOffer(teaMaster, teaAmulet, allCharacters).copperReward).toBe(Math.round(teaMaster.reward.copper * 2.5))

    const budan = customers.find(customer => customer.id === 'NPC-local-guest-017')!
    const budanIds = [...budan.studyLine!.target].map(glyph => byGlyph.get(glyph)!.id)
    const budanAmulet = createCraftedAmulet(
      validateAmuletSentence(budanIds, 'F-budan', allCharacters),
      budanIds,
      1,
      'AMU-budan',
    )!

    expect(evaluateCustomerAmuletOffer(budan, budanAmulet, allCharacters).copperReward).toBe(budanIds.length * AMULET_TABLET_COST_COPPER)
  })

  it('pays all campaign scenes without reputation gate when signs and formulas are available', () => {
    const lateSteps = progressionPlan.filter(step => step.chapter >= 5)

    expect(lateSteps.filter(step => getProgressionVisitorId(step))).toHaveLength(20)

    const campaignCustomers = customers
      .filter(item => item.campaign)
      .sort((left, right) => left.campaign!.chapter - right.campaign!.chapter || left.campaign!.minDay - right.campaign!.minDay)

    for (const customer of campaignCustomers.filter(item => item.campaign!.chapter >= 5)) {
      const visitStep = progressionPlan.find(step => step.requirements.some(requirement => requirement.actions.includes(`visit:${customer.id}`)))
      const completedSteps = progressionPlan.slice(0, progressionPlan.indexOf(visitStep!) + 1)
      const unlockedCharacterIds = [...new Set(completedSteps.flatMap(step => step.newCharacters))]
      const ownedFormulaIds = ['F-svo', ...completedSteps.flatMap(step => step.grants?.formula ? [step.grants.formula] : [])]
      const completedOrderIds = campaignCustomers
        .slice(0, campaignCustomers.indexOf(customer))
        .map(item => campaignCompletionId(item.id, item.campaign!.minDay))
      const queue = generateDailyVisitors(
        10,
        0,
        customers,
        merchantOffers,
        [],
        [],
        ownedFormulaIds,
        completedOrderIds,
        unlockedCharacterIds,
        { chapter: customer.campaign!.chapter, visitorId: customer.id },
        3,
        true,
      )

      expect(queue.some(visit => visit.type === 'customer' && visit.customer.id === customer.id), customer.id).toBeTrue()
    }
  })
})
