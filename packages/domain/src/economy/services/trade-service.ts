import type {
  CharacterData,
  CustomerData,
  MerchantOfferData,
} from '@dao-of-ink/data'
import type { AvailabilityInput } from '../../book/services/chapter-pacing'
import type { CraftedAmulet } from '../../grammar/entities/amulet'
import { allCharacters } from '@dao-of-ink/data/characters'
import { getChapterByNumber, getChapterNumber, getChapterRoster } from '@dao-of-ink/data/curriculum'
import { customers as defaultCustomers, merchantOffers as defaultMerchantOffers } from '@dao-of-ink/data/shop'
import { canCustomerSpawn } from '../../book/services/chapter-pacing'
import { getCraftedAmuletCopperValue, getSpellFormulaById } from '../../grammar/services/grammar-service'
import { evaluateFormula } from '../../grammar/services/parser'
import { matchesPhraseRequest } from '../../grammar/services/phrase-request'
import { AMULET_MARGIN_MULTIPLIER, getAmuletMaterialFloorCopper } from '../../grammar/value-objects/amulet-values'
import { getShopCampaignProgress, hasCompletedCampaignScene } from './campaign-service'
import { customerRequestKey, rotateRegularCustomers } from './customer-rotation'
import { generateDynamicHskCustomers } from './dynamic-customer-service'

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

