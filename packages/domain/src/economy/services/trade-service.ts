import type {
  CharacterData,
  CustomerData,
  MerchantOfferData,
  ShopOrderData,
} from '@dao-of-ink/data'
import type { CharacterStock } from '../../inventory/inventory-service'
import { allCharacters, customers as defaultCustomers, merchantOffers as defaultMerchantOffers, shopOrders as defaultShopOrders } from '@dao-of-ink/data'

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

export interface ShopRankInfo {
  level: number
  title: string
  hskLabel: string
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
}

const SHOP_RANKS: { level: number, minRep: number, title: string, hskLabel: string }[] = [
  { level: 1, minRep: 0, title: 'Ученик лавки', hskLabel: 'Глава 1 · HSK 1' },
  { level: 2, minRep: 20, title: 'Подмастерье туши', hskLabel: 'Глава 2 · HSK 2' },
  { level: 3, minRep: 50, title: 'Мастер иероглифа', hskLabel: 'Глава 3 · HSK 3' },
  { level: 4, minRep: 100, title: 'Великий Мастер Дао', hskLabel: 'Мастер Дао · HSK 3+' },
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
    hskLabel: current.hskLabel,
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
 * - иначе: вежливый отказ без потери таблички
 */
export function evaluateCustomerOffer(customer: CustomerData, offeredCharacter: CharacterData): OfferEvaluation {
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
    reputationReward: 0,
    bonusLabel: null,
    dialogue: customer.rejectDialogue,
  }
}

const MERCHANT_GREETINGS = [
  'Мир твоей мастерской! Я принес свежую сосновую тушь и редкие таблички из горных монастырей.',
  'По пути из столицы заглянул к тебе, мастер. Взгляни — не нужны ли тушь и ключи для новых свитков?',
  'Ветер перемен привел меня к твоему прилавку. Возьми что-нибудь в дорогу ремесла, пока я не ушел дальше.',
]

/**
 * Подбирает 4 актуальных товара, которые странствующий монах принес в этот визит.
 */
function pickDailyMerchantOffers(day: number, reputation: number, offersCatalog: readonly MerchantOfferData[]): string[] {
  const eligible = offersCatalog.filter(offer => offer.minReputation <= reputation)
  const inkOffers = deterministicShuffle(eligible.filter(o => o.kind === 'ink'), day * 3571 + 11)
  const otherOffers = deterministicShuffle(eligible.filter(o => o.kind !== 'ink'), day * 5381 + 29)

  const picked: MerchantOfferData[] = []

  if (inkOffers.length > 0)
    picked.push(inkOffers[0])

  for (const offer of otherOffers) {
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

/**
 * Детерминированно формирует очередь посетителей лавки на конкретный день
 * с учётом текущей репутации Дао: обычные покупатели, особый гость и визит странствующего монаха-торговца.
 */
export function generateDailyVisitors(
  day: number,
  reputation: number,
  catalog: readonly CustomerData[] = defaultCustomers,
  offersCatalog: readonly MerchantOfferData[] = defaultMerchantOffers,
): ShopVisitor[] {
  const safeDay = Math.max(1, Math.floor(day))
  const eligible = catalog.filter(c => c.minReputation <= reputation)
  const regulars = deterministicShuffle(eligible.filter(c => c.kind === 'regular'), safeDay * 7919 + 17)
  const specials = deterministicShuffle(eligible.filter(c => c.kind === 'special'), safeDay * 4253 + 31)

  const queue: ShopVisitor[] = []

  // На первый день всегда ставим первым Крестьянина Ли, если он есть — классический вводный заказ из ГДД
  if (safeDay === 1) {
    const farmerIdx = regulars.findIndex(c => c.id === 'NPC-farmer-01')

    if (farmerIdx > 0) {
      const [farmer] = regulars.splice(farmerIdx, 1)
      regulars.unshift(farmer)
    }
  }

  const regularCount = specials.length > 0 ? 3 : 4

  for (const client of regulars.slice(0, regularCount)) {
    queue.push({ type: 'customer', customer: client })
  }

  // Особый клиент приходит во второй половине дня
  if (specials.length > 0) {
    const insertAt = Math.min(2, queue.length)
    queue.splice(insertAt, 0, { type: 'customer', customer: specials[0] })
  }

  // Странствующий монах-торговец неожиданно заходит прямо к прилавку в середине/конце очереди
  const offerIds = pickDailyMerchantOffers(safeDay, reputation, offersCatalog)

  if (offerIds.length > 0) {
    const rand = mulberry32(safeDay * 9973 + 7)
    const minSlot = Math.min(1, queue.length)
    const maxSlot = Math.min(queue.length, 3)
    const merchantPos = minSlot + Math.floor(rand() * (maxSlot - minSlot + 1))
    const greeting = MERCHANT_GREETINGS[(safeDay - 1) % MERCHANT_GREETINGS.length]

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
): MerchantOfferOverview[] {
  return offers.map((offer) => {
    const isUnlocked = reputation >= offer.minReputation
    const purchased = boughtToday[offer.id] ?? 0
    const remainingStock = Math.max(0, offer.stockPerDay - purchased)
    const canAfford = coins >= offer.priceCopper
    const canBuy = isUnlocked && remainingStock > 0 && canAfford

    return {
      offer,
      isUnlocked,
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
