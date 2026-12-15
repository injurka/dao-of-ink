import type { CustomerData, ProgressionStepData } from '@dao-of-ink/data'
import type { ProgressionState } from '@dao-of-ink/domain'
import { allCharacters, customers, getChapterSteps, merchantOffers, mysteryScrolls } from '@dao-of-ink/data'
import {
  CHAPTER_ZERO_HINTS,
  completedActionCounts,
  createProgressionState,
  currentProgressionStep,
  FIRST_AMULET_CHARACTERS,
  FIRST_SCROLL_COMPLETION_REPUTATION,
  getChapterZeroCustomerId,
  getChapterZeroSpecialOfferId,
  getChapterZeroStage,
  getCharacterLessonOfferIds,
  isRequirementSatisfied,
  recordProgressionAction,
} from '@dao-of-ink/domain'

/**
 * Маршрут главы 0.
 *
 * Последовательность этапов не задаётся списком: её ведёт `getChapterZeroStage`,
 * а действия берутся из требований плана, уроков каллиграфа и товаров монаха.
 * Список ниже описывает только то, чего нет в данных игры: подсказки интерфейса
 * и таблички на полке. Новый этап в домене сразу потребует правила в `stageRules`
 * (тип `Record<ChapterZeroStage, …>` не даст забыть), а изменение шага или знака
 * подхватится из `@dao-of-ink/data` само.
 */

type ChapterZeroStage = NonNullable<ReturnType<typeof getChapterZeroStage>>

interface TutorialFacts {
  day: number
  reputation: number
  seenHints: string[]
  unlockedCharacters: string[]
  ownedScrollIds: string[]
  completedScrollIds: string[]
  craftedAmulets: string[]
  ownsSvo: boolean
  tablets: Record<string, number>
  progression: ProgressionState
}

export interface TutorialFrame extends TutorialFacts {
  id: string
  stage: ChapterZeroStage
  title: string
  /** Действие игрока, которое ведёт из этого этапа в следующий. */
  action: string
  step: ProgressionStepData
  waterTablets: number
  hasSvoTablets: boolean
  after: TutorialFacts
  activity: Activity
}

type Activity = 'Лавка' | 'Каллиграфия' | 'Книга Дао' | 'Свитки' | 'Амулеты' | 'Новый день'

interface StageContext {
  facts: TutorialFacts
  step: ProgressionStepData
  stage: ChapterZeroStage
}

interface TutorialAdvance {
  id?: string
  facts: TutorialFacts
  title: string
  action: string
  activity: Activity
}

interface StageRule {
  (context: StageContext): TutorialAdvance
}

const characterById = new Map(allCharacters.map(character => [character.id, character]))
const customerById = new Map(customers.map(customer => [customer.id, customer]))
const offerById = new Map(merchantOffers.map(offer => [offer.id, offer]))
const scrollById = new Map(mysteryScrolls.map(scroll => [scroll.id, scroll]))
const moonPayment = ['R-shui', 'R-ri']

function glyph(id: string | undefined): string {
  return (id && characterById.get(id)?.char) || id || '?'
}

function tabletsOf(facts: TutorialFacts, id: string): number {
  return facts.tablets[id] ?? 0
}

function hasSvoTablets(facts: TutorialFacts): boolean {
  return FIRST_AMULET_CHARACTERS.every(id => tabletsOf(facts, id) > 0)
}

function addHint(facts: TutorialFacts, hint: string): TutorialFacts {
  if (facts.seenHints.includes(hint))
    return facts

  return { ...facts, seenHints: [...facts.seenHints, hint] }
}

function unlock(facts: TutorialFacts, id: string): TutorialFacts {
  return facts.unlockedCharacters.includes(id)
    ? facts
    : { ...facts, unlockedCharacters: [...facts.unlockedCharacters, id] }
}

function addTablet(facts: TutorialFacts, id: string, amount = 1): TutorialFacts {
  const quantity = tabletsOf(facts, id) + amount

  if (quantity < 0)
    throw new Error(`Tutorial: не хватает табличек ${id}`)

  return { ...facts, tablets: { ...facts.tablets, [id]: quantity } }
}

function consumeTablets(facts: TutorialFacts, ids: readonly string[]): TutorialFacts {
  return ids.reduce((state, id) => addTablet(state, id, -1), facts)
}