/** Один случайный визит на каждую пару дней. Расписание воспроизводится при загрузке. */
export function isCharacterMerchantDay(day: number): boolean {
  const offset = day - 1
  const visit = Math.floor(mulberry32(Math.floor(offset / 2) + 6193)() * 2)

  return offset % 2 === visit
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
 * - preferredItemIds: превосходное совпадение (+35% меди, +1 репутация)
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
    const bonusRep = isHigherBonus ? customer.reward.reputation + 1 : customer.reward.reputation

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
    const copperReward = Math.max(4, Math.round(customer.reward.copper * 0.75))
    const reputationReward = Math.max(1, Math.round(customer.reward.reputation * 0.6))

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

function matchesAmuletRequest(customer: CustomerData, amulet: CraftedAmulet, charById: ReadonlyMap<string, CharacterData>): boolean {
  const request = customer.phraseRequest

  if (!request)
    return true

  const formula = getSpellFormulaById(amulet.formulaId)

  if (!formula)
    return false

  const cells = amulet.characterIds.map(id => charById.get(id))

  return cells.every(cell => cell !== undefined) && matchesPhraseRequest(request, evaluateFormula(cells, formula))
}

export function evaluateCustomerAmuletOffer(customer: CustomerData, amulet: CraftedAmulet, characterList: readonly CharacterData[] = allCharacters): OfferEvaluation {
  const charById = new Map(characterList.map(c => [c.id, c]))

  if (customer.studyLine) {
    const characters = amulet.characterIds.map(id => charById.get(id)?.char)
    const matchesText = characters.every(Boolean) && characters.join('') === customer.studyLine.target
    const materialFloor = getAmuletMaterialFloorCopper(amulet.characterIds.length)

    return evaluateStudyOffer(
      customer,
      customer.requestKind === 'amulet' && matchesText,
      amulet.withoutStencil,
      materialFloor,
    )
  }

  const isAmuletOrder = customer.requestKind === 'amulet'
  const masteryMultiplier = amulet.withoutStencil ? 2 : 1
  const masteryRepBonus = amulet.withoutStencil ? 2 : 0
  const materialFloor = getAmuletMaterialFloorCopper(amulet.characterIds.length)

  if (isAmuletOrder) {
    const formulaMatches = !customer.requiredFormulaId || customer.requiredFormulaId === amulet.formulaId
    const requiredChars = customer.requiredCharacterIds ?? []
    const charMatches = customer.phraseRequest
      ? true
      : requiredChars.length === 0 || requiredChars.some(id => amulet.characterIds.includes(id))
    const phraseMatches = matchesAmuletRequest(customer, amulet, charById)

    if (formulaMatches && charMatches && phraseMatches) {
      const rawCopper = customer.reward.copper * AMULET_MARGIN_MULTIPLIER * masteryMultiplier
      const copperReward = Math.round(Math.max(rawCopper, materialFloor * masteryMultiplier))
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

    if (!customer.phraseRequest && customer.requiredFormulaId && requiredChars.length > 0 && formulaMatches !== charMatches) {
      const baseCopper = Math.max(6, Math.round(customer.reward.copper * 0.7 * AMULET_MARGIN_MULTIPLIER), materialFloor)
      const copperReward = Math.round(baseCopper * masteryMultiplier)
      const reputationReward = Math.max(1, Math.round(customer.reward.reputation * 0.65)) + (amulet.withoutStencil ? 1 : 0)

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
    const amuletValue = getCraftedAmuletCopperValue(amulet, charById)
    const copperReward = Math.round(Math.max(customer.reward.copper, amuletValue, materialFloor) * (amulet.withoutStencil ? 1.15 : 1))
    const reputationReward = customer.reward.reputation + (amulet.withoutStencil ? 1 : 0)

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

function evaluateStudyOffer(
  customer: CustomerData,
  matches: boolean,
  withoutStencil = false,
  materialFloor = 0,
): OfferEvaluation {
  const perfect = matches && withoutStencil
  const amuletMargin = customer.requestKind === 'amulet' ? AMULET_MARGIN_MULTIPLIER : 1
  const rawCopper = customer.reward.copper * amuletMargin
  const floorBase = customer.requestKind === 'amulet' ? Math.max(rawCopper, materialFloor) : rawCopper

  return {
    verdict: matches ? (perfect ? 'perfect' : 'accepted') : 'rejected',
    accepted: matches,
    relevanceScore: matches ? (perfect ? 100 : 92) : 0,
    copperReward: matches ? Math.round(floorBase * (perfect ? 2 : 1)) : 0,
    reputationReward: matches ? customer.reward.reputation + (perfect ? 2 : 0) : 0,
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
  const regularOffers = deterministicShuffle(eligible.filter(o => o.kind !== 'ink' && o.kind !== 'ink-capacity' && o.kind !== 'scroll' && o.kind !== 'formula'), day * 5381 + 29)

  const picked: MerchantOfferData[] = []
  const bottles = eligible.filter(offer => offer.kind === 'ink-capacity')
  const bottle = bottles.length ? bottles[day % bottles.length] : undefined

  if (inkOffers.length > 0)
    picked.push(inkOffers[0])

  if (availableFormulaOffers.length > 0) {
    const rotatedFormulaOffers = [...availableFormulaOffers].sort((a, b) => a.id.localeCompare(b.id))
    const preferred = rotatedFormulaOffers.find(offer => offer.formulaId === priorityFormulaId)
    const rotationIndex = ((day - 1) % rotatedFormulaOffers.length + rotatedFormulaOffers.length) % rotatedFormulaOffers.length
    picked.push(preferred ?? rotatedFormulaOffers[rotationIndex]!)
  }

  if (availableScrollOffers.length > 0)
    picked.push(availableScrollOffers[0])

  if (bottle)
    picked.push(bottle)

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

export interface ShopLessonProgress {
  chapter: number
  visitorId?: string
}

export interface ShopTraffic {
  customerTarget: number
  trend: -1 | 0 | 1
}

export const initialShopTraffic: ShopTraffic = { customerTarget: 3, trend: 0 }

export function updateShopTraffic(
  traffic: ShopTraffic,
  scheduledCustomers: number,
  served: number,
  dismissed: number,
): ShopTraffic {
  const majority = scheduledCustomers / 2
  const trend = served > majority ? 1 : dismissed > majority ? -1 : 0

  if (trend === 0 || trend !== traffic.trend)
    return { customerTarget: traffic.customerTarget, trend }

  return {
    customerTarget: Math.max(3, Math.min(6, traffic.customerTarget + trend)),
    trend: 0,
  }
}

export function getShopRoster(day: number, lessonChapter?: number) {
  return lessonChapter !== undefined && lessonChapter >= 5 && lessonChapter <= 9
    ? getChapterByNumber(lessonChapter)
    : getChapterRoster(day)
}

export function getWalkInCustomerBlockers(
  customer: CustomerData,
  reputation: number,
  availability: AvailabilityInput,
  chapter = Number.POSITIVE_INFINITY,
) {
  return {
    reputation: customer.minReputation > reputation,
    request: (customer.minChapter ?? 0) > chapter || !canCustomerSpawn(customer, availability),
  }
}

/**
 * Детерминированно формирует очередь посетителей лавки на конкретный день.
 * Ростер задаёт базовое число гостей и расписание монаха.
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
  unlockedCharacterIds: readonly string[] = [],
  lesson?: ShopLessonProgress,
  customerTarget?: number,
  includeDynamicHsk = false,
): ShopVisitor[] {
  const safeDay = Math.max(0, Math.floor(day))

  if (safeDay === 0)
    return []

  const availability: AvailabilityInput = { unlockedCharacterIds, ownedFormulaIds }
  const isTutorialSchedule = safeDay <= 2 && (!lesson || lesson.chapter === 0)
  const isFirstChapter = lesson?.chapter === 1
  const isLateLesson = lesson && lesson.chapter >= 5 && lesson.chapter <= 9
  const roster = getShopRoster(safeDay, lesson?.chapter)
  const chapter = isLateLesson ? lesson.chapter : getChapterNumber(safeDay)
  const progressionChapter = lesson?.chapter ?? chapter
  const visitorsPerDay = lesson && !isTutorialSchedule
    ? Math.max(5, (customerTarget ?? initialShopTraffic.customerTarget) + 1)
    : customerTarget ?? roster?.visitorsPerDay ?? 4
  const queue: ShopVisitor[] = []
  const campaign = getShopCampaignProgress(completedOrderIds, catalog)

  const eligible = catalog.filter((customer) => {
    if (customer.campaign || customer.kind === 'story')
      return false

    const blockers = getWalkInCustomerBlockers(
      customer,
      reputation,
      availability,
      progressionChapter,
    )

    return !blockers.reputation && !blockers.request
  })

  if (isTutorialSchedule) {
    const starterCustomerIds = safeDay === 1 ? ['NPC-farmer-day1'] : ['NPC-farmer-01']

    for (const id of starterCustomerIds) {
      const customer = catalog.find(item => item.id === id)

      if (customer)
        queue.push({ type: 'customer', customer })
    }
  }
  else {
    const lessonVisitor = isLateLesson && lesson.visitorId
      ? catalog.find(customer => customer.id === lesson.visitorId && customer.campaign?.chapter === lesson.chapter)
      : undefined
    const calendarVisitor = campaign.nextCustomer
    const calendarChapter = calendarVisitor?.campaign?.chapter ?? 0
    const calendarVisitAllowed = calendarVisitor
      && (!lesson || (calendarChapter < 5 && calendarChapter <= progressionChapter && canCustomerSpawn(calendarVisitor, availability)))
      && campaign.nextDay !== null && safeDay >= campaign.nextDay
      && reputation >= calendarVisitor.minReputation
    const alreadyServedStoryToday = completedOrderIds.some(id => id.startsWith('story:') && id.endsWith(`:${safeDay}`))
    const story = lessonVisitor && !alreadyServedStoryToday && !hasCompletedCampaignScene(completedOrderIds, lessonVisitor.id)
      ? lessonVisitor
      : calendarVisitAllowed && !lessonVisitor ? calendarVisitor : null
    const storyGuest = story && canCustomerSpawnWithFormulas(story, ownedFormulaIds) ? story : null
    const knownIds = new Set(unlockedCharacterIds)
    const storyRequest = storyGuest ? customerRequestKey(storyGuest, knownIds) : undefined
    const specials = eligible.filter(customer => customer.kind === 'special'
      && customer.name !== storyGuest?.name
      && customerRequestKey(customer, knownIds) !== storyRequest)
    const special = deterministicShuffle(specials, safeDay * 4253 + 31)[0]
    const reserved = [storyGuest, special].filter(customer => customer != null)
    const regularCount = Math.max(1, visitorsPerDay - reserved.length)
    const regulars = eligible.filter(c => c.kind === 'regular')
    const dynamicHsk = includeDynamicHsk
      ? generateDynamicHskCustomers(
          unlockedCharacterIds,
          regulars.filter(customer => customer.requestKind !== 'amulet' && (customer.studyLine || customer.acceptedItemIds.length === 1)),
          allCharacters,
          safeDay,
          regularCount * 2,
        )
      : []
    const selected = rotateRegularCustomers(
      [...regulars, ...dynamicHsk],
      reserved,
      knownIds,
      safeDay,
      progressionChapter,
      regularCount,
    )

    for (const client of selected)
      queue.push({ type: 'customer', customer: client })

    if (storyGuest)
      queue.splice(isFirstChapter ? Math.min(1, queue.length) : 0, 0, { type: 'customer', customer: storyGuest })

    if (special)
      queue.splice(Math.min(2, queue.length), 0, { type: 'customer', customer: special })
  }

  if (safeDay === 1 && isTutorialSchedule)
    return queue

  // Монах приходит в дни, заданные ростером главы (null — каждый день).
  const merchantDays = roster?.merchantDays
  const merchantArrives = merchantDays === null || merchantDays === undefined || merchantDays.includes(safeDay)

  if (!merchantArrives)
    return queue

  const dailyOffers = offersCatalog.filter(offer => offer.chapter > 0 && offer.chapter <= progressionChapter)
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

  if (offerIds.length === 0)
    return queue

  const rand = mulberry32(safeDay * 9973 + 7)
  const minSlot = Math.min(1, queue.length)
  const maxSlot = Math.min(queue.length, 3)
  const merchantPos = minSlot + Math.floor(rand() * (maxSlot - minSlot + 1))
  const greeting = safeDay === 6
    ? 'Мир твоей мастерской! Принёс сосновую тушь и чертёж Вопроса с 吗 — он откроет амулеты.'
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

  return queue
}

export function listMerchantOffers(
  coins: number,
  reputation: number,
  boughtToday: Record<string, number>,
  offers: readonly MerchantOfferData[] = defaultMerchantOffers,
  ownedScrollIds: readonly string[] = [],
  completedScrollIds: readonly string[] = [],
  ownedFormulaIds: readonly string[] = [],
  inkCapacity = 0,
  ink = 0,
): MerchantOfferOverview[] {
  const ownedScrollSet = new Set([...ownedScrollIds, ...completedScrollIds])
  const ownedFormulaSet = new Set(ownedFormulaIds)

  return offers.map((offer) => {
    const isUnlocked = reputation >= offer.minReputation
    const isOwned = Boolean((offer.inkCapacity && inkCapacity >= offer.inkCapacity)
      || (offer.kind === 'scroll' && offer.scrollId && ownedScrollSet.has(offer.scrollId))
      || (offer.kind === 'formula' && offer.formulaId && ownedFormulaSet.has(offer.formulaId)))
    const purchased = boughtToday[offer.id] ?? 0
    const remainingStock = isOwned ? 0 : Math.max(0, offer.stockPerDay - purchased)
    const canAfford = coins >= offer.priceCopper
    const canBuy = isUnlocked && !isOwned && remainingStock > 0 && canAfford
      && (!offer.inkAmount || ink < inkCapacity || inkCapacity === 0)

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
