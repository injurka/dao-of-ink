import type {
  CharacterData,
  CustomerData,
  MerchantOfferData,
  ShopOrderData,
} from '@dao-of-ink/data'
import type { CraftedAmulet } from '../../grammar/entities/amulet'
import type { CharacterStock } from '../../inventory/inventory-service'
import { allCharacters, customers as defaultCustomers, merchantOffers as defaultMerchantOffers, shopOrders as defaultShopOrders } from '@dao-of-ink/data'
import { getShopCampaignProgress, hasCompletedCampaignScene } from './campaign-service'

export type OfferVerdict = 'perfect' | 'accepted' | 'creative' | 'rejected'

export interface OfferEvaluation {
  verdict: OfferVerdict
  accepted: boolean
  relevanceScore: number
  copperReward: number
  reputationReward: number
  bonusLabel: string | null
  dialogue: string
}

export interface DismissalEvaluation {
  reputationDelta: number
  dialogue: string
}

export interface ShopRankInfo {
  level: number
  title: string
  currentMin: number
  nextThreshold: number | null
  progress: number
}

export interface ShopOrderRequirementStatus {
  characterId: string
  required: number
  available: number
  satisfied: boolean
}

export interface ShopOrderOverview {
  order: ShopOrderData
  isUnlocked: boolean
  isCompleted: boolean
  canFulfill: boolean
  requirements: ShopOrderRequirementStatus[]
}

export interface MerchantVisitorData {
  id: string
  name: string
  role: string
  dialogue: string
  farewellDialogue: string
  offerIds: string[]
}

export type ShopVisitor
  = | { type: 'customer', customer: CustomerData }
    | { type: 'merchant', merchant: MerchantVisitorData }

export interface MerchantOfferOverview {
  offer: MerchantOfferData
  isUnlocked: boolean
  isOwned: boolean
  remainingStock: number
  canAfford: boolean
  canBuy: boolean
}

const CHARACTER_MEANING_TAGS: Record<string, string[]> = {
  'R-mu': ['flora', 'wood'],
  'R-huo': ['fire'],
  'R-shui': ['water', 'protection'],
  'R-jin': ['metal', 'wealth'],
  'R-tu': ['earth', 'protection'],
  'R-mu-eye': ['vision', 'perception'],
  'R-xin': ['emotion'],
  'R-shi': ['warrior', 'protection'],
  'R-kou': ['speech'],
  'C-lin': ['flora', 'wood'],
  'C-xiang': ['perception', 'emotion'],
  'C-ji': ['wealth', 'protection', 'speech'],
  'C-fen': ['fire'],
  'C-sen': ['flora', 'wood', 'protection'],
  'C-xiang-think': ['emotion', 'wisdom'],
  'C-zhe': ['wisdom', 'wealth'],
  'C-xi': ['wealth', 'emotion'],
  'R-cha': ['tea', 'flora'],
  'R-ai': ['emotion'],
  'R-he': ['tea', 'water'],
  'R-shu': ['wisdom'],
  'R-jia': ['protection', 'wealth'],
  'R-ma': ['wealth'],
  'R-yu': ['water'],
  'R-shan': ['earth', 'protection'],
  'C-hao': ['emotion', 'wealth'],
  'C-ming': ['wisdom', 'perception'],
  'C-xian': ['wisdom', 'protection'],
  // Рыба состоит в ветви «Живая природа», но тега смысла не несёт — как и до объединения ветвей.
  'R-yu-fish': [],
}

const REJECTED_CHARACTER_REPUTATION_DELTA = -1

const SHOP_RANKS: { level: number, minRep: number, title: string }[] = [
  { level: 1, minRep: 0, title: 'Ученик лавки' },
  { level: 2, minRep: 20, title: 'Подмастерье туши' },
  { level: 3, minRep: 50, title: 'Мастер иероглифа' },
  { level: 4, minRep: 100, title: 'Великий Мастер Дао' },
]

function mulberry32(seed: number): () => number {
  let a = seed | 0

  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const rand = mulberry32(seed)
  const copy = [...items]

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const temp = copy[i]
    copy[i] = copy[j]
    copy[j] = temp
  }

  return copy
}