function addReputation(facts: TutorialFacts, customer: CustomerData | undefined): TutorialFacts {
  return customer ? { ...facts, reputation: facts.reputation + customer.reward.reputation } : facts
}

/** Выполнить действие плана и обновить вытекающие из него факты. */
function applyPlanAction(facts: TutorialFacts, actionId: string): TutorialFacts {
  const [kind, subject] = actionId.split(':', 2)
  let next = { ...facts, progression: recordProgressionAction(facts.progression, actionId) }

  if (kind === 'trace')
    next = addTablet(next, subject)

  if (kind === 'sell')
    next = addTablet(next, subject, -1)

  if (kind === 'scroll') {
    const target = characterById.get(scrollById.get(subject)?.targetCharacterId ?? '')

    if (target) {
      const ingredients = target.components.map(symbol =>
        characterById.get(symbol)?.id ?? allCharacters.find(character => character.char === symbol)?.id ?? symbol)

      next = addTablet(unlock(consumeTablets(next, ingredients), target.id), target.id)
      next = {
        ...next,
        completedScrollIds: [...next.completedScrollIds, subject],
        reputation: next.reputation + FIRST_SCROLL_COMPLETION_REPUTATION,
      }
    }
  }

  if (kind === 'amulet') {
    next = consumeTablets(next, FIRST_AMULET_CHARACTERS)
    next = { ...next, craftedAmulets: [...next.craftedAmulets, subject] }
  }

  return next
}

/** Первое незакрытое требование шага задаёт действие, которое двигает маршрут. */
function nextRequirementAction(step: ProgressionStepData, progression: ProgressionState): string {
  const counts = completedActionCounts(progression)
  const requirement = step.requirements.find(entry => !isRequirementSatisfied(entry, counts))
  const actionId = requirement?.actions[0]

  if (!actionId)
    throw new Error(`Tutorial: у шага ${step.id} нет невыполненного требования`)

  return actionId
}

function describePlanAction(actionId: string): string {
  const [kind, subject] = actionId.split(':', 2)

  switch (kind) {
    case 'trace':
      return `Написать ${glyph(subject)} по образцу`
    case 'sell':
      return `Отдать табличку ${glyph(subject)} гостю`
    case 'guide':
      return 'Открыть разбор знака в Книге Дао'
    case 'visit': {
      const customer = customerById.get(subject!)

      return customer ? `Выполнить просьбу · ${customer.name}` : 'Выполнить просьбу гостя'
    }
    case 'scroll': {
      const scroll = scrollById.get(subject!)
      const target = scroll && characterById.get(scroll.targetCharacterId)
      const components = target?.components.map(id => glyph(id)).join(' и ')

      return scroll && components
        ? `Сложить ${components} в «${scroll.title}»`
        : `Собрать «${scroll?.title ?? subject}»`
    }
    case 'amulet':
      return `Запечатать ${subject}`
    default:
      return actionId
  }
}

/** Действие, которое закрывает первое незакрытое требование текущего шага. */
function planRule(title: string | ((context: StageContext, actionId: string) => string), activity: Activity): StageRule {
  return (context) => {
    const actionId = nextRequirementAction(context.step, context.facts.progression)
    let facts = applyPlanAction(context.facts, actionId)
    const [kind, subject] = actionId.split(':', 2)
    let action = describePlanAction(actionId)

    if (kind === 'sell') {
      const customerId = getChapterZeroCustomerId(context.stage, context.step)
      const customer = customerId ? customerById.get(customerId) : undefined

      facts = addReputation(facts, customer)

      if (customer)
        action = `Отдать табличку ${glyph(subject)} · ${customer.name}`
    }

    if (kind === 'visit') {
      const customer = customerById.get(subject)
      const requested = customer?.acceptedItemIds[0]

      facts = addReputation(requested ? consumeTablets(facts, [requested]) : facts, customer)
    }

    return {
      facts,
      title: typeof title === 'function' ? title(context, actionId) : title,
      action,
      activity,
    }
  }
}

function scrollTargetOf(actionId: string) {
  const scroll = scrollById.get(actionId.split(':', 2)[1] ?? '')

  return scroll ? characterById.get(scroll.targetCharacterId) : undefined
}

function hintRule(
  hint: string,
  title: string,
  action: string,
  activity: Activity = 'Лавка',
): StageRule {
  return context => ({ facts: addHint(context.facts, hint), title, action, activity })
}

