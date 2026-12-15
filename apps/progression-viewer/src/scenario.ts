import type { CustomerData, ProgressionSection, ProgressionStepData } from '@dao-of-ink/data'
import type { ProgressionState } from '@dao-of-ink/domain'
import type { TutorialFrame } from './tutorial-scenario'
import { allCharacters, customers, getChapterByNumber, getChapterSteps, merchantOffers, mysteryScrolls, progressionPlan } from '@dao-of-ink/data'
import {
  campaignCompletionId,
  canSynthesizeProgressionCharacter,
  completedActionCounts,
  createProgressionState,
  generateDailyVisitors,
  getCampaignScenes,
  getChapterZeroCustomerId,
  getChapterZeroSpecialOfferId,
  getCharacterLessonOfferIds,
  getProgressionVisitorId,
  getShopRoster,
  getStudyChapterCounts,
  getWalkInCustomerBlockers,
  hasUnlockedStudyComponents,
  isCharacterMerchantDay,
  isCompositeStudyTarget,
  isFreeSynthesisAvailable,
  isProgressionActionDone,
  isRequirementSatisfied,
  isStudyScrollDiscovered,
  openProgressionSections,
} from '@dao-of-ink/domain'
import { tutorialRoute } from './tutorial-scenario'

export const characterById = new Map(allCharacters.map(character => [character.id, character]))
const characterByGlyph = new Map(allCharacters.map(character => [character.char, character]))
const characterBySymbol = new Map([...characterById, ...characterByGlyph])
export const customerById = new Map(customers.map(customer => [customer.id, customer]))
export const scrollById = new Map(mysteryScrolls.map(scroll => [scroll.id, scroll]))
export const offerById = new Map(merchantOffers.map(offer => [offer.id, offer]))
const scrollTargetIds = new Set(mysteryScrolls.map(scroll => scroll.targetCharacterId))
const composites = allCharacters.filter(isCompositeStudyTarget)
export const characterSource = new Map(progressionPlan.flatMap(step => step.newCharacters.map(id => [id, step] as const)))
export const visitSource = new Map(progressionPlan.flatMap((step) => {
  const id = getProgressionVisitorId(step)

  return id ? [[id, step] as const] : []
}))
const calligrapher = 'Странствующий каллиграф'

export const chapters = [...new Set(progressionPlan.map(step => step.chapter))].map(number => ({
  number,
  title: getChapterByNumber(number)?.title ?? 'Обучение',
  steps: getChapterSteps(number),
}))

export const storyScenes = getCampaignScenes().map(scene => scene.customer)
export const sectionNames: Record<ProgressionSection, string> = {
  'calligraphy': 'Каллиграфия',
  'counter': 'Прилавок',
  'known-shelf': 'Книга Дао',
  'scrolls': 'Свитки',
  'amulets': 'Амулеты',
  'free-synthesis': 'Свободный синтез',
}

export function stepFormulaId(step: ProgressionStepData, progression: ProgressionState) {
  const formulaId = step.grants?.formula

  return formulaId === 'F-question' && !isProgressionActionDone(progression, 'trace:C-ma') ? undefined : formulaId
}

export function getGlyphs(ids: readonly string[]): string {
  return ids.map(id => characterById.get(id)?.char ?? id).join(' ')
}

export function getActionLabel(id: string): string {
  const [kind, subject] = id.split(':', 2)
  const glyph = characterById.get(subject)?.char ?? subject

  switch (kind) {
    case 'trace':
      return `Написать ${glyph} по образцу`
    case 'recall':
      return `Вспомнить ${glyph} без подсказки`
    case 'sell':
      return `Продать табличку ${glyph}`
    case 'lesson':
      return `Получить урок ${glyph}`
    case 'scroll':
      return `Собрать «${scrollById.get(subject)?.title ?? subject}»`
    case 'amulet':
      return `Запечатать амулет ${subject}`
    case 'guide':
      if (subject === 'book-water')
        return 'Посмотреть карточку 水 в Книге Дао'

      if (subject === 'amulet-already-learned')
        return 'Амулет уже знаком по сохранению'

      return subject
    case 'visit': {
      const customer = customerById.get(subject)

      return customer?.campaign?.sceneTitle ?? (customer ? `Выполнить просьбу · ${customer.name}` : subject)
    }
    default:
      return id
  }
}

export function getCustomerRequest(customer: CustomerData): string {
  if (customer.studyLine)
    return customer.studyLine.chinese

  const ids = customer.acceptedItemIds.length > 0 ? customer.acceptedItemIds : (customer.requiredCharacterIds ?? [])

  return ids.length > 0 ? ids.map(id => characterById.get(id)?.char ?? id).join(' / ') : 'Амулет'
}

