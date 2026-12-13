import type { CharacterData } from '../types'

/**
 * План постепенного обучения: глава разбита на учебные шаги, а не на календарные дни.
 *
 * Шаг описывает, что игрок делает руками, и какое действие закрывает шаг.
 * Игровой день идёт отдельно (SRS, экономика, смена), а шаг удерживается до
 * выполнения обязательных действий — это правило из
 * `docs/detailed/01 pacing and chapters.md`.
 */

export type ProgressionActionKind = 'trace' | 'recall' | 'sell' | 'scroll' | 'amulet'

export interface ProgressionAction {
  /** Устойчивый ID действия в сохранении: `kind:subject`. */
  id: string
  kind: ProgressionActionKind
  /** Знак, свиток, формула или точная надпись амулета, с которыми связано действие. */
  subject: string
}

function action(kind: ProgressionActionKind, subject: string): ProgressionAction {
  return { id: `${kind}:${subject}`, kind, subject }
}

/** Действия первой главы: пропись по образцу, повторение по памяти, сделка, свиток, амулет. */
export const progressionActions = {
  trace: (characterId: string) => action('trace', characterId),
  recall: (characterId: string) => action('recall', characterId),
  sell: (characterId: string) => action('sell', characterId),
  scroll: (scrollId: string) => action('scroll', scrollId),
  amulet: (text: string) => action('amulet', text),
} as const

export interface ProgressionRequirement {
  /** Требование закрыто, если игрок выполнил хотя бы одно из перечисленных действий. */
  actions: string[]
  /**
   * Сколько раз действие нужно выполнить. Смена повторения требует вторую пропись
   * по памяти, поэтому один и тот же факт считается по количеству.
   */
  count?: number
}

/** Разделы интерфейса, которые открывает шаг. */
export type ProgressionSection
  = | 'calligraphy'
    | 'counter'
    | 'known-shelf'
    | 'scrolls'
    | 'amulets'
    | 'orders-board'
    | 'free-synthesis'

export interface ProgressionStepData {
  /** Устойчивый ID шага: `ch1-step01`. */
  id: string
  chapter: number
  /** Номер смены внутри главы, начиная с 1. */
  shift: number
  title: string
  /** Новые знаки шага: доступны для прописи с первой попытки, но ещё не в запасе. */
  newCharacters: string[]
  requirements: ProgressionRequirement[]
  /** Что открывается вместе с шагом. */
  grants?: {
    scroll?: string
    formula?: string
    sections?: ProgressionSection[]
  }
  /** Необязательный шаг не держит выход из главы. */
  optional?: boolean
}

function requirement(...actions: string[]): ProgressionRequirement {
  return { actions }
}

/** Повторение, которое должно случиться ещё раз: вода на второй и девятой смене. */
function repeated(count: number, ...actions: string[]): ProgressionRequirement {
  return { actions, count }
}

function step(
  chapter: number,
  shift: number,
  title: string,
  newCharacters: string[],
  requirements: ProgressionRequirement[],
  grants?: ProgressionStepData['grants'],
  optional?: boolean,
): ProgressionStepData {
  return {
    id: `ch${chapter}-step${String(shift).padStart(2, '0')}`,
    chapter,
    shift,
    title,
    newCharacters,
    requirements,
    ...(grants ? { grants } : {}),
    ...(optional ? { optional: true } : {}),
  }
}

const trace = progressionActions.trace
const recall = progressionActions.recall
const sell = progressionActions.sell
const scroll = progressionActions.scroll
const amulet = progressionActions.amulet

/** Глава 1. «Чай под дождём» — 14 смен, 11 знаков, три смены без нового знака. */
const chapterOne: ProgressionStepData[] = [
  step(
    1,
    1,
    'Вода у чайного навеса',
    ['R-shui'],
    [
      requirement(trace('R-shui').id),
      requirement(sell('R-shui').id),
    ],
    { sections: ['calligraphy', 'counter'] },
  ),
  step(
    1,
    2,
    'Вспомнить воду',
    [],
    [requirement(recall('R-shui').id)],
    { sections: ['known-shelf'] },
  ),
  step(
    1,
    3,
    'Солнце',
    ['R-ri'],
    [requirement(trace('R-ri').id)],
  ),
  step(
    1,
    4,
    'Луна',
    ['R-yue'],
    [requirement(trace('R-yue').id)],
  ),
  step(
    1,
    5,
    'Свиток Света',
    ['C-ming'],
    [
      requirement(scroll('scroll-ming').id),
      requirement(trace('C-ming').id),
    ],
    { scroll: 'scroll-ming', sections: ['scrolls'] },
  ),
  step(
    1,
    6,
    'Женщина',
    ['R-nv'],
    [
      requirement(trace('R-nv').id),
      requirement(recall('C-ming').id),
    ],
  ),
  step(
    1,
    7,
    'Ребёнок',
    ['R-zi'],
    [requirement(trace('R-zi').id)],
  ),
  step(
    1,
    8,
    'Свиток Добра',
    ['C-hao'],
    [
      requirement(scroll('scroll-hao').id),
      requirement(trace('C-hao').id),
    ],
    { scroll: 'scroll-hao' },
  ),
  step(
    1,
    9,
    'Повторение после перерыва',
    [],
    [
      repeated(2, recall('R-shui').id),
      repeated(2, recall('C-ming').id, recall('C-hao').id),
    ],
  ),
  step(
    1,
    10,
    'Ты',
    ['R-ni'],
    [requirement(trace('R-ni').id)],
  ),
  step(
    1,
    11,
    'Пить',
    ['R-he'],
    [requirement(trace('R-he').id)],
  ),
  step(
    1,
    12,
    'Чай',
    ['R-cha'],
    [requirement(trace('R-cha').id)],
  ),
  step(
    1,
    13,
    'Вопросительная частица',
    ['C-ma'],
    [
      requirement(trace('C-ma').id),
      requirement(amulet('你喝茶吗').id),
    ],
    { formula: 'F-question', sections: ['amulets'] },
  ),
  step(
    1,
    14,
    'Второй амулет',
    [],
    [requirement(amulet('你喝水吗').id)],
  ),
]