interface LessonOptions {
  title: (glyph: string) => string
  action: (glyph: string) => string
}

function lessonRule(options: LessonOptions): StageRule {
  return (context) => {
    const [characterId] = getCharacterLessonOfferIds(
      context.step,
      context.facts.progression,
      context.facts.unlockedCharacters,
      context.facts.seenHints,
      context.facts.day,
    )

    if (!characterId)
      throw new Error(`Tutorial: на этапе ${context.stage} каллиграф не предлагает урок`)

    let facts = unlock(context.facts, characterId)
    facts = { ...facts, progression: recordProgressionAction(facts.progression, `lesson:${characterId}`) }
    const char = glyph(characterId)

    return {
      facts,
      title: options.title(char),
      action: options.action(char),
      activity: 'Лавка',
    }
  }
}

/** Покупка особого товара монаха: свиток или трафарет из данных предложения. */
function offerRule(prefix: string): StageRule {
  return (context) => {
    const offerId = getChapterZeroSpecialOfferId(context.stage, hasSvoTablets(context.facts))
    const offer = offerId ? offerById.get(offerId) : undefined

    if (!offer)
      throw new Error(`Tutorial: на этапе ${context.stage} монах не предлагает товар`)

    let facts = context.facts

    if (offer.scrollId)
      facts = { ...facts, ownedScrollIds: [...new Set([...facts.ownedScrollIds, offer.scrollId])] }

    if (offer.formulaId)
      facts = { ...facts, ownsSvo: true }

    return {
      facts,
      title: `${prefix} «${offer.title}»`,
      action: `Купить «${offer.title}» у каллиграфа`,
      activity: 'Лавка',
    }
  }
}

function writeTablets(facts: TutorialFacts, id: string, count = 1): TutorialAdvance {
  const written = applyPlanAction(facts, `trace:${id}`)

  return {
    id: `write-${id}`,
    facts: count === 1 ? written : addTablet(written, id, count - 1),
    title: `Подготовка ${glyph(id)}`,
    action: count === 1 ? `Написать табличку ${glyph(id)} по образцу` : `Написать ${glyph(id)} и получить ${count} таблички`,
    activity: 'Каллиграфия',
  }
}

function withTablets(ids: readonly string[], rule: StageRule): StageRule {
  return (context) => {
    const missing = ids.find(id => tabletsOf(context.facts, id) === 0)

    return missing ? writeTablets(context.facts, missing) : rule(context)
  }
}

const sunOrder = planRule('Передача солнца', 'Лавка')
const moonLesson = lessonRule({
  title: char => `Обмен на урок ${char}`,
  action: char => `Отдать по одной табличке 水 и 日 за урок ${char}`,
})