function sumActions(actions: readonly string[], counts: ReadonlyMap<string, number>) {
  return actions.reduce((sum, id) => sum + (counts.get(id) ?? 0), 0)
}

export function getRequirements(step: ProgressionStepData, progression: ProgressionState) {
  const counts = completedActionCounts(progression)

  return step.requirements.map(requirement => ({
    actions: requirement.actions,
    done: isRequirementSatisfied(requirement, counts),
    current: sumActions(requirement.actions, counts),
    target: requirement.count ?? 1,
  }))
}

export function makeStepScenario(step: ProgressionStepData) {
  const index = progressionPlan.indexOf(step)
  const previous = progressionPlan.slice(0, index)
  const tutorialEnd = step.chapter > 0 ? tutorialRoute.at(-1)?.after : undefined
  const day = (tutorialEnd?.day ?? 2) + previous.filter(entry => entry.chapter > 0).length
  const counts = new Map(tutorialEnd ? completedActionCounts(tutorialEnd.progression) : [])
  const actionIds = [...(tutorialEnd?.progression.completedActionIds ?? [])]

  for (const entry of previous) {
    for (const requirement of entry.requirements) {
      const missing = (requirement.count ?? 1) - sumActions(requirement.actions, counts)

      if (missing > 0) {
        const id = requirement.actions[0]!
        counts.set(id, (counts.get(id) ?? 0) + missing)
        actionIds.push(...Array.from<string>({ length: missing }).fill(id))
      }
    }
  }

  const previousSceneIds = new Set(previous.map(getProgressionVisitorId))
  const storyCount = storyScenes.filter(customer => customer.campaign!.chapter < step.chapter || previousSceneIds.has(customer.id)).length
  const progression: ProgressionState = { ...createProgressionState(), completedActionIds: actionIds }
  const formulaIds = [...previous, step].flatMap(entry => stepFormulaId(entry, progression) ?? [])

  if (counts.has('amulet:你买水'))
    formulaIds.unshift('F-svo')

  return {
    day,
    storyCount,
    progression,
    characterIds: [...new Set(previous.flatMap(entry => entry.newCharacters))],
    formulaIds: [...new Set(formulaIds)],
    completedScrollIds: [...new Set(actionIds.filter(id => id.startsWith('scroll:')).map(id => id.slice('scroll:'.length)))],
  }
}

interface DayScenario {
  step: ProgressionStepData
  progression: ProgressionState
  day: number
  reputation: number
  characterIds: string[]
  formulaIds: string[]
  completedScrollIds: string[]
  storyCount: number
  storyCompletedToday: boolean
}

export interface ShopVisitView {
  id: string
  kind: 'customer' | 'merchant'
  name: string
  label: string
  request: string
  description?: string
  customer?: CustomerData
}

function customerVisit(customer: CustomerData): ShopVisitView {
  return {
    id: customer.id,
    kind: 'customer',
    name: customer.name,
    label: customer.campaign?.sceneTitle ?? customer.role,
    request: getCustomerRequest(customer),
    description: customer.dialogue,
    customer,
  }
}

function calligrapherVisit(ids: string[], label = 'Уроки письма'): ShopVisitView {
  return {
    id: 'character-lessons',
    kind: 'merchant',
    name: calligrapher,
    label,
    request: ids.map(id => characterById.get(id)?.char ?? offerById.get(id)?.title ?? id).join(' · '),
  }
}

export function getTutorialVisitors(frame: TutorialFrame): ShopVisitView[] {
  const lessons = getCharacterLessonOfferIds(
    frame.step,
    frame.progression,
    frame.unlockedCharacters,
    frame.seenHints,
    frame.day,
  )
  const offerId = getChapterZeroSpecialOfferId(frame.stage, frame.hasSvoTablets)

  if (offerId) {
    const offer = offerById.get(offerId)
    const label = offer ? `${offer.kind === 'scroll' ? 'Свиток' : 'Трафарет'} · ${offer.priceCopper} меди` : 'Учебное предложение'

    return [calligrapherVisit([offerId], label)]
  }

  if (lessons.length > 0)
    return [calligrapherVisit(lessons, frame.stage === 'moon-barter' ? 'Обмен за 水 и 日' : 'Урок письма')]

  const customerId = getChapterZeroCustomerId(frame.stage, frame.step)
  const customer = customerId && customerById.get(customerId)

  return customer ? [customerVisit(customer)] : []
}

