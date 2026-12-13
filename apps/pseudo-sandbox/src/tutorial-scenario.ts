import { getChapterSteps, progressionActions } from '@dao-of-ink/data'
import { createProgressionState, currentProgressionStep, getChapterZeroStage } from '@dao-of-ink/domain'

interface TutorialMilestone {
  id: NonNullable<ReturnType<typeof getChapterZeroStage>>
  title: string
  action: string
  after: Partial<TutorialFacts>
}

interface TutorialFacts {
  day: number
  reputation: number
  seenHints: string[]
  unlockedCharacters: string[]
  ownedScrollIds: string[]
  ownsSvo: boolean
  hasSvoTablets: boolean
  waterTablets: number
  actionIds: string[]
}

const {
  trace,
  sell,
  lesson,
  guide,
  visit,
} = progressionActions
const waterTrace = trace('R-shui').id
const waterSale = sell('R-shui').id
const sunLesson = lesson('R-ri').id
const bookGuide = guide('book-water').id
const sunOrder = visit('NPC-farmer-day2-sun').id
const moonLesson = lesson('R-yue').id
const moonTrace = trace('R-yue').id
const lightScroll = progressionActions.scroll('scroll-ming').id
const beforeLight = [waterTrace, waterSale, sunLesson, bookGuide, sunOrder, moonLesson, moonTrace]
const afterLight = [...beforeLight, lightScroll]
const afterSubject = [...afterLight, trace('R-ni').id]
const afterVerb = [...afterSubject, trace('R-he').id]

const milestones: TutorialMilestone[] = [
  { id: 'welcome', title: 'Приветствие', action: 'Открыть лавку', after: { seenHints: ['ch0-welcome'] } },
  { id: 'water-lesson', title: 'Первый урок 水', action: 'Принять бесплатный урок у каллиграфа', after: { unlockedCharacters: ['R-shui'] } },
  { id: 'water-writing', title: 'Первая пропись', action: 'Написать 水 по образцу и получить табличку', after: { actionIds: [waterTrace], waterTablets: 1 } },
  { id: 'shelf', title: 'Полка табличек', action: 'Посмотреть, где лежат таблички', after: { seenHints: ['ch0-welcome', 'ch0-shelf'] } },
  { id: 'water-sale', title: 'Первая продажа', action: 'Отдать табличку 水 крестьянину Ли', after: { actionIds: [waterTrace, waterSale], waterTablets: 0, reputation: 6 } },
  { id: 'resources', title: 'Ресурсы и прогресс', action: 'Открыть и прочитать подсказку о меди и Дао', after: { seenHints: ['ch0-welcome', 'ch0-shelf', 'ch0-resources'] } },
  { id: 'sun-lesson', title: 'Урок 日', action: 'Купить урок за 2 меди', after: { actionIds: [waterTrace, waterSale, sunLesson], unlockedCharacters: ['R-shui', 'R-ri'] } },
  { id: 'dawn', title: 'Первый рассвет', action: 'Открыть День 2', after: { day: 2 } },
  { id: 'memory', title: 'Письмо по памяти', action: 'Открыть вкладку «Память»', after: { seenHints: ['ch0-memory'] } },
  { id: 'review', title: 'Повторение', action: 'Открыть вкладку «Повторение»', after: { seenHints: ['ch0-memory', 'ch0-review'] } },
  { id: 'book', title: 'Книга Дао', action: 'Открыть карточку 水 в ветви «Природа и стихии»', after: { actionIds: [waterTrace, waterSale, sunLesson, bookGuide] } },
  { id: 'sun-order', title: 'Солнце для рассады', action: 'Написать 日 и отдать одну табличку Ли', after: { actionIds: [waterTrace, waterSale, sunLesson, bookGuide, sunOrder], reputation: 10 } },
  { id: 'moon-barter', title: 'Обмен на урок 月', action: 'Отдать по одной табличке 水 и 日 каллиграфу', after: { actionIds: [waterTrace, waterSale, sunLesson, bookGuide, sunOrder, moonLesson], unlockedCharacters: ['R-shui', 'R-ri', 'R-yue'] } },
  { id: 'moon-writing', title: 'Первая пропись 月', action: 'Написать 月 по образцу', after: { actionIds: beforeLight } },
  { id: 'ming-purchase', title: 'Покупка Свитка Света', action: 'Купить Свиток Света у каллиграфа за 2 меди', after: { ownedScrollIds: ['scroll-ming'] } },
  { id: 'ming-scroll', title: 'Сборка 明', action: 'Сложить 日 слева и 月 справа в Свитке Света', after: { actionIds: afterLight, unlockedCharacters: ['R-shui', 'R-ri', 'R-yue', 'C-ming'] } },
  { id: 'svo-lesson', title: 'Урок 你', action: 'Купить урок «ты»', after: { unlockedCharacters: ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-ni'] } },
  { id: 'svo-lesson-writing', title: 'Первая пропись 你', action: 'Написать 你', after: { actionIds: afterSubject } },
  { id: 'svo-lesson', title: 'Урок 喝', action: 'Купить урок «пить»', after: { unlockedCharacters: ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-ni', 'R-he'] } },
  { id: 'svo-lesson-writing', title: 'Первая пропись 喝', action: 'Написать 喝', after: { actionIds: afterVerb } },
  { id: 'svo-preparation', title: 'Подготовка табличек', action: 'Восполнить 水, чтобы на полке были 你、喝、水', after: { hasSvoTablets: true } },
  { id: 'svo-purchase', title: 'Покупка трафарета', action: 'Купить «Простую фразу (SVO)»', after: { ownsSvo: true } },
  { id: 'svo-assembly', title: 'Первый амулет', action: 'Запечатать 你喝水', after: { actionIds: [...afterVerb, progressionActions.amulet('你喝水').id] } },
]

function buildTutorialRoute() {
  let facts: TutorialFacts = {
    day: 1,
    reputation: 0,
    seenHints: [],
    unlockedCharacters: [],
    ownedScrollIds: [],
    ownsSvo: false,
    hasSvoTablets: false,
    waterTablets: 0,
    actionIds: [],
  }
  const steps = getChapterSteps(0)

  return milestones.map(({ after, ...milestone }) => {
    const progression = { ...createProgressionState(), completedActionIds: facts.actionIds }
    const step = currentProgressionStep(progression, steps)!
    const scenario = { ...facts, step, progression }
    const stage = getChapterZeroStage(scenario)
    facts = { ...facts, ...after }

    return { ...milestone, ...scenario, stage } as const
  })
}

export const tutorialRoute = buildTutorialRoute()
export type TutorialFrame = typeof tutorialRoute[number]