/** Глава 2. «Вещи переправы» — 9 смен, 9 знаков. */
const chapterTwo: ProgressionStepData[] = [
  step(
    2,
    1,
    'Метка у берега',
    ['R-men'],
    [requirement(trace('R-men').id)],
  ),
  step(
    2,
    2,
    'Книга',
    ['R-shu'],
    [requirement(trace('R-shu').id)],
  ),
  step(
    2,
    3,
    'Я',
    ['R-wo'],
    [requirement(trace('R-wo').id)],
  ),
  step(
    2,
    4,
    'Принадлежность',
    ['C-de'],
    [requirement(trace('C-de').id)],
    { formula: 'F-possession' },
  ),
  step(
    2,
    5,
    'Моя книга',
    [],
    [
      requirement(amulet('我的书').id),
      requirement(recall('C-ming').id, recall('C-hao').id),
    ],
  ),
  step(
    2,
    6,
    'Купить рыбу',
    ['R-mai', 'R-yu-fish'],
    [
      requirement(trace('R-mai').id),
      requirement(trace('R-yu-fish').id),
    ],
  ),
  step(
    2,
    7,
    'Он и она',
    ['R-ta', 'C-t-11'],
    [
      requirement(trace('R-ta').id),
      requirement(trace('C-t-11').id),
    ],
  ),
  step(
    2,
    8,
    'Отрицание',
    ['R-bu'],
    [requirement(trace('R-bu').id)],
  ),
  step(
    2,
    9,
    'Твоя вода',
    [],
    [requirement(amulet('你的水').id)],
  ),
]

/** Глава 3. «Колокол тумана» — 10 смен, 12 знаков, свиток с повторяющимся ключом. */
const chapterThree: ProgressionStepData[] = [
  step(
    3,
    1,
    'Холм',
    ['R-shan'],
    [requirement(trace('R-shan').id)],
  ),
  step(
    3,
    2,
    'Высокий',
    ['C-hn-4', 'C-go-5'],
    [
      requirement(trace('C-hn-4').id),
      requirement(trace('C-go-5').id),
    ],
  ),
  step(
    3,
    3,
    'Большой',
    ['R-da'],
    [requirement(trace('R-da').id)],
  ),
  step(
    3,
    4,
    'Ветер',
    ['R-feng'],
    [requirement(trace('R-feng').id)],
    { formula: 'F-degree' },
  ),
  step(
    3,
    5,
    'Гора высокая',
    [],
    [requirement(amulet('山很高').id)],
  ),
  step(
    3,
    6,
    'Погода',
    ['R-yu', 'R-tian'],
    [
      requirement(trace('R-yu').id),
      requirement(trace('R-tian').id),
    ],
  ),
  step(
    3,
    7,
    'Направление',
    ['R-lai', 'R-qu'],
    [
      requirement(trace('R-lai').id),
      requirement(trace('R-qu').id),
    ],
  ),
  step(
    3,
    8,
    'Идти',
    ['C-zu-6', 'R-ren'],
    [
      requirement(trace('C-zu-6').id),
      requirement(trace('R-ren').id),
    ],
  ),
  step(
    3,
    9,
    'Свиток Следования',
    ['C-cong'],
    [
      requirement(scroll('scroll-cong').id),
      requirement(trace('C-cong').id),
    ],
    { scroll: 'scroll-cong' },
  ),
  step(
    3,
    10,
    'Сильный ветер',
    [],
    [requirement(amulet('风很大').id)],
  ),
]

