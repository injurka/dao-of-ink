export type DayPhase = 'tutorial' | 'day'

export type TutorialStep = 'scroll' | 'write' | 'sell' | 'done'

export type DayRecommendedScreen = 'amulet' | 'writing' | 'shop' | 'scroll'

export interface DayCycleInput {
  /** Номер игрового дня: из него складывается подпись «День N». */
  day: number
  /** Знаки, ждущие повторения по памяти. */
  dueReviewCount: number
  shopRemainingVisitors: number
  shopServedCount: number
  /** Свитки, которые уже на руках, но ещё не расшифрованы. */
  uncompletedScrollCount: number
  tutorialStep?: TutorialStep
}

export interface DayCycleSummary {
  phase: DayPhase
  /** Подпись дня: «День N». */
  label: string
  hint: string
  icon: string
  dueReviewCount: number
  shopWaitingCount: number
  uncompletedScrollCount: number
  recommendedScreen: DayRecommendedScreen
  /** Все дела дня закрыты: можно уходить в новый день. */
  allDone: boolean
}

const TUTORIAL_PHASE_META: Record<Exclude<TutorialStep, 'done'>, {
  hint: string
  icon: string
  recommendedScreen: DayRecommendedScreen
}> = {
  scroll: {
    hint: 'Откройте Стол постижения из Книги Дао',
    icon: 'i-mdi-script-text',
    recommendedScreen: 'scroll',
  },
  write: {
    hint: 'Пропишите первый знак дня — 水',
    icon: 'i-mdi-brush',
    recommendedScreen: 'writing',
  },
  sell: {
    hint: 'В лавку пришёл первый гость — передайте ему 水',
    icon: 'i-mdi-storefront-outline',
    recommendedScreen: 'shop',
  },
}

/**
 * Подсказка дня: какое дело ближайшее и куда ведёт кнопка.
 *
 * Фаз утра и вечера нет — есть только номер дня и ближайшее незакрытое дело.
 */
export function computeDayCycleSummary(input: DayCycleInput): DayCycleSummary {
  const day = Number.isSafeInteger(input.day) && input.day > 0 ? input.day : 1
  const label = `День ${day}`
  const dueReviewCount = Math.max(0, Math.floor(input.dueReviewCount))
  const shopWaitingCount = Math.max(0, Math.floor(input.shopRemainingVisitors))
  const shopServedCount = Math.max(0, Math.floor(input.shopServedCount))
  const uncompletedScrollCount = Math.max(0, Math.floor(input.uncompletedScrollCount))

  if (input.tutorialStep && input.tutorialStep !== 'done') {
    const meta = TUTORIAL_PHASE_META[input.tutorialStep]

    return {
      phase: 'tutorial',
      label,
      hint: meta.hint,
      icon: meta.icon,
      dueReviewCount: 0,
      shopWaitingCount: input.tutorialStep === 'sell' ? shopWaitingCount : 0,
      uncompletedScrollCount: 0,
      recommendedScreen: meta.recommendedScreen,
      allDone: false,
    }
  }

  if (dueReviewCount > 0) {
    return {
      phase: 'day',
      label,
      hint: `К повторению по памяти: ${dueReviewCount}`,
      icon: 'i-mdi-brush',
      dueReviewCount,
      shopWaitingCount,
      uncompletedScrollCount,
      recommendedScreen: 'writing',
      allDone: false,
    }
  }

  if (shopWaitingCount > 0) {
    return {
      phase: 'day',
      label,
      hint: `У прилавка ждут гостей: ${shopWaitingCount}`,
      icon: 'i-mdi-storefront-outline',
      dueReviewCount,
      shopWaitingCount,
      uncompletedScrollCount,
      recommendedScreen: 'shop',
      allDone: false,
    }
  }

  if (uncompletedScrollCount > 0) {
    return {
      phase: 'day',
      label,
      hint: `Нерасшифрованных свитков: ${uncompletedScrollCount}`,
      icon: 'i-mdi-script-text',
      dueReviewCount,
      shopWaitingCount,
      uncompletedScrollCount,
      recommendedScreen: 'scroll',
      allDone: false,
    }
  }

  return {
    phase: 'day',
    label,
    hint: shopServedCount > 0
      ? 'Все дела дня завершены — можно открыть новый день в Лавке'
      : 'Дел на сегодня нет — можно открыть новый день в Лавке',
    icon: 'i-mdi-lantern',
    dueReviewCount,
    shopWaitingCount,
    uncompletedScrollCount,
    recommendedScreen: 'shop',
    allDone: true,
  }
}