export function getCharacterMeaningTags(character: CharacterData): string[] {
  const mapped = CHARACTER_MEANING_TAGS[character.id]

  if (mapped)
    return mapped

  if (character.themeGroupId === 'TG-flora')
    return ['flora', 'wood']

  if (character.themeGroupId === 'TG-nature')
    return ['protection']

  if (character.themeGroupId === 'TG-human')
    return ['emotion']

  return []
}

export function getShopRank(reputation: number): ShopRankInfo {
  const rep = Math.max(0, Math.floor(reputation))
  let current = SHOP_RANKS[0]
  let next: typeof SHOP_RANKS[number] | null = SHOP_RANKS[1] ?? null

  for (let i = 0; i < SHOP_RANKS.length; i++) {
    if (rep >= SHOP_RANKS[i].minRep) {
      current = SHOP_RANKS[i]
      next = SHOP_RANKS[i + 1] ?? null
    }
  }

  const progress = next
    ? Math.min(1, Math.max(0, (rep - current.minRep) / Math.max(1, next.minRep - current.minRep)))
    : 1

  return {
    level: current.level,
    title: current.title,
    currentMin: current.minRep,
    nextThreshold: next?.minRep ?? null,
    progress,
  }
}

/**
 * Оценивает предложенный посетителю иероглиф:
 * - preferredItemIds: превосходное совпадение (+35% меди, +2 репутации)
 * - acceptedItemIds: точное выполнение запроса (100% награды)
 * - совпадение по semantic meaningTags: творческое решение (75% меди, 60% репутации)
 * - иначе: потеря таблички и штраф к репутации
 */
export function evaluateCustomerOffer(customer: CustomerData, offeredCharacter: CharacterData): OfferEvaluation {
  if (customer.studyLine) {
    const appraisal = evaluateStudyOffer(customer, customer.requestKind !== 'amulet' && customer.studyLine.target === offeredCharacter.char)

    return appraisal.accepted ? appraisal : { ...appraisal, reputationReward: REJECTED_CHARACTER_REPUTATION_DELTA }
  }

  if (customer.preferredItemIds.includes(offeredCharacter.id)) {
    const isHigherBonus = customer.acceptedItemIds.length > 1 || offeredCharacter.tier >= 2
    const bonusCopper = isHigherBonus ? Math.round(customer.reward.copper * 1.35) : customer.reward.copper
    const bonusRep = isHigherBonus ? customer.reward.reputation + 2 : customer.reward.reputation

    return {
      verdict: 'perfect',
      accepted: true,
      relevanceScore: 100,
      copperReward: bonusCopper,
      reputationReward: bonusRep,
      bonusLabel: isHigherBonus ? 'Превосходный дар +35%' : 'Идеальное попадание',
      dialogue: customer.bonusDialogue || customer.successDialogue,
    }
  }

  if (customer.acceptedItemIds.includes(offeredCharacter.id)) {
    return {
      verdict: 'accepted',
      accepted: true,
      relevanceScore: 90,
      copperReward: customer.reward.copper,
      reputationReward: customer.reward.reputation,
      bonusLabel: null,
      dialogue: customer.successDialogue,
    }
  }

  const charTags = getCharacterMeaningTags(offeredCharacter)
  const sharedTags = customer.requiredMeaningTags.filter(tag => charTags.includes(tag))
  const allowsCreative = customer.kind === 'regular' || offeredCharacter.tier >= 1

  if (sharedTags.length > 0 && allowsCreative) {
    const copperReward = Math.max(8, Math.round(customer.reward.copper * 0.75))
    const reputationReward = Math.max(2, Math.round(customer.reward.reputation * 0.6))

    return {
      verdict: 'creative',
      accepted: true,
      relevanceScore: 72,
      copperReward,
      reputationReward,
      bonusLabel: 'Смысловой отклик',
      dialogue: `Необычный выбор — «${offeredCharacter.translation}» (${offeredCharacter.char})! Но энергия знака действительно откликается на мою просьбу.`,
    }
  }

  return {
    verdict: 'rejected',
    accepted: false,
    relevanceScore: 15,
    copperReward: 0,
    reputationReward: REJECTED_CHARACTER_REPUTATION_DELTA,
    bonusLabel: null,
    dialogue: customer.rejectDialogue,
  }
}