export function previewShop(input: DayScenario) {
  const {
    step,
    day,
    reputation,
    characterIds,
    formulaIds,
    completedScrollIds,
    storyCount,
    progression,
  } = input
  const availability = { unlockedCharacterIds: characterIds, ownedFormulaIds: formulaIds }
  const completedScenes = storyScenes.slice(0, storyCount)
  const orderIds = completedScenes.map((customer, index) => {
    const gap = input.storyCompletedToday ? 0 : 1
    const completionDay = Math.max(1, day - gap - (completedScenes.length - 1 - index))

    return campaignCompletionId(customer.id, completionDay)
  })
  const ownedScrollIds = step.grants?.scroll && step.grants.scrollSource !== 'merchant'
    ? [...completedScrollIds, step.grants.scroll]
    : completedScrollIds
  const queue = generateDailyVisitors(
    day,
    reputation,
    customers,
    merchantOffers,
    ownedScrollIds,
    completedScrollIds,
    formulaIds,
    orderIds,
    characterIds,
    { chapter: step.chapter, visitorId: getProgressionVisitorId(step) },
    undefined,
    true,
  ).map((visit): ShopVisitView => visit.type === 'customer'
    ? customerVisit(visit.customer)
    : {
        id: visit.merchant.id,
        kind: 'merchant',
        name: visit.merchant.name,
        label: visit.merchant.role,
        description: visit.merchant.dialogue,
        request: visit.merchant.offerIds.map(id => offerById.get(id)?.title ?? id).join(' · '),
      })
  const lessons = getCharacterLessonOfferIds(
    step,
    progression,
    characterIds,
    [],
    day,
  )

  if (lessons.length > 0 && isCharacterMerchantDay(day))
    queue.push(calligrapherVisit(lessons))

  const candidates = customers
    .filter(customer => !customer.campaign && customer.kind !== 'story')
    .map(customer => ({
      customer,
      blockers: getWalkInCustomerBlockers(
        customer,
        reputation,
        availability,
        step.chapter,
      ),
    }))
  const roster = getShopRoster(day, step.chapter)

  return {
    queue,
    roster,
    eligible: candidates.filter(({ blockers }) => !blockers.reputation && !blockers.request),
    blocked: candidates.filter(({ blockers }) => blockers.reputation || blockers.request),
  }
}

export function getStepConnections(step: ProgressionStepData) {
  const scroll = step.grants?.scroll ? scrollById.get(step.grants.scroll) : undefined
  const targets = scroll ? [scroll.targetCharacterId] : step.newCharacters

  return targets.flatMap((id) => {
    const character = characterById.get(id)

    if (!character?.components.length)
      return []

    return [{ character, label: scroll?.title ?? 'Компоненты знака' }]
  })
}

export function getComponents(ids: readonly string[]) {
  return ids.map(id => ({ id: characterBySymbol.get(id)?.id ?? id, char: characterBySymbol.get(id)?.char ?? id }))
}

export function previewCombinations(
  step: ProgressionStepData,
  progression: ProgressionState,
  characterIds: readonly string[],
  completedScrollIds: readonly string[],
  tutorial: TutorialFrame | undefined,
) {
  const known = new Set(characterIds)
  const sections = openProgressionSections(progression)
  const free = isFreeSynthesisAvailable(step, sections)
  const counts = getStudyChapterCounts(allCharacters, known)
  const owned = new Set(tutorial?.ownedScrollIds ?? (step.grants?.scroll && step.grants.scrollSource !== 'merchant' ? [step.grants.scroll] : []))
  const readyScrolls = mysteryScrolls.flatMap((scroll) => {
    if (completedScrollIds.includes(scroll.id) || (!owned.has(scroll.id) && !isStudyScrollDiscovered(scroll, counts)))
      return []

    const target = characterById.get(scroll.targetCharacterId)

    return target && canSynthesizeProgressionCharacter(target.id, characterIds) && hasUnlockedStudyComponents(target, known, characterBySymbol)
      ? [{ character: target, label: scroll.title }]
      : []
  })
  const freeCombinations = !free
    ? []
    : composites
        .filter(character => !scrollTargetIds.has(character.id) && !known.has(character.id)
          && canSynthesizeProgressionCharacter(character.id, characterIds)
          && hasUnlockedStudyComponents(character, known, characterBySymbol))
        .map(character => ({ character, label: 'Свободный синтез' }))

  return [...readyScrolls, ...freeCombinations]
}
