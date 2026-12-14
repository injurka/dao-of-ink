import type { CraftedAmulet } from '@dao-of-ink/domain'
import { createCraftedAmulet, FIRST_AMULET_CHARACTERS, validateAmuletLayout } from '@dao-of-ink/domain'

/**
 * Что игрок получает вместо обучения.
 *
 * Глава 0 закрывается целиком, поэтому открыты прописи, свитки, амулеты и заказы,
 * а знаки, свиток Света, формула SVO и первый амулет 你买水 переходят в сохранение.
 * Экономика — то, с чем удобно начинать главу 1: без туши и меди первый заказ
 * пришлось бы откладывать до рассвета.
 */
export const TUTORIAL_SKIP = {
  day: 6,
  ink: 56,
  coins: 46,
  reputation: 24,
  quantities: {
    'R-shui': 2,
    'R-ri': 1,
    'R-yue': 1,
    'C-ming': 1,
    'R-ni': 1,
    'R-mai': 1,
  } as Readonly<Record<string, number>>,
  ownedScrollIds: ['scroll-ming'],
  completedScrollIds: ['scroll-ming'],
  ownedFormulaIds: ['F-svo'],
  discoveredScreens: ['book'],
  /** Подсказки, которые игрок закрыл бы, пройдя обучение руками. */
  seenHints: [
    'ch0-welcome',
    'ch0-writing-panel',
    'ch0-writing-ink',
    'ch0-writing-canvas',
    'ch0-shelf',
    'ch0-customer',
    'ch0-resources',
    'ch0-sun-order',
    'ch0-moon-barter',
    'ch0-book-entered',
    'ch0-book-nature',
    'ch0-book-water',
    'ch0-memory',
    'ch0-review',
    'amulet-unlocked',
    'writing-memory',
    'ch1-ming-guide',
  ] as readonly string[],
} as const

/** Первый амулет 你买水 — последняя смена главы 0 заканчивается его печатью. */
export function tutorialSkipAmulets(): CraftedAmulet[] {
  const validation = validateAmuletLayout(FIRST_AMULET_CHARACTERS, 'F-svo')
  const crafted = createCraftedAmulet(
    validation,
    FIRST_AMULET_CHARACTERS,
    TUTORIAL_SKIP.day,
    'amulet-ni-mai-shui',
  )

  return crafted ? [crafted] : []
}
