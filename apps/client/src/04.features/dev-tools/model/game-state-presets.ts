import type { GameState } from '@dao-of-ink/infrastructure'
import { initialInventory, mysteryScrolls, shopOrders } from '@dao-of-ink/data'

export type GameStateSnapshot = Omit<GameState, 'id'>

export interface GameStatePreset {
  id: string
  title: string
  description: string
  snapshot: GameStateSnapshot
}

interface ProgressStage {
  id: string
  title: string
  description: string
  changes: Partial<GameStateSnapshot>
}

const stages: readonly ProgressStage[] = [
  {
    id: 'start',
    title: 'Первый день · Старт',
    description: 'На полке 木×2 и 水×1. Соберите 林, напишите второй экземпляр кистью и продайте первому гостю.',
    changes: {
      day: 1,
      tutorialStep: 'craft',
      discoveredScreens: [],
    },
  },
  {
    id: 'first-day',
    title: 'Первый день · Лавка',
    description: 'Знак 林 открыт и написан кистью (×2). В лавке ждёт крестьянин Ли с просьбой о лесе.',
    changes: {
      day: 1,
      tutorialStep: 'sell',
      discoveredScreens: ['book'],
      quantities: { 'R-mu': 0, 'R-shui': 1, 'C-lin': 2 },
    },
  },
  {
    id: 'second-day',
    title: 'Второй день',
    description: 'Первая смена завершена. Утром открыто письмо по памяти, а днём монах подарит Свиток Чащи.',
    changes: {
      day: 2,
      tutorialStep: 'done',
      discoveredScreens: ['book'],
      ink: 30,
      coins: 28,
      reputation: 6,
      quantities: { 'R-mu': 0, 'R-shui': 1, 'C-lin': 1 },
    },
  },
  {
    id: 'early',
    title: 'Новые стихии',
    description: 'Огонь и Земля расширяют выбор для лавки. На столе постижения ждёт Свиток Чащи.',
    changes: {
      day: 3,
      seenHints: ['day2-hud', 'writing-memory'],
      ink: 42,
      coins: 32,
      reputation: 11,
      quantities: {
        'R-mu': 2,
        'R-shui': 2,
        'R-huo': 2,
        'R-tu': 2,
        'C-lin': 2,
      },
      ownedScrollIds: ['scroll-sen'],
    },
  },
  {
    id: 'first-scroll',
    title: 'Взаимность',
    description: 'Свиток Леса разгадан. Из Дерева и Глаза можно открыть 相.',
    changes: {
      day: 4,
      ink: 48,
      coins: 40,
      reputation: 16,
      quantities: { 'R-mu-eye': 2, 'R-xin': 2, 'R-mu': 3 },
      ownedScrollIds: ['scroll-lin', 'scroll-xiang'],
      completedScrollIds: ['scroll-lin'],
    },
  },
  {
    id: 'first-amulet',
    title: 'Первый амулет',
    description: 'Из 我, 爱 и 茶 можно собрать амулет «Я люблю чай».',
    changes: {
      day: 5,
      ink: 58,
      coins: 50,
      reputation: 21,
      quantities: { 'C-xiang': 2, 'R-wo': 2, 'R-ai': 2, 'R-cha': 2 },
      completedScrollIds: ['scroll-lin', 'scroll-xiang'],
      ownedFormulaIds: ['F-svo'],
    },
  },
  {
    id: 'mid',
    title: 'Печать Удачи',
    description: 'Открыты 士, 口 и 吉. Можно выполнить поручение о благих вестях.',
    changes: {
      day: 7,
      ink: 72,
      coins: 70,
      reputation: 28,
      quantities: {
        'R-shi': 3,
        'R-kou': 3,
        'C-ji': 2,
        'R-jin': 2,
        'R-he': 2,
        'R-bu': 2,
      },
      completedOrderIds: ['ORD-valley-harvest'],
      ownedScrollIds: ['scroll-lin', 'scroll-xiang', 'scroll-ji'],
      completedScrollIds: ['scroll-lin', 'scroll-xiang', 'scroll-ji'],
      ownedFormulaIds: ['F-svo', 'F-negation'],
    },
  },
  {
    id: 'tier-two',
    title: 'Чаща и пламя',
    description: '林 уже даёт два сложных знака, 森 и 焚. Открыты первые заказы заставы.',
    changes: {
      day: 9,
      ink: 90,
      coins: 96,
      reputation: 36,
      quantities: {
        'R-mu': 4,
        'C-lin': 3,
        'C-sen': 2,
        'C-fen': 2,
        'R-ri': 2,
        'R-yue': 2,
        'C-ming': 2,
        'R-jin-now': 2,
        'R-kan': 2,
      },
      completedOrderIds: ['ORD-valley-harvest', 'ORD-temple-roof', 'ORD-good-tidings'],
      ownedScrollIds: ['scroll-lin', 'scroll-xiang', 'scroll-ji', 'scroll-sen', 'scroll-fen', 'scroll-think'],
      completedScrollIds: ['scroll-lin', 'scroll-xiang', 'scroll-ji', 'scroll-sen', 'scroll-fen'],
      ownedFormulaIds: ['F-svo', 'F-negation', 'F-time'],
    },
  },
  {
    id: 'advanced',
    title: 'Мастерская уезда',
    description: 'Открыт знак 想. Новые знаки дают больше вариантов для формул и заказов.',
    changes: {
      day: 11,
      ink: 108,
      coins: 125,
      reputation: 49,
      quantities: {
        'C-xiang-think': 2,
        'R-nv': 2,
        'R-zi': 2,
        'C-hao': 2,
        'R-ren': 3,
        'C-xiu': 2,
        'R-shu': 2,
      },
      completedOrderIds: ['ORD-valley-harvest', 'ORD-temple-roof', 'ORD-good-tidings', 'ORD-flame-purge'],
      completedScrollIds: ['scroll-lin', 'scroll-xiang', 'scroll-ji', 'scroll-sen', 'scroll-fen', 'scroll-think'],
    },
  },
  {
    id: 'late',
    title: 'Перед заказом Дворца',
    description: 'Два экземпляра 喆 можно соединить в 囍. Третий останется для дворцового заказа.',
    changes: {
      day: 14,
      ink: 132,
      coins: 160,
      reputation: 65,
      quantities: {
        'C-zhe': 3,
        'R-shan': 3,
        'C-cong': 2,
        'C-xian': 2,
        'R-jia': 2,
        'R-ma': 2,
        'R-mei': 2,
        'R-mai': 2,
        'R-yu-fish': 2,
        'R-chi': 2,
      },
      completedOrderIds: shopOrders.filter(order => order.id !== 'ORD-palace-wedding').map(order => order.id),
      ownedScrollIds: mysteryScrolls.map(scroll => scroll.id),
      completedScrollIds: mysteryScrolls.filter(scroll => scroll.id !== 'scroll-xi').map(scroll => scroll.id),
    },
  },
  {
    id: 'palace',
    title: 'Печать для Дворца',
    description: '喆 и 囍 в запасе. Великое торжество Дворца можно завершить сразу.',
    changes: {
      day: 17,
      ink: 150,
      coins: 200,
      reputation: 80,
      quantities: {
        'C-zhe': 2,
        'C-xi': 2,
        'R-ni': 2,
        'R-ta': 2,
        'R-da': 2,
        'R-xiao': 2,
        'R-lai': 2,
        'R-qu': 2,
        'R-xue': 2,
      },
      completedScrollIds: mysteryScrolls.map(scroll => scroll.id),
    },
  },
  {
    id: 'master',
    title: 'Мастер Дао',
    description: 'Каталог собран, все свитки разгаданы, дворцовый заказ выполнен.',
    changes: {
      day: 20,
      ink: 180,
      coins: 370,
      reputation: 130,
      quantities: {
        'C-zhe': 1,
        'C-xi': 1,
        'R-tian': 2,
        'R-yu': 2,
        'R-feng': 2,
        'R-mi': 2,
        'R-men': 2,
        'R-si': 2,
      },
      completedOrderIds: shopOrders.map(order => order.id),
    },
  },
]

function buildPresets(): GameStatePreset[] {
  let snapshot: GameStateSnapshot = {
    ...initialInventory,
    discoveredScreens: [...initialInventory.discoveredScreens],
    seenHints: [...initialInventory.seenHints],
    ownedScrollIds: [...initialInventory.ownedScrollIds],
    completedScrollIds: [...initialInventory.completedScrollIds],
    ownedFormulaIds: [...initialInventory.ownedFormulaIds],
    quantities: { ...initialInventory.quantities },
    unlockedCharacters: Object.keys(initialInventory.quantities),
    completedOrderIds: [],
    srsProgress: {},
    craftedAmulets: [],
  }

  return stages.map(({ changes, ...preset }) => {
    const quantities = { ...snapshot.quantities, ...changes.quantities }
    snapshot = {
      ...snapshot,
      ...changes,
      discoveredScreens: changes.discoveredScreens ? [...changes.discoveredScreens] : [...snapshot.discoveredScreens],
      seenHints: changes.seenHints ? [...changes.seenHints] : [...(snapshot.seenHints ?? [])],
      quantities,
      unlockedCharacters: Object.keys(quantities),
    }

    return { ...preset, snapshot }
  })
}

export const gameStatePresets: readonly GameStatePreset[] = buildPresets()
