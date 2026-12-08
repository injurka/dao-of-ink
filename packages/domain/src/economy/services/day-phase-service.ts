export type DayPhase = 'tutorial' | 'morning' | 'day' | 'evening' | 'complete'

export type TutorialStep = 'craft' | 'write' | 'sell' | 'done'

export type DayRecommendedScreen = 'game' | 'writing' | 'shop' | 'scroll'

export interface DayCycleInput {
  morningDueCount: number
  shopRemainingVisitors: number
  shopServedCount: number
  eveningScrollsCount: number
  tutorialStep?: TutorialStep
}

export interface DayCycleSummary {
  phase: DayPhase
  label: string
  shortLabel: string
  hint: string
  icon: string
  morningDueCount: number
  shopWaitingCount: number
  eveningScrollsCount: number
  recommendedScreen: DayRecommendedScreen
}

const TUTORIAL_PHASE_META: Record<Exclude<TutorialStep, 'done'>, {
  label: string
  shortLabel: string
  hint: string
  icon: string
  recommendedScreen: DayRecommendedScreen
}> = {
  craft: {
    label: 'День 1 · Алхимия',
    shortLabel: 'Слияние',
    hint: 'Соедините две таблички 木 за алхимическим столом',
    icon: 'i-mdi-flask-outline',
    recommendedScreen: 'game',
  },
  write: {
    label: 'День 1 · Каллиграфия',
    shortLabel: 'Кисть',
    hint: 'Напишите кистью открытый знак 林',
    icon: 'i-mdi-brush',
    recommendedScreen: 'writing',
  },
  sell: {
    label: 'День 1 · Лавка',
    shortLabel: 'Лавка',
    hint: 'В лавку пришёл первый гость — передайте ему 林',
    icon: 'i-mdi-storefront-outline',
    recommendedScreen: 'shop',
  },
}

/**
 * Вычисляет мягкую подсказку текущей фазы дня (Утро → День → Вечер)
 * и ведёт игрока по шагам первой смены (Собрать → Написать → Продать).
 */
export function computeDayCycleSummary(input: DayCycleInput): DayCycleSummary {
  const morningDueCount = Math.max(0, Math.floor(input.morningDueCount))
  const shopWaitingCount = Math.max(0, Math.floor(input.shopRemainingVisitors))
  const shopServedCount = Math.max(0, Math.floor(input.shopServedCount))
  const eveningScrollsCount = Math.max(0, Math.floor(input.eveningScrollsCount))

  if (input.tutorialStep && input.tutorialStep !== 'done') {
    const meta = TUTORIAL_PHASE_META[input.tutorialStep]

    return {
      phase: 'tutorial',
      label: meta.label,
      shortLabel: meta.shortLabel,
      hint: meta.hint,
      icon: meta.icon,
      morningDueCount: 0,
      shopWaitingCount: input.tutorialStep === 'sell' ? shopWaitingCount : 0,
      eveningScrollsCount: 0,
      recommendedScreen: meta.recommendedScreen,
    }
  }

  if (morningDueCount > 0 && shopServedCount === 0 && shopWaitingCount > 0) {
    return {
      phase: 'morning',
      label: 'Утро · Каллиграфия',
      shortLabel: 'Утро',
      hint: `К повторению по памяти: ${morningDueCount}`,
      icon: 'i-mdi-weather-sunset-up',
      morningDueCount,
      shopWaitingCount,
      eveningScrollsCount,
      recommendedScreen: 'writing',
    }
  }

  if (shopWaitingCount > 0) {
    return {
      phase: 'day',
      label: 'День · Лавка',
      shortLabel: 'День',
      hint: `У прилавка ждут гостей: ${shopWaitingCount}`,
      icon: 'i-mdi-white-balance-sunny',
      morningDueCount,
      shopWaitingCount,
      eveningScrollsCount,
      recommendedScreen: 'shop',
    }
  }

  if (eveningScrollsCount > 0) {
    return {
      phase: 'evening',
      label: 'Вечер · Постижение',
      shortLabel: 'Вечер',
      hint: `Нерасшифрованных свитков: ${eveningScrollsCount}`,
      icon: 'i-mdi-weather-night',
      morningDueCount,
      shopWaitingCount,
      eveningScrollsCount,
      recommendedScreen: 'scroll',
    }
  }

  return {
    phase: 'complete',
    label: 'Итоги дня',
    shortLabel: 'Итоги',
    hint: 'Все дела дня завершены — можно открыть новый день в Лавке',
    icon: 'i-mdi-lantern',
    morningDueCount,
    shopWaitingCount,
    eveningScrollsCount,
    recommendedScreen: 'shop',
  }
}