const stageRules: Record<ChapterZeroStage, StageRule> = {
  'welcome': hintRule(CHAPTER_ZERO_HINTS.welcome, 'Приветствие', 'Открыть лавку'),
  'water-lesson': lessonRule({
    title: char => `Первый урок ${char}`,
    action: char => `Принять бесплатный урок ${char} у каллиграфа`,
  }),
  'water-writing': planRule((_context, actionId) => `Первая пропись ${glyph(actionId.split(':', 2)[1])}`, 'Каллиграфия'),
  'shelf': hintRule(CHAPTER_ZERO_HINTS.shelf, 'Полка табличек', 'Посмотреть, где лежат таблички'),
  'water-sale': planRule('Первая продажа', 'Лавка'),
  'resources': hintRule(CHAPTER_ZERO_HINTS.resources, 'Ресурсы и прогресс', 'Открыть и прочитать подсказку о меди и Дао'),
  'sun-lesson': lessonRule({
    title: char => `Урок ${char}`,
    action: char => `Купить урок ${char} у каллиграфа`,
  }),
  'dawn': (context) => {
    const day = context.facts.day + 1

    return {
      facts: { ...context.facts, day },
      title: 'Первый рассвет',
      action: `Открыть день ${day}`,
      activity: 'Новый день',
    }
  },
  'memory': hintRule(
    CHAPTER_ZERO_HINTS.memory,
    'Письмо по памяти',
    'Открыть вкладку «Память»',
    'Каллиграфия',
  ),
  'review': hintRule(
    CHAPTER_ZERO_HINTS.review,
    'Повторение',
    'Открыть вкладку «Повторение»',
    'Каллиграфия',
  ),
  'book': planRule('Книга Дао', 'Книга Дао'),
  'sun-order': context => tabletsOf(context.facts, 'R-ri') === 0 ? writeTablets(context.facts, 'R-ri', 3) : sunOrder(context),
  'moon-barter': withTablets(moonPayment, (context) => {
    const lesson = moonLesson(context)

    return { ...lesson, facts: consumeTablets(lesson.facts, moonPayment) }
  }),
  'moon-writing': planRule((_context, actionId) => `Первая пропись ${glyph(actionId.split(':', 2)[1])}`, 'Каллиграфия'),
  'ming-purchase': offerRule('Покупка'),
  'ming-scroll': withTablets(['R-ri', 'R-yue'], planRule((_context, actionId) => {
    const target = scrollTargetOf(actionId)

    return target ? `Сборка ${target.char}` : 'Сборка знака'
  }, 'Свитки')),
  'svo-lesson': lessonRule({
    title: char => `Урок ${char}`,
    action: char => `Купить урок ${char} у каллиграфа`,
  }),
  'svo-lesson-writing': planRule((_context, actionId) => `Первая пропись ${glyph(actionId.split(':', 2)[1])}`, 'Каллиграфия'),
  'svo-preparation': ({ facts }) => {
    const missing = FIRST_AMULET_CHARACTERS.find(id => tabletsOf(facts, id) === 0)

    if (!missing)
      throw new Error('Tutorial: таблички для трафарета уже собраны')

    return writeTablets(facts, missing)
  },
  'svo-purchase': offerRule('Покупка'),
  'svo-assembly': planRule('Первый амулет', 'Амулеты'),
}

function createFacts(): TutorialFacts {
  return {
    day: 1,
    reputation: 0,
    seenHints: [],
    unlockedCharacters: [],
    ownedScrollIds: [],
    completedScrollIds: [],
    craftedAmulets: [],
    ownsSvo: false,
    tablets: {},
    progression: createProgressionState(),
  }
}

function toStageInput(facts: TutorialFacts, step: ProgressionStepData) {
  return {
    step,
    progression: facts.progression,
    day: facts.day,
    seenHints: facts.seenHints,
    unlockedCharacters: facts.unlockedCharacters,
    ownedScrollIds: facts.ownedScrollIds,
    ownsSvo: facts.ownsSvo,
    hasSvoTablets: hasSvoTablets(facts),
    waterTablets: tabletsOf(facts, 'R-shui'),
  }
}

function makeFrame(
  stage: ChapterZeroStage,
  step: ProgressionStepData,
  facts: TutorialFacts,
  advance: TutorialAdvance,
): TutorialFrame {
  return {
    ...facts,
    id: advance.id ? `${stage}-${advance.id}` : stage,
    stage,
    step,
    title: advance.title,
    action: advance.action,
    waterTablets: tabletsOf(facts, 'R-shui'),
    hasSvoTablets: hasSvoTablets(facts),
    after: advance.facts,
    activity: advance.activity,
  }
}

export const TUTORIAL_STAGES = Object.keys(stageRules) as ChapterZeroStage[]

/**
 * Пройти главу 0 по этапам домена. Порядок выводится из `getChapterZeroStage`,
 * действия — из требований плана, поэтому правки данных не требуют правок здесь.
 */
export function buildTutorialRoute(steps: readonly ProgressionStepData[] = getChapterSteps(0)): TutorialFrame[] {
  let facts = createFacts()
  const frames: TutorialFrame[] = []

  while (frames.length < 256) {
    const step = currentProgressionStep(facts.progression, steps)

    if (!step)
      return frames

    const stage = getChapterZeroStage(toStageInput(facts, step))

    if (!stage)
      throw new Error(`Tutorial: домен не выбрал этап для шага ${step.id}`)

    const advance = stageRules[stage]({ facts, step, stage })

    if (advance.facts === facts)
      throw new Error(`Tutorial: этап ${stage} не продвигает состояние`)

    frames.push(makeFrame(
      stage,
      step,
      facts,
      advance,
    ))
    facts = advance.facts
  }

  throw new Error('Tutorial: маршрут не завершился за 256 этапов')
}

export const tutorialRoute = buildTutorialRoute()
export type TutorialFrameStage = ChapterZeroStage