export function evaluateCustomerAmuletOffer(customer: CustomerData, amulet: CraftedAmulet, characterList: readonly CharacterData[] = allCharacters): OfferEvaluation {
  const charById = new Map(characterList.map(c => [c.id, c]))

  if (customer.studyLine) {
    const characters = amulet.characterIds.map(id => charById.get(id)?.char)
    const matchesText = characters.every(Boolean) && characters.join('') === customer.studyLine.target

    return evaluateStudyOffer(customer, customer.requestKind === 'amulet' && matchesText, amulet.withoutStencil)
  }

  const isAmuletOrder = customer.requestKind === 'amulet'
  const masteryMultiplier = amulet.withoutStencil ? 2 : 1
  const masteryRepBonus = amulet.withoutStencil ? 4 : 0

  if (isAmuletOrder) {
    const formulaMatches = !customer.requiredFormulaId || customer.requiredFormulaId === amulet.formulaId
    const requiredChars = customer.requiredCharacterIds ?? []
    const charMatches = requiredChars.length === 0 || requiredChars.some(id => amulet.characterIds.includes(id))

    if (formulaMatches && charMatches) {
      const copperReward = Math.round(customer.reward.copper * masteryMultiplier)
      const reputationReward = customer.reward.reputation + masteryRepBonus

      return {
        verdict: amulet.withoutStencil ? 'perfect' : 'accepted',
        accepted: true,
        relevanceScore: amulet.withoutStencil ? 100 : 92,
        copperReward,
        reputationReward,
        bonusLabel: amulet.withoutStencil ? 'Без трафарета ×2!' : 'Истинный амулет',
        dialogue: amulet.withoutStencil
          ? (customer.bonusDialogue || customer.successDialogue)
          : customer.successDialogue,
      }
    }

    if (formulaMatches || charMatches) {
      const baseCopper = Math.max(12, Math.round(customer.reward.copper * 0.7))
      const copperReward = Math.round(baseCopper * masteryMultiplier)
      const reputationReward = Math.max(3, Math.round(customer.reward.reputation * 0.65)) + (amulet.withoutStencil ? 2 : 0)

      return {
        verdict: 'creative',
        accepted: true,
        relevanceScore: 76,
        copperReward,
        reputationReward,
        bonusLabel: amulet.withoutStencil ? 'Отклик без трафарета ×2' : 'Смысловой отклик',
        dialogue: `Амулет «${amulet.text}» слегка отступает от моего замысла, но звучит искренне и мощно — я с радостью возьму его!`,
      }
    }

    return {
      verdict: 'rejected',
      accepted: false,
      relevanceScore: 18,
      copperReward: 0,
      reputationReward: 0,
      bonusLabel: null,
      dialogue: customer.rejectDialogue,
    }
  }

  // Обычный клиент оценивает амулет по смысловым тегам его знаков
  const amuletTags = new Set(amulet.characterIds.flatMap((id) => {
    const ch = charById.get(id)

    return ch ? getCharacterMeaningTags(ch) : []
  }))
  const hasMatchingTag = customer.requiredMeaningTags.some(tag => amuletTags.has(tag))
  const hasAcceptedItem = customer.acceptedItemIds.some(id => amulet.characterIds.includes(id))

  if (hasAcceptedItem || hasMatchingTag) {
    const copperReward = Math.round(Math.max(customer.reward.copper, amulet.baseValueCopper) * (amulet.withoutStencil ? 1.15 : 1))
    const reputationReward = customer.reward.reputation + (amulet.withoutStencil ? 3 : 1)

    return {
      verdict: amulet.withoutStencil ? 'perfect' : 'creative',
      accepted: true,
      relevanceScore: amulet.withoutStencil ? 95 : 82,
      copperReward,
      reputationReward,
      bonusLabel: amulet.withoutStencil ? 'Амулет без трафарета' : 'Сила амулета',
      dialogue: `Целое изречение «${amulet.text}» вместо одного знака?! Такой амулет вдохновит любого — беру с благодарностью!`,
    }
  }

  return {
    verdict: 'rejected',
    accepted: false,
    relevanceScore: 20,
    copperReward: 0,
    reputationReward: 0,
    bonusLabel: null,
    dialogue: customer.rejectDialogue,
  }
}