/** Глава 4. «Замысел школы» — 10 смен, 11 знаков и факультативный 火. */
const chapterFour: ProgressionStepData[] = [
  step(
    4,
    1,
    'Учёба',
    ['R-xue'],
    [requirement(trace('R-xue').id)],
  ),
  step(
    4,
    2,
    'Хотеть',
    ['C-yo-5'],
    [requirement(trace('C-yo-5').id)],
  ),
  step(
    4,
    3,
    'Смотреть',
    ['R-kan'],
    [requirement(trace('R-kan').id)],
  ),
  step(
    4,
    4,
    'Замысел',
    [],
    [requirement(amulet('我要买书').id)],
    { formula: 'F-modal' },
  ),
  step(
    4,
    5,
    'Сейчас нет',
    ['R-jin-now', 'R-mei'],
    [
      requirement(trace('R-jin-now').id),
      requirement(trace('R-mei').id),
    ],
  ),
  step(
    4,
    6,
    'Дом и конь',
    ['R-jia', 'R-ma'],
    [
      requirement(trace('R-jia').id),
      requirement(trace('R-ma').id),
    ],
  ),
  step(
    4,
    7,
    'Рис и есть',
    ['R-mi', 'R-chi'],
    [
      requirement(trace('R-mi').id),
      requirement(trace('R-chi').id),
    ],
  ),
  step(
    4,
    8,
    'Еда и сердце',
    ['C-fn-7', 'R-xin'],
    [
      requirement(trace('C-fn-7').id),
      requirement(trace('R-xin').id),
    ],
  ),
  step(
    4,
    9,
    'Очаг',
    ['R-huo'],
    [requirement(trace('R-huo').id)],
    undefined,
    true,
  ),
  step(
    4,
    10,
    'Хочу почитать',
    [],
    [requirement(amulet('我要看书').id)],
  ),
]

function validatePlan(plan: readonly ProgressionStepData[]): readonly ProgressionStepData[] {
  const stepIds = new Set<string>()
  const actionIds = new Set<string>()

  for (const entry of plan) {
    if (stepIds.has(entry.id))
      throw new Error(`Progression: duplicate step id ${entry.id}`)

    stepIds.add(entry.id)

    if (!Number.isSafeInteger(entry.chapter) || !Number.isSafeInteger(entry.shift) || entry.shift < 1)
      throw new Error(`Progression: invalid position for ${entry.id}`)

    if (entry.requirements.length === 0)
      throw new Error(`Progression: step ${entry.id} has no requirements`)

    for (const item of entry.requirements) {
      if (item.actions.length === 0)
        throw new Error(`Progression: empty requirement in ${entry.id}`)

      if (item.count !== undefined && (!Number.isSafeInteger(item.count) || item.count < 1))
        throw new Error(`Progression: invalid requirement count in ${entry.id}`)

      for (const id of item.actions) {
        if (!/^[a-z]+:.+$/.test(id))
          throw new Error(`Progression: malformed action id ${id} in ${entry.id}`)

        actionIds.add(id)
      }
    }
  }

  const chapters = [...new Set(plan.map(entry => entry.chapter))]

  for (const chapter of chapters) {
    const shifts = plan.filter(entry => entry.chapter === chapter).map(entry => entry.shift)

    if (shifts.some((shift, index) => shift !== index + 1))
      throw new Error(`Progression: chapter ${chapter} shifts are not contiguous`)
  }

  return [...plan]
}

/** План шагов. Проверяется при загрузке: дубли, разрывы в нумерации и пустые требования падают сразу. */
export const progressionPlan: readonly ProgressionStepData[] = validatePlan([
  ...chapterOne,
  ...chapterTwo,
  ...chapterThree,
  ...chapterFour,
])

/** Все действия, которые план вообще умеет засчитывать. */
export function progressionActionIds(plan: readonly ProgressionStepData[] = progressionPlan): string[] {
  return [...new Set(plan.flatMap(entry => entry.requirements.flatMap(item => item.actions)))]
}

export function getChapterSteps(chapter: number, plan: readonly ProgressionStepData[] = progressionPlan): ProgressionStepData[] {
  return plan.filter(entry => entry.chapter === chapter).sort((a, b) => a.shift - b.shift)
}

/** Смены главы: минимум смен первого прохождения. */
export function chapterShiftCount(chapter: number, plan: readonly ProgressionStepData[] = progressionPlan): number {
  return getChapterSteps(chapter, plan).length
}

/** Новые знаки главы в порядке появления. */
export function chapterNewCharacterIds(chapter: number, plan: readonly ProgressionStepData[] = progressionPlan): string[] {
  return getChapterSteps(chapter, plan).flatMap(entry => entry.newCharacters)
}

/** Шаги, чьи знаки выше полосы главы: проверка уровня для отчёта и тестов. */
export function findProgressionLevelViolations(
  chapter: number,
  maxHskLevel: number,
  catalog: readonly CharacterData[],
  plan: readonly ProgressionStepData[] = progressionPlan,
): { id: string, char: string, hskLevel: number | null }[] {
  const byId = new Map(catalog.map(character => [character.id, character]))

  return chapterNewCharacterIds(chapter, plan).flatMap((id) => {
    const character = byId.get(id)

    if (!character || character.hskLevel === null || character.hskLevel === 0 || character.hskLevel <= maxHskLevel)
      return []

    return [{ id, char: character.char, hskLevel: character.hskLevel }]
  })
}
