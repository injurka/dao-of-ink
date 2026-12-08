import type { GameState } from '@dao-of-ink/infrastructure'
import { allCharacters, initialInventory } from '@dao-of-ink/data'

export type GameStateSnapshot = Omit<GameState, 'id'>

export interface GameStatePreset {
  id: string
  title: string
  description: string
  snapshot: GameStateSnapshot
}

function stockThroughTier(copiesByTier: number[]) {
  return Object.fromEntries(allCharacters.flatMap(({ id, tier }) => {
    const copies = copiesByTier[tier]

    return copies ? [[id, copies]] : []
  }))
}

function createPreset(
  id: string,
  title: string,
  description: string,
  inventory: Pick<GameStateSnapshot, 'ink' | 'coins' | 'reputation' | 'day' | 'quantities'>,
  completedOrderIds: string[] = [],
): GameStatePreset {
  return {
    id,
    title,
    description,
    snapshot: {
      ...inventory,
      unlockedCharacters: Object.keys(inventory.quantities),
      completedOrderIds,
    },
  }
}

export const gameStatePresets: readonly GameStatePreset[] = [
  createPreset(
    'start',
    'Первый день',
    'Стартовые знаки и первые покупатели лавки.',
    initialInventory,
  ),
  createPreset(
    'early',
    'Первые открытия',
    'Знаки до Tier 1 для первых рецептов и заказов.',
    {
      day: 3,
      ink: 180,
      coins: 75,
      reputation: 20,
      quantities: stockThroughTier([8, 3]),
    },
    ['ORD-valley-harvest'],
  ),
  createPreset(
    'mid',
    'Развитая лавка',
    'Знаки до Tier 2 для сложного синтеза и особых гостей.',
    {
      day: 7,
      ink: 350,
      coins: 220,
      reputation: 55,
      quantities: stockThroughTier([12, 6, 3]),
    },
    ['ORD-valley-harvest', 'ORD-temple-roof', 'ORD-good-tidings'],
  ),
  createPreset(
    'late',
    'Мастер Дао',
    'Весь каталог для синтеза Tier 3 и заказа Нефритового Дворца.',
    {
      day: 14,
      ink: 700,
      coins: 600,
      reputation: 100,
      quantities: stockThroughTier([20, 12, 6, 2]),
    },
    ['ORD-valley-harvest', 'ORD-temple-roof', 'ORD-good-tidings', 'ORD-flame-purge', 'ORD-deep-contemplation'],
  ),
]
