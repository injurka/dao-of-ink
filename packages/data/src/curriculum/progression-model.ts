/**
 * План постепенного обучения: глава разбита на учебные шаги, а не на календарные дни.
 *
 * Шаг описывает, что игрок делает руками, и какое действие закрывает шаг.
 * Игровой день идёт отдельно (SRS, экономика, смена), а шаг удерживается до
 * выполнения обязательных действий — это правило из
 * `docs/detailed/01 pacing and chapters.md`.
 */

export type ProgressionActionKind = 'trace' | 'recall' | 'sell' | 'scroll' | 'amulet' | 'lesson' | 'guide' | 'visit'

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

/** Действия, которые засчитываются в учебных шагах. */
export const progressionActions = {
  lesson: (characterId: string) => action('lesson', characterId),
  guide: (id: string) => action('guide', id),
  trace: (characterId: string) => action('trace', characterId),
  recall: (characterId: string) => action('recall', characterId),
  visit: (customerId: string) => action('visit', customerId),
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
  /** Новые знаки шага: предложения монаха, цель свитка или стартовый знак. */
  newCharacters: string[]
  requirements: ProgressionRequirement[]
  /** Что открывается вместе с шагом. */
  grants?: {
    scroll?: string
    scrollSource?: 'merchant'
    formula?: string
    sections?: ProgressionSection[]
  }
  /** Необязательный шаг не держит выход из главы. */
  optional?: boolean
}

export function requirement(...actions: string[]): ProgressionRequirement {
  return { actions }
}

/** Повторение, которое должно случиться ещё раз: вода на первой и восьмой смене. */
export function repeated(count: number, ...actions: string[]): ProgressionRequirement {
  return { actions, count }
}

export function step(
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