function evaluateStudyOffer(customer: CustomerData, matches: boolean, withoutStencil = false): OfferEvaluation {
  const perfect = matches && withoutStencil

  return {
    verdict: matches ? (perfect ? 'perfect' : 'accepted') : 'rejected',
    accepted: matches,
    relevanceScore: matches ? (perfect ? 100 : 92) : 0,
    copperReward: matches ? customer.reward.copper * (perfect ? 2 : 1) : 0,
    reputationReward: matches ? customer.reward.reputation + (perfect ? 4 : 0) : 0,
    bonusLabel: perfect ? 'Без трафарета ×2!' : null,
    dialogue: matches ? (perfect ? customer.bonusDialogue : customer.successDialogue) : customer.rejectDialogue,
  }
}

const MERCHANT_GREETINGS = [
  'Мир твоей мастерской! Я принес свежую сосновую тушь, редкие таблички, формулы речи и загадочный свиток из горных монастырей.',
  'По пути из столицы заглянул к тебе, мастер. Взгляни — не нужны ли тушь, чертежи формул для амулетов и древние свитки?',
  'Ветер перемен привел меня к твоему прилавку. Возьми тушь, формулу или свиток в дорогу ремесла, пока я не ушел дальше.',
]

/**
 * Подбирает 4 актуальных товара, которые странствующий монах принес в этот визит:
 * 1 тушь + 1 неизученная Формула + 1 некупленный Загадочный Свиток + таблички/наборы.
 */
function pickDailyMerchantOffers(
  day: number,
  reputation: number,
  offersCatalog: readonly MerchantOfferData[],
  ownedScrollIds: readonly string[] = [],
  completedScrollIds: readonly string[] = [],
  ownedFormulaIds: readonly string[] = [],
  priorityFormulaId?: string,
): string[] {
  const ownedScrollSet = new Set([...ownedScrollIds, ...completedScrollIds])
  const ownedFormulaSet = new Set(ownedFormulaIds)
  const eligible = offersCatalog.filter(offer => offer.minReputation <= reputation)
  const inkOffers = deterministicShuffle(eligible.filter(o => o.kind === 'ink'), day * 3571 + 11)
  const availableFormulaOffers = deterministicShuffle(eligible.filter(o => o.kind === 'formula' && (!o.formulaId || !ownedFormulaSet.has(o.formulaId))), day * 7127 + 13)
  const availableScrollOffers = deterministicShuffle(eligible.filter(o => o.kind === 'scroll' && (!o.scrollId || !ownedScrollSet.has(o.scrollId))), day * 6133 + 19)
  const regularOffers = deterministicShuffle(eligible.filter(o => o.kind !== 'ink' && o.kind !== 'scroll' && o.kind !== 'formula'), day * 5381 + 29)

  const picked: MerchantOfferData[] = []

  if (inkOffers.length > 0)
    picked.push(inkOffers[0])

  if (availableFormulaOffers.length > 0)
    picked.push(availableFormulaOffers.find(offer => offer.formulaId === priorityFormulaId) ?? availableFormulaOffers[0])

  if (availableScrollOffers.length > 0)
    picked.push(availableScrollOffers[0])

  for (const offer of regularOffers) {
    if (picked.length >= 4)
      break

    picked.push(offer)
  }

  for (const offer of availableScrollOffers.slice(1)) {
    if (picked.length >= 4)
      break

    picked.push(offer)
  }

  for (const offer of inkOffers.slice(1)) {
    if (picked.length >= 4)
      break

    picked.push(offer)
  }

  return picked.map(o => o.id)
}

function canCustomerSpawnWithFormulas(customer: CustomerData, ownedFormulaIds: readonly string[]): boolean {
  if (customer.requestKind !== 'amulet')
    return true

  if (ownedFormulaIds.length === 0)
    return false

  return !customer.requiredFormulaId || ownedFormulaIds.includes(customer.requiredFormulaId)
}

