import type { CharacterData, CustomerData } from '@dao-of-ink/data'
import type { GameState } from '@dao-of-ink/infrastructure'
import { allCharacters, customers, hskCurriculum, initialInventory, mysteryScrolls, shopOrders } from '@dao-of-ink/data'
import { campaignCompletionId, completedChapterProgression, reviewSrsCard, SPELL_FORMULAS } from '@dao-of-ink/domain'
import { scheduleFsrsRecall } from '@dao-of-ink/infrastructure'
import { TUTORIAL_SKIP, tutorialSkipAmulets } from '~/04.features/onboarding/model/tutorial-skip'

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
  studied?: number
  /**
   * Факты, которые получает только этот этап: следующие пресеты их не наследуют.
   * Нужны там, где снимок нельзя вывести из накопленного запаса и сюжета, —
   * например, пройденное обучение со своим планом шагов.
   */
  own?: Partial<GameStateSnapshot>
  changes: Partial<GameStateSnapshot>
}

interface StoryScene {
  customer: CustomerData
  chapter: number
  scene: number
  minDay: number
}

interface PlayedScene {
  customer: CustomerData
  day: number
}

const originalScrolls = mysteryScrolls.filter(scroll => !scroll.studyUnlock)
const originalOrders = shopOrders.filter(order => !order.afterSceneId)
const characterByGlyph = new Map(allCharacters.map(character => [character.char, character]))
const hskCharacters = hskCurriculum.flatMap(volume => volume.characters.map(glyph => characterByGlyph.get(glyph)!))
const storyScenes: readonly StoryScene[] = customers
  .flatMap(customer => customer.campaign
    ? [{ customer, chapter: customer.campaign.chapter, scene: customer.campaign.scene, minDay: customer.campaign.minDay }]
    : [])
  .sort((a, b) => a.chapter - b.chapter || a.scene - b.scene)

const stages: readonly ProgressStage[] = [
  {
    id: 'start',
    title: 'Первый день · Старт',
    description: 'Откройте лавку и примите бесплатный урок 水 у Странствующего каллиграфа.',
    changes: {
      day: 1,
      tutorialStep: 'write',
      discoveredScreens: [],
    },
  },
  {
    id: 'first-day',
    title: 'Первый день · Лавка',
    description: 'На полке первая табличка 水. Гид покажет, как передать её Ли.',
    changes: {
      day: 1,
      tutorialStep: 'sell',
      discoveredScreens: [],
      quantities: { 'R-shui': 1 },
    },
  },
  {
    id: 'second-day',
    studied: 12,
    title: 'Второй день',
    description: 'Первая смена завершена. Открыты письмо по памяти и Книга Дао, второй знак — 日.',
    changes: {
      day: 2,
      tutorialStep: 'done',
      discoveredScreens: ['book'],
      ink: 30,
      coins: 28,
      reputation: 6,
      completedOrderIds: ['story:NPC-farmer-day1:1'],
      quantities: { 'R-shui': 2, 'R-ri': 1 },
    },
  },
  {
    id: 'early',
    studied: 24,
    title: 'Новые стихии',
    description: 'Огонь и Земля расширяют выбор для лавки. На столе постижения ждёт Свиток Чащи, а в лавке — первая встреча «Дороги через перевал».',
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
      ownedScrollIds: ['scroll-lin', 'scroll-sen'],
    },
  },
  {
    id: 'first-scroll',
    studied: 36,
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
    studied: 60,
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
    id: 'after-tutorial',
    studied: 84,
    title: 'После обучения',
    description: 'Глава 0 пройдена целиком: 水, 日, 月, 明 и амулет 你买水 за плечами. Свитки, формулы и заказы открыты — начинается глава 1 «Чай под дождём».',
    changes: {
      day: TUTORIAL_SKIP.day,
      tutorialStep: 'done',
      ink: TUTORIAL_SKIP.ink,
      coins: TUTORIAL_SKIP.coins,
      reputation: TUTORIAL_SKIP.reputation,
      seenHints: [...TUTORIAL_SKIP.seenHints],
      discoveredScreens: [...TUTORIAL_SKIP.discoveredScreens],
      quantities: { ...TUTORIAL_SKIP.quantities },
      ownedScrollIds: [...TUTORIAL_SKIP.ownedScrollIds],
      completedScrollIds: [...TUTORIAL_SKIP.completedScrollIds],
      ownedFormulaIds: [...TUTORIAL_SKIP.ownedFormulaIds],
    },
    own: {
      progression: completedChapterProgression(0),
      craftedAmulets: tutorialSkipAmulets(),
    },
  },
  {
    id: 'mid',
    studied: 120,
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
    studied: 246,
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
    studied: 371,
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
    studied: 655,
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
      completedOrderIds: originalOrders.filter(order => order.id !== 'ORD-palace-wedding').map(order => order.id),
      ownedScrollIds: originalScrolls.map(scroll => scroll.id),
      completedScrollIds: originalScrolls.filter(scroll => scroll.id !== 'scroll-xi').map(scroll => scroll.id),
    },
  },
  {
    id: 'palace',
    studied: 1100,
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
      completedScrollIds: originalScrolls.map(scroll => scroll.id),
    },
  },
  {
    id: 'master',
    title: 'Мастер Дао',
    description: 'Весь каталог изучен. Свитки, заказы и «Дорога через перевал» завершены. Все формулы открыты.',
    changes: {
      ink: 180,
      coins: 370,
      reputation: Math.max(...customers.map(customer => customer.minReputation), ...shopOrders.map(order => order.minReputation)),
    },
  },
]

function nextStudyCharacters(unlocked: ReadonlySet<string>, count: number): CharacterData[] {
  const studied = hskCharacters.filter(character => unlocked.has(character.id)).length

  return hskCharacters.filter(character => !unlocked.has(character.id)).slice(0, Math.max(0, count - studied))
}

/** Сцены «Дороги через перевал», сыгранные до `day`: каждая в свой день, не раньше minDay и предыдущей сцены. */
function playedStoryScenes(day: number, reputation: number): PlayedScene[] {
  const played: PlayedScene[] = []
  let previousDay = 0

  for (const { customer, minDay } of storyScenes) {
    const sceneDay = Math.max(minDay, previousDay + 1)

    if (sceneDay >= day || reputation < customer.minReputation)
      break

    played.push({ customer, day: sceneDay })
    previousDay = sceneDay
  }

  return played
}

function completeSnapshot(snapshot: GameStateSnapshot): GameStateSnapshot {
  const unlockedCharacters = allCharacters.map(character => character.id)
  const scrollIds = mysteryScrolls.map(scroll => scroll.id)
  const completedScenes = playedStoryScenes(Number.POSITIVE_INFINITY, snapshot.reputation)
  const day = (completedScenes.at(-1)?.day ?? snapshot.day) + 1
  const srsProgress = Object.fromEntries(unlockedCharacters.map((id) => {
    const first = reviewSrsCard(
      undefined,
      id,
      'recalled',
      day - 2,
      scheduleFsrsRecall,
    )

    return [id, reviewSrsCard(
      first,
      id,
      'recalled',
      day - 1,
      scheduleFsrsRecall,
    )]
  }))

  return {
    ...snapshot,
    day,
    quantities: Object.fromEntries(unlockedCharacters.map(id => [id, 3])),
    unlockedCharacters,
    srsProgress,
    ownedScrollIds: scrollIds,
    completedScrollIds: scrollIds,
    ownedFormulaIds: SPELL_FORMULAS.map(formula => formula.id),
    completedOrderIds: [
      ...shopOrders.map(order => order.id),
      ...completedScenes.map(({ customer, day }) => campaignCompletionId(customer.id, day)),
    ],
  }
}

function buildPresets(): GameStatePreset[] {
  let authored: GameStateSnapshot = {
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

  return stages.map(({ changes, own, studied: targetCount = 0, ...preset }) => {
    const stock = { ...authored.quantities, ...changes.quantities }
    const stockIds = Object.keys(stock)

    // Записанное этапами состояние: запас, свитки, заказы и формулы без учебного прогресса.
    authored = {
      ...authored,
      ...changes,
      inkCapacity: Math.max(initialInventory.inkCapacity, changes.ink ?? authored.ink),
      discoveredScreens: changes.discoveredScreens ? [...changes.discoveredScreens] : [...authored.discoveredScreens],
      seenHints: changes.seenHints ? [...changes.seenHints] : [...(authored.seenHints ?? [])],
      quantities: stock,
      unlockedCharacters: stockIds,
    }

    if (preset.id === 'master')
      return { ...preset, snapshot: completeSnapshot({ ...authored, ...own }) }

    const studied = nextStudyCharacters(new Set(stockIds), targetCount)
    const played = playedStoryScenes(authored.day, authored.reputation)
    const sceneFormulas = played.flatMap(({ customer }) => customer.requiredFormulaId ? [customer.requiredFormulaId] : [])
    const storyStock = Object.fromEntries(played.flatMap(({ customer }) =>
      Array.from(customer.studyLine?.target ?? '', glyph => [characterByGlyph.get(glyph)!.id, 1] as const)))
    const quantities = { ...storyStock, ...Object.fromEntries(studied.map(character => [character.id, 1])), ...stock }

    const snapshot: GameStateSnapshot = {
      ...authored,
      ...own,
      quantities,
      unlockedCharacters: Object.keys(quantities),
      completedOrderIds: [...authored.completedOrderIds, ...played.map(({ customer, day }) => campaignCompletionId(customer.id, day))],
      ownedFormulaIds: [...new Set([...authored.ownedFormulaIds, ...sceneFormulas])],
    }

    return { ...preset, snapshot }
  })
}

export const gameStatePresets: readonly GameStatePreset[] = buildPresets()