/**
 * Штраф к репутации за отказ обслуживать гостя в лавке.
 * Повторные отказы в течение одного дня усиливают падение Дао,
 * чтобы нельзя было бесплатно пропускать очередь или дни.
 */
export function evaluateCustomerDismissal(customer: CustomerData, dismissedTodayCount = 0): DismissalEvaluation {
  const basePenalty = customer.kind === 'regular' ? 2 : 3
  const escalation = Math.min(3, Math.max(0, Math.floor(dismissedTodayCount)))
  const penalty = basePenalty + escalation
  const dialogue = customer.campaign
    ? `${customer.name} ушёл разочарованным (Дао −${penalty}), но пообещал вернуться завтра.`
    : `${customer.name} покинул лавку с досадой. Молва о вашем отказе снизила Дао на ${penalty}.`

  return {
    reputationDelta: -penalty,
    dialogue,
  }
}

/**
 * Детерминированно формирует очередь посетителей лавки на конкретный день
 * с учётом текущей репутации Дао: обычные покупатели, особый гость и визит странствующего монаха-торговца.
 */
export function generateDailyVisitors(
  day: number,
  reputation: number,
  catalog: readonly CustomerData[] = defaultCustomers,
  offersCatalog: readonly MerchantOfferData[] = defaultMerchantOffers,
  ownedScrollIds: readonly string[] = [],
  completedScrollIds: readonly string[] = [],
  ownedFormulaIds: readonly string[] = [],
  completedOrderIds: readonly string[] = [],
): ShopVisitor[] {
  const safeDay = Math.max(0, Math.floor(day))

  if (safeDay === 0)
    return []

  const eligible = catalog.filter(c =>
    !c.campaign
    && c.minReputation <= reputation
    && canCustomerSpawnWithFormulas(c, ownedFormulaIds))
  const queue: ShopVisitor[] = []
  const campaign = getShopCampaignProgress(completedOrderIds, catalog)

  if (safeDay <= 2) {
    const starterCustomerIds = safeDay === 1 ? ['NPC-farmer-day1'] : ['NPC-carpenter-01', 'NPC-farmer-01']

    for (const id of starterCustomerIds) {
      const customer = eligible.find(c => c.id === id)

      if (customer)
        queue.push({ type: 'customer', customer })
    }
  }
  else {
    const regulars = deterministicShuffle(eligible.filter(c => c.kind === 'regular'), safeDay * 7919 + 17)
    const specials = deterministicShuffle(eligible.filter(c => c.kind === 'special'), safeDay * 4253 + 31)
    const story = campaign.nextCustomer
    const hasStory = story
      && campaign.nextDay !== null
      && safeDay >= campaign.nextDay
      && reputation >= story.minReputation
      && canCustomerSpawnWithFormulas(story, ownedFormulaIds)
    const regularCount = 4 - Number(specials.length > 0) - Number(hasStory)

    if (hasStory)
      queue.push({ type: 'customer', customer: story })

    for (const client of regulars.slice(0, regularCount))
      queue.push({ type: 'customer', customer: client })

    if (specials.length > 0)
      queue.splice(Math.min(2, queue.length), 0, { type: 'customer', customer: specials[0] })
  }

  if (safeDay === 1)
    return queue

  // Странствующий монах-торговец неожиданно заходит прямо к прилавку в середине/конце очереди
  const dailyOffers = safeDay === 2
    ? offersCatalog.filter(offer => ['M-ink-small', 'M-bundle-elements', 'M-scroll-sen-gift'].includes(offer.id))
    : offersCatalog.filter(offer => offer.id !== 'M-scroll-sen-gift')
  const upcomingChapter = campaign.nextCustomer?.campaign?.chapter
  const priorityFormulaId = upcomingChapter === undefined
    ? undefined
    : catalog.find(c => c.campaign?.chapter === upcomingChapter && c.requiredFormulaId)?.requiredFormulaId
  const offerIds = pickDailyMerchantOffers(
    safeDay,
    reputation,
    dailyOffers,
    ownedScrollIds,
    completedScrollIds,
    ownedFormulaIds,
    priorityFormulaId,
  )

  if (offerIds.length > 0) {
    const rand = mulberry32(safeDay * 9973 + 7)
    const minSlot = Math.min(1, queue.length)
    const maxSlot = Math.min(queue.length, 3)
    const merchantPos = minSlot + Math.floor(rand() * (maxSlot - minSlot + 1))
    const greeting = safeDay === 2
      ? 'Мир твоей мастерской! Принёс сосновую тушь, таблички стихий и дарю тебе Свиток Чащи для постижения.'
      : MERCHANT_GREETINGS[(safeDay - 1) % MERCHANT_GREETINGS.length]

    queue.splice(merchantPos, 0, {
      type: 'merchant',
      merchant: {
        id: `NPC-merchant-day-${safeDay}`,
        name: 'Странствующий монах Лянь',
        role: 'Странствующий торговец тушью',
        dialogue: greeting,
        farewellDialogue: 'Пусть кисть твоя будет легка, мастер. До новой встречи!',
        offerIds,
      },
    })
  }

  return queue
}

export function listShopOrders(
  stock: CharacterStock,
  reputation: number,
  completedOrderIds: readonly string[],
  orders: readonly ShopOrderData[] = defaultShopOrders,
): ShopOrderOverview[] {
  const completedSet = new Set(completedOrderIds)

  return orders.map((order) => {
    const isUnlocked = reputation >= order.minReputation
      && (!order.afterSceneId || hasCompletedCampaignScene(completedOrderIds, order.afterSceneId))
    const isCompleted = completedSet.has(order.id)
    const requirements: ShopOrderRequirementStatus[] = order.requirements.map((req) => {
      const available = stock[req.characterId] ?? 0

      return {
        characterId: req.characterId,
        required: req.quantity,
        available,
        satisfied: available >= req.quantity,
      }
    })
    const canFulfill = isUnlocked && !isCompleted && requirements.every(r => r.satisfied)

    return {
      order,
      isUnlocked,
      isCompleted,
      canFulfill,
      requirements,
    }
  })
}

export function listMerchantOffers(
  coins: number,
  reputation: number,
  boughtToday: Record<string, number>,
  offers: readonly MerchantOfferData[] = defaultMerchantOffers,
  ownedScrollIds: readonly string[] = [],
  completedScrollIds: readonly string[] = [],
  ownedFormulaIds: readonly string[] = [],
): MerchantOfferOverview[] {
  const ownedScrollSet = new Set([...ownedScrollIds, ...completedScrollIds])
  const ownedFormulaSet = new Set(ownedFormulaIds)

  return offers.map((offer) => {
    const isUnlocked = reputation >= offer.minReputation
    const isOwned = Boolean((offer.kind === 'scroll' && offer.scrollId && ownedScrollSet.has(offer.scrollId))
      || (offer.kind === 'formula' && offer.formulaId && ownedFormulaSet.has(offer.formulaId)))
    const purchased = boughtToday[offer.id] ?? 0
    const remainingStock = isOwned ? 0 : Math.max(0, offer.stockPerDay - purchased)
    const canAfford = coins >= offer.priceCopper
    const canBuy = isUnlocked && !isOwned && remainingStock > 0 && canAfford

    return {
      offer,
      isUnlocked,
      isOwned,
      remainingStock,
      canAfford,
      canBuy,
    }
  })
}

export function appraiseOfferById(
  customerId: string,
  characterId: string,
  customerList: readonly CustomerData[] = defaultCustomers,
  characterList: readonly CharacterData[] = allCharacters,
): OfferEvaluation | null {
  const customer = customerList.find(c => c.id === customerId)
  const character = characterList.find(c => c.id === characterId)

  if (!customer || !character)
    return null

  return evaluateCustomerOffer(customer, character)
}

export function appraiseAmuletOfferById(
  customerId: string,
  amulet: CraftedAmulet,
  customerList: readonly CustomerData[] = defaultCustomers,
  characterList: readonly CharacterData[] = allCharacters,
): OfferEvaluation | null {
  const customer = customerList.find(c => c.id === customerId)

  if (!customer)
    return null

  return evaluateCustomerAmuletOffer(customer, amulet, characterList)
}
