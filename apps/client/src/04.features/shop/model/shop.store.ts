import type { CharacterData, CustomerData } from '@dao-of-ink/data'
import type {
  CalligraphyExamVisitor,
  CounterfeitInspectionVisitor,
  CraftedAmulet,
  EnrichedCustomerVisitor,
  HaggleChallenge,
  HaggleResolution,
  InspectionSubmission,
  LessonBarterTerms,
  LiveShopVisitor,
  MerchantOfferOverview,
  MerchantVisitorData,
  OfferVerdict,
  ShopOrderOverview,
  ShopRankInfo,
  ToneCheckChallenge,
  UrgentCourierOrder,
} from '@dao-of-ink/domain'
import type { ShopWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters, customers } from '@dao-of-ink/data'
import {
  applyMasterSealBonus,
  countCharacters,
  evaluateCustomerDismissal,
  evaluateHaggleAnswer,
  evaluateToneCheckAnswer,
  getCampaignChronicle,
  getChapterZeroCustomerId,
  getChapterZeroSpecialOfferId,
  getProgressionVisitorId,
  getShopCampaignProgress,
  isCharacterMerchantDay,
  MASTER_SEAL_BONUS_PERCENT,
  matchesLessonBarterTerms,
  updateShopTraffic,
} from '@dao-of-ink/domain'
import ShopWorker from '@dao-of-ink/infrastructure/src/workers/shop-worker?worker'
import { createBirpc } from 'birpc'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

export type ShopSection = 'counter' | 'orders'

interface ShopDealFeedback {
  kind: 'merchant' | 'order'
  copperDelta?: number
  reputationDelta?: number
  dialogue: string
}

export interface ShopVisitResult {
  kind: 'sale' | 'rejected' | 'dismissed'
  followUp: 'queue' | 'tutorial' | 'retry'
  verdict?: OfferVerdict
  customerName: string
  offering?: {
    kind: 'tablet' | 'amulet'
    text: string
    outcome: 'sold' | 'lost' | 'returned'
  }
  bonusLabel?: string | null
  copperDelta?: number
  reputationDelta?: number
  dialogue?: string
}

export interface ShopDealLogEntry {
  id: number
  timestamp: string
  label: string
  char?: string
  copperDelta: number
  reputationDelta: number
  kind: 'sale' | 'order' | 'merchant'
}

export interface ShopDayStats {
  servedCount: number
  perfectCount: number
  dismissedCount: number
  ordersFulfilled: number
  copperEarned: number
  copperSpent: number
  reputationEarned: number
  dealsLog: ShopDealLogEntry[]
}

interface PendingToneCheckState {
  challenge: ToneCheckChallenge
  offeredCharacterId: string
  offeredChar: CharacterData
  baseCopper: number
  baseReputation: number
  verdict: OfferVerdict
  bonusLabel: string | null
  baseDialogue: string
  storyCustomerId?: string
}

interface ShopShift {
  day: number
  closed?: boolean
  completedAtMs?: number | null
  visitors: LiveShopVisitor[]
  visitorIndex: number
  boughtToday: Record<string, number>
  dayStats: ShopDayStats
}

const SHOP_SHIFT_KEY = 'dao-of-ink:shop-shift:v2'
export const EVENING_REST_DURATION_MS = 60_000
const RESERVATION_OWNER = 'shop-counter'
const CHARACTER_MERCHANT_ID = 'character-merchant'
const GUEST_PANEL_LEAD_MS = 320
const FIRST_GUEST_PAUSE_MS = 900

function formatTime(date: Date): string {
  return date.toTimeString().slice(0, 8)
}

function createEmptyDayStats(): ShopDayStats {
  return {
    servedCount: 0,
    perfectCount: 0,
    dismissedCount: 0,
    ordersFulfilled: 0,
    copperEarned: 0,
    copperSpent: 0,
    reputationEarned: 0,
    dealsLog: [],
  }
}

function loadShift(day: number): ShopShift | null {
  try {
    const saved = sessionStorage.getItem(SHOP_SHIFT_KEY)
    const shift: ShopShift | null = saved ? JSON.parse(saved) : null

    return shift?.day === day
      && Array.isArray(shift.visitors)
      && Number.isInteger(shift.visitorIndex)
      && shift.visitorIndex >= 0
      && shift.visitorIndex <= shift.visitors.length
      && shift.boughtToday
      && Array.isArray(shift.dayStats?.dealsLog)
      ? shift
      : null
  }
  catch {
    return null
  }
}

export const useShopStore = defineStore('shop', () => {
  const worker = new ShopWorker()
  const uiStore = useUiStore()
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()
  const writing = useWritingStore()
  const catalogById = new Map(allCharacters.map(c => [c.id, c]))

  const rpc = createBirpc<ShopWorkerAPI>({}, {
    post: data => worker.postMessage(data),
    on: data => worker.addEventListener('message', e => data(e.data)),
  })

  let arrivalTimer: ReturnType<typeof setTimeout> | undefined
  let panelTimer: ReturnType<typeof setTimeout> | undefined

  onScopeDispose(() => {
    clearTimeout(arrivalTimer)
    clearTimeout(panelTimer)
    rpc.$close()
    worker.terminate()
    inventory.release(RESERVATION_OWNER)
  })

  const activeSection = ref<ShopSection>('counter')
  const visitors = ref<LiveShopVisitor[]>([])
  const visitorIndex = ref(0)
  const presentedIndex = ref<number | null>(null)
  const isAwaitingNextGuest = ref(false)
  const isGuestPanelReady = ref(false)
  const arrivalDelayMs = ref(0)
  const counterTabletId = ref<string | null>(null)
  const counterAmuletId = ref<string | null>(null)
  const barterDraft = ref<{ lessonId: string, tablets: (string | null)[] } | null>(null)
  const audioRepeatsUsed = ref(0)
  const activeHaggle = shallowRef<HaggleChallenge | null>(null)
  const haggleResult = shallowRef<HaggleResolution | null>(null)
  const pendingToneCheck = shallowRef<PendingToneCheckState | null>(null)
  const isBusy = ref(false)
  const lastFeedback = ref<ShopDealFeedback | null>(null)
  const visitResult = shallowRef<ShopVisitResult | null>(null)
  const rank = ref<ShopRankInfo>({
    level: 1,
    title: 'Ученик лавки',
    currentMin: 0,
    nextThreshold: 20,
    progress: 0,
  })
  const orders = ref<ShopOrderOverview[]>([])
  const merchantOffers = ref<MerchantOfferOverview[]>([])
  const boughtToday = ref<Record<string, number>>({})
  const dayStats = ref<ShopDayStats>(createEmptyDayStats())
  const initializedForDay = ref<number | null>(null)
  const isShiftClosed = ref(false)
  const shiftCompletedAtMs = ref<number | null>(null)

  let logSeq = 0
  let refreshRev = 0
  let dayRev = 0

  const tutorialOfferId = computed(() => getChapterZeroSpecialOfferId(onboarding.chapterZeroStep, inventory.canBuySvo))
  const offersLightScroll = computed(() => tutorialOfferId.value === 'M-scroll-ming')
  const offersSvo = computed(() => tutorialOfferId.value === 'M-formula-svo')

  function createCharacterMerchant(): LiveShopVisitor {
    return {
      type: 'merchant',
      merchant: {
        id: CHARACTER_MERCHANT_ID,
        name: 'Странствующий каллиграф',
        role: 'Продавец уроков письма',
        dialogue: offersLightScroll.value
          ? 'Я принёс Свиток Света. В нём солнце и луна складываются в новый знак.'
          : offersSvo.value
            ? 'У тебя есть 你, 买 и 水. На этом трафарете из них получится первая фраза.'
            : onboarding.chapterZeroStep === 'moon-barter'
              ? 'У меня есть образец 月. Отдайте по табличке 水 и 日, и урок луны ваш.'
              : 'Я привёз образцы письма. Какой знак хотите освоить?',
        farewellDialogue: 'Ещё увидимся у прилавка.',
        offerIds: tutorialOfferId.value ? [tutorialOfferId.value] : inventory.characterLessonOffers.map(character => character.id),
      },
    }
  }

  const tutorialCustomers = new Map(customers.filter(customer => ['NPC-farmer-day1', 'NPC-farmer-day2-sun'].includes(customer.id)).map(customer => [customer.id, customer]))
  const currentVisitorEntry = computed<LiveShopVisitor | null>(() => {
    if (visitResult.value && visitResult.value.followUp !== 'retry')
      return null

    if (!onboarding.isChapterZero) {
      const index = presentedIndex.value

      return index === null ? null : visitors.value[index] ?? null
    }

    if (tutorialOfferId.value || inventory.characterLessonOffers.length > 0)
      return createCharacterMerchant()

    const visitorId = getChapterZeroCustomerId(onboarding.chapterZeroStep, inventory.progressionStep)
    const visitor = visitorId ? tutorialCustomers.get(visitorId) : undefined

    if (visitor)
      return { type: 'customer', customer: visitor }

    return null
  })

  const currentCustomerEntry = computed<EnrichedCustomerVisitor | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'customer' ? entry : null
  })

  const currentVisitor = computed<CustomerData | null>(() => currentCustomerEntry.value?.customer ?? null)

  const currentMerchant = computed<MerchantVisitorData | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'merchant' ? entry.merchant : null
  })

  const currentInspection = computed<CounterfeitInspectionVisitor | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'inspection' ? entry.inspection : null
  })

  const currentUrgentOrder = computed<UrgentCourierOrder | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'urgent' ? entry.order : null
  })

  const currentExamVisitor = computed<CalligraphyExamVisitor | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'exam' ? entry.exam : null
  })

  const isCounterCheckActive = computed(() => Boolean(pendingToneCheck.value || activeHaggle.value || currentInspection.value))

  const canStartHaggle = computed(() => {
    const entry = currentCustomerEntry.value

    return Boolean(entry
      && !onboarding.isChapterZero
      && !entry.customer.campaign
      && !entry.customer.studyLine
      && !entry.audioChallenge
      && counterTabletId.value
      && !activeHaggle.value
      && !haggleResult.value
      && !pendingToneCheck.value
      && !isBusy.value)
  })

  const isCharacterMerchant = computed(() => currentMerchant.value?.id === CHARACTER_MERCHANT_ID)

  const activeMerchantOffers = computed<(MerchantOfferOverview & { barterTerms?: LessonBarterTerms | null })[]>(() => {
    const merchant = currentMerchant.value

    if (!merchant)
      return []

    if (isCharacterMerchant.value && !tutorialOfferId.value) {
      return merchant.offerIds.flatMap((id) => {
        const character = catalogById.get(id)

        if (!character)
          return []

        const isOwned = inventory.unlockedCharacters.includes(id)
        const priceCopper = inventory.getCharacterLessonPrice(id)
        const canAfford = inventory.coins >= priceCopper
        const barterTerms = inventory.getCharacterLessonBarterTerms(id)

        return [{
          offer: {
            id,
            kind: 'character-lesson',
            title: character.char,
            subtitle: `${formatPinyin(character.pinyin)} · ${character.translation}`,
            icon: 'i-mdi-brush-outline',
            priceCopper,
            chapter: inventory.progressionStep?.chapter ?? 1,
            minReputation: 0,
            stockPerDay: 1,
          },
          isOwned,
          isUnlocked: true,
          remainingStock: isOwned ? 0 : 1,
          canAfford,
          canBuy: canAfford && !isOwned && !barterTerms?.requiredCharacterIds,
          barterTerms,
        }]
      })
    }

    const idSet = new Set(merchant.offerIds)

    return merchantOffers.value
      .filter(({ offer }) => idSet.has(offer.id) && inventory.canBuyMerchantStock(offer.items ?? [])
        && (offer.formulaId !== 'F-svo' || inventory.canBuySvo)
        && (offer.formulaId !== 'F-question' || inventory.hasProgressionAction('trace:C-ma')))
      .map((item) => {
        if (!offersSvo.value || item.canAfford)
          return item

        return {
          ...item,
          offer: { ...item.offer, priceCopper: inventory.coins },
          canAfford: true,
          canBuy: item.isUnlocked && !item.isOwned && item.remainingStock > 0,
        }
      })
  })

  const barterOffer = computed(() => {
    if (!isCharacterMerchant.value || activeSection.value !== 'counter')
      return null

    const lessonId = barterDraft.value?.lessonId ?? (onboarding.chapterZeroStep === 'moon-barter' ? 'R-yue' : null)

    if (!lessonId)
      return null

    const item = activeMerchantOffers.value.find(item => item.offer.id === lessonId)
    const terms = item?.barterTerms

    if (!item || !terms)
      return null

    return { lessonId, glyph: item.offer.title, terms }
  })
  const barterSlots = computed(() => {
    const offer = barterOffer.value

    return offer
      ? Array.from({ length: offer.terms.tabletCount }, (_, index) => barterDraft.value?.tablets[index] ?? null)
      : []
  })
  const barterPayment = computed(() => barterSlots.value.filter(id => id !== null))
  const canSubmitBarter = computed(() => {
    const terms = barterOffer.value?.terms
    const payment = barterPayment.value.map(id => catalogById.get(id))

    return Boolean(terms && payment.every(character => character !== undefined) && matchesLessonBarterTerms(payment, terms))
  })

  watch(barterOffer, (offer) => {
    if (!offer)
      closeBarter()
  })

  const isDayComplete = computed(() => !visitResult.value && (onboarding.isChapterZero
    ? onboarding.isFirstDawnPending
    : initializedForDay.value === inventory.day
      && (isShiftClosed.value || (!isAwaitingNextGuest.value && visitorIndex.value >= visitors.value.length))))

  const scheduledCustomers = computed(() => visitors.value.filter(visitor => visitor.type === 'customer').length)
  const isBusyShift = computed(() => scheduledCustomers.value >= 5)

  const remainingVisitorsCount = computed(() => onboarding.isChapterZero
    ? Number(Boolean(currentVisitorEntry.value))
    : isShiftClosed.value ? 0 : Math.max(0, visitors.value.length - visitorIndex.value))

  const counterTablet = computed<CharacterData | null>(() => {
    if (!counterTabletId.value)
      return null

    return catalogById.get(counterTabletId.value) ?? null
  })

  const counterAmulet = computed<CraftedAmulet | null>(() => {
    if (!counterAmuletId.value)
      return null

    return inventory.craftedAmulets.find(a => a.id === counterAmuletId.value) ?? null
  })

  const hasCounterOffering = computed(() => Boolean(counterTablet.value || counterAmulet.value))
  const nextDismissPenalty = computed(() => {
    const customer = currentVisitor.value

    if (!customer || inventory.reputation <= 0)
      return 0

    return Math.min(inventory.reputation, Math.abs(evaluateCustomerDismissal(customer, dayStats.value.dismissedCount).reputationDelta))
  })

  const claimableOrdersCount = computed(() => orders.value.filter(o => o.canFulfill).length)
  const campaign = computed(() => getShopCampaignProgress(inventory.completedOrderIds))
  const activeStoryVisitor = computed(() => (currentVisitor.value?.campaign ? currentVisitor.value : null))
  const campaignChronicle = computed(() => getCampaignChronicle(inventory.completedOrderIds, activeStoryVisitor.value))

  function availableStockSnapshot(): Record<string, number> {
    const stock: Record<string, number> = {}

    for (const item of allCharacters) {
      const free = inventory.availableQuantity(item.id)

      if (free > 0)
        stock[item.id] = free
    }

    return stock
  }

  function syncCounterReservation() {
    if (!counterTabletId.value) {
      inventory.release(RESERVATION_OWNER)

      return
    }

    const ok = inventory.reserve(RESERVATION_OWNER, { [counterTabletId.value]: 1 })

    if (!ok) {
      counterTabletId.value = null
      inventory.release(RESERVATION_OWNER)
    }
  }

  async function refreshDerived() {
    if (!inventory.isLoaded)
      return

    const rev = ++refreshRev
    const stock = availableStockSnapshot()
    const [nextRank, nextOrders, nextMerchant] = await Promise.all([
      rpc.getRank(inventory.reputation),
      rpc.listOrders(
        stock,
        inventory.reputation,
        [...inventory.completedOrderIds],
        [...inventory.unlockedCharacters],
      ),
      rpc.listMerchant(
        inventory.coins,
        inventory.reputation,
        { ...boughtToday.value },
        [...inventory.ownedScrollIds],
        [...inventory.completedScrollIds],
        [...inventory.ownedFormulaIds],
        inventory.inkCapacity,
        inventory.ink,
      ),
    ])

    if (rev !== refreshRev)
      return

    rank.value = nextRank
    orders.value = nextOrders
    merchantOffers.value = nextMerchant
  }

  function queueCharacterMerchant() {
    if (
      onboarding.isChapterZero
      || isShiftClosed.value
      || initializedForDay.value !== inventory.day
      || !isCharacterMerchantDay(inventory.day)
      || visitors.value.some(visitor => visitor.type === 'merchant' && visitor.merchant.id === CHARACTER_MERCHANT_ID)
      || inventory.characterLessonOffers.length === 0
    ) {
      return
    }

    visitors.value = [...visitors.value, createCharacterMerchant()]
  }

  watch(() => inventory.characterLessonOffers, () => {
    const before = visitors.value.length
    queueCharacterMerchant()

    // Календарь может подкинуть каллиграфа прямо в середине смены.
    if (visitors.value.length !== before && !visitResult.value && !isAwaitingNextGuest.value && presentedIndex.value === null)
      awaitNextGuest(FIRST_GUEST_PAUSE_MS)
  })

  function clearArrivalTimer() {
    clearTimeout(arrivalTimer)
    arrivalTimer = undefined
  }

  function clearPanelTimer() {
    clearTimeout(panelTimer)
    panelTimer = undefined
  }

  /**
   * Ставит следующего гостя к прилавку. Панель с заказом разворачивается только
   * после того, как спрайт уже вошёл: гость не «говорит» раньше, чем появился.
   */
  function presentNextVisitor(): boolean {
    if (!isAwaitingNextGuest.value)
      return false

    showNextVisitor()

    return true
  }

  function resetVisitorEncounterState() {
    audioRepeatsUsed.value = 0
    activeHaggle.value = null
    haggleResult.value = null
    pendingToneCheck.value = null
  }

  function showNextVisitor() {
    clearArrivalTimer()
    clearPanelTimer()
    resetVisitorEncounterState()

    isAwaitingNextGuest.value = false
    arrivalDelayMs.value = 0
    presentedIndex.value = !isShiftClosed.value && visitorIndex.value < visitors.value.length ? visitorIndex.value : null

    if (presentedIndex.value === null) {
      isGuestPanelReady.value = true

      return
    }

    isGuestPanelReady.value = false
    panelTimer = setTimeout(() => {
      isGuestPanelReady.value = true
    }, GUEST_PANEL_LEAD_MS)
  }

  function awaitNextGuest(delayMs: number) {
    if (onboarding.isChapterZero)
      return

    clearArrivalTimer()
    clearPanelTimer()

    presentedIndex.value = null
    isGuestPanelReady.value = false
    isAwaitingNextGuest.value = true
    arrivalDelayMs.value = delayMs

    arrivalTimer = setTimeout(presentNextVisitor, delayMs)
  }

  function showVisitResult(result: ShopVisitResult) {
    lastFeedback.value = null
    visitResult.value = result

    if (result.followUp === 'queue') {
      clearPanelTimer()
      presentedIndex.value = null
      isGuestPanelReady.value = false
    }
  }

  function continueVisit() {
    const result = visitResult.value

    if (!result)
      return

    visitResult.value = null

    if (result.followUp === 'queue')
      showNextVisitor()
  }

  async function initDay(force = false) {
    await inventory.load()

    if (onboarding.isChapterZero || (!force && initializedForDay.value === inventory.day)) {
      if (onboarding.isChapterZero) {
        clearArrivalTimer()
        presentedIndex.value = null
        isAwaitingNextGuest.value = false
        isGuestPanelReady.value = true
      }

      await refreshDerived()

      return
    }

    const request = ++dayRev
    const day = inventory.day
    const step = inventory.progressionStep
    const savedShift = force ? null : loadShift(day)
    const queue = savedShift?.visitors ?? await rpc.generateLiveVisitors({
      day,
      reputation: inventory.reputation,
      isTutorial: onboarding.isChapterZero,
      ownedScrollIds: [...inventory.ownedScrollIds],
      completedScrollIds: [...inventory.completedScrollIds],
      ownedFormulaIds: [...inventory.ownedFormulaIds],
      completedOrderIds: [...inventory.completedOrderIds],
      unlockedCharacterIds: [...inventory.unlockedCharacters],
      lesson: { chapter: step?.chapter ?? 10, visitorId: getProgressionVisitorId(step) },
      customerTarget: inventory.shopTraffic.customerTarget,
      customerMemories: Object.fromEntries(Object.entries(inventory.customerMemories).map(([k, v]) => [k, { ...v }])),
      passedExamToday: inventory.hasPassedExamToday,
    })

    if (request !== dayRev || day !== inventory.day || onboarding.isChapterZero)
      return

    visitors.value = queue
    isShiftClosed.value = savedShift?.closed === true
    shiftCompletedAtMs.value = savedShift?.completedAtMs ?? null
    visitorIndex.value = savedShift?.visitorIndex ?? 0
    visitResult.value = null
    clearCounter(true)
    boughtToday.value = savedShift?.boughtToday ?? {}
    dayStats.value = savedShift?.dayStats ?? createEmptyDayStats()
    logSeq = dayStats.value.dealsLog[0]?.id ?? 0
    initializedForDay.value = day
    queueCharacterMerchant()
    clearArrivalTimer()

    if (savedShift || visitorIndex.value >= visitors.value.length)
      showNextVisitor()
    else
      awaitNextGuest(FIRST_GUEST_PAUSE_MS)

    await refreshDerived()
  }

  watch(isDayComplete, (complete) => {
    if (complete && !onboarding.isChapterZero && inventory.day >= 2) {
      shiftCompletedAtMs.value ??= Date.now()
    }
    else if (!complete) {
      shiftCompletedAtMs.value = null
    }
  }, { immediate: true })

  watch([initializedForDay, isShiftClosed, shiftCompletedAtMs, visitors, visitorIndex, boughtToday, dayStats], () => {
    const day = initializedForDay.value

    if (day === null || day !== inventory.day || onboarding.isChapterZero)
      return

    const shift: ShopShift = {
      day,
      closed: isShiftClosed.value,
      completedAtMs: shiftCompletedAtMs.value,
      visitors: visitors.value,
      visitorIndex: visitorIndex.value,
      boughtToday: boughtToday.value,
      dayStats: dayStats.value,
    }

    try {
      sessionStorage.setItem(SHOP_SHIFT_KEY, JSON.stringify(shift))
    }
    catch {
      // The shift remains playable when browser storage is unavailable.
    }
  }, { deep: true })

  watch(() => [
    inventory.isLoaded,
    onboarding.isChapterZero,
    inventory.quantities,
    inventory.coins,
    inventory.inkCapacity,
    inventory.ink,
    inventory.reputation,
    inventory.completedOrderIds,
    inventory.ownedScrollIds,
    inventory.completedScrollIds,
    inventory.ownedFormulaIds,
    inventory.craftedAmulets,
    inventory.day,
  ], () => {
    if (!inventory.isLoaded)
      return

    if (counterTabletId.value && inventory.availableQuantity(counterTabletId.value, RESERVATION_OWNER) < 1) {
      counterTabletId.value = null
      inventory.release(RESERVATION_OWNER)
    }

    if (!isBusy.value && barterPayment.value.some(id => inventory.availableQuantity(id, RESERVATION_OWNER) < 1))
      setBarterTablets(barterSlots.value.map(id => id && inventory.availableQuantity(id, RESERVATION_OWNER) > 0 ? id : null))

    if (counterAmuletId.value && !inventory.craftedAmulets.some(a => a.id === counterAmuletId.value))
      counterAmuletId.value = null

    if (initializedForDay.value !== inventory.day)
      void initDay()
    else
      void refreshDerived()
  }, { deep: true, immediate: true })

  function setSection(section: ShopSection) {
    if (isCounterCheckActive.value && section !== 'counter')
      return

    activeSection.value = section
  }

  function openBarter(lessonId: string) {
    if (isBusy.value || !isCharacterMerchant.value
      || !activeMerchantOffers.value.some(item => item.offer.id === lessonId && item.barterTerms)) {
      return false
    }

    if (barterOffer.value?.lessonId !== lessonId) {
      clearCounter()
      barterDraft.value = { lessonId, tablets: [] }
    }

    return true
  }

  function closeBarter() {
    if (!barterDraft.value)
      return

    barterDraft.value = null
    inventory.release(RESERVATION_OWNER)
  }

  function findBarterSlot(characterId: string, requestedSlot?: number): number {
    const offer = barterOffer.value

    if (!offer || isBusy.value || !inventory.unlockedCharacters.includes(characterId)
      || barterPayment.value.includes(characterId) || inventory.availableQuantity(characterId, RESERVATION_OWNER) < 1) {
      return -1
    }

    const required = offer.terms.requiredCharacterIds
    const slot = requestedSlot ?? (required ? required.indexOf(characterId) : barterSlots.value.indexOf(null))

    if (barterSlots.value[slot] !== null || (required && required[slot] !== characterId))
      return -1

    return slot
  }

  function setBarterTablets(tablets: (string | null)[]) {
    const offer = barterOffer.value

    if (!offer || !inventory.reserve(RESERVATION_OWNER, countCharacters(tablets.filter(id => id !== null))))
      return false

    barterDraft.value = { lessonId: offer.lessonId, tablets }

    return true
  }

  function placeBarterTablet(characterId: string, requestedSlot?: number) {
    const slot = findBarterSlot(characterId, requestedSlot)

    if (slot < 0)
      return false

    const tablets = [...barterSlots.value]
    tablets[slot] = characterId

    return setBarterTablets(tablets)
  }

  function removeBarterTablet(slot: number) {
    if (isBusy.value || !barterSlots.value[slot])
      return

    const tablets = [...barterSlots.value]
    tablets[slot] = null
    setBarterTablets(tablets)
  }

  async function submitBarter() {
    const offer = barterOffer.value

    return offer && canSubmitBarter.value
      ? buyMerchantOffer(offer.lessonId, barterPayment.value)
      : false
  }

  function placeOnCounter(characterId: string): boolean {
    if (isBusy.value || visitResult.value || isCounterCheckActive.value || !currentVisitor.value || (onboarding.isTutorialActive && !currentVisitor.value.acceptedItemIds.includes(characterId)))
      return false

    counterAmuletId.value = null

    if (counterTabletId.value === characterId)
      return true

    if (inventory.availableQuantity(characterId, RESERVATION_OWNER) < 1)
      return false

    counterTabletId.value = characterId
    syncCounterReservation()

    return counterTabletId.value === characterId
  }

  function placeAmuletOnCounter(amuletId: string): boolean {
    if (isBusy.value || visitResult.value || isCounterCheckActive.value || !currentVisitor.value || onboarding.isTutorialActive)
      return false

    if (!inventory.craftedAmulets.some(a => a.id === amuletId))
      return false

    counterTabletId.value = null
    inventory.release(RESERVATION_OWNER)
    counterAmuletId.value = amuletId

    return true
  }

  function clearCounter(force = false) {
    if (!force && (pendingToneCheck.value || activeHaggle.value))
      return

    barterDraft.value = null
    counterTabletId.value = null
    counterAmuletId.value = null
    activeHaggle.value = null
    pendingToneCheck.value = null
    inventory.release(RESERVATION_OWNER)
  }

  function requestAudioRepeat(): boolean {
    const audio = currentCustomerEntry.value?.audioChallenge

    if (!audio || audioRepeatsUsed.value >= audio.maxRepeats)
      return false

    audioRepeatsUsed.value += 1

    return true
  }

  async function startHaggle(): Promise<boolean> {
    if (!canStartHaggle.value || !counterTabletId.value)
      return false

    isBusy.value = true

    try {
      const seed = inventory.day * 977 + visitorIndex.value * 131 + dayStats.value.servedCount * 53 + counterTabletId.value.length * 19
      const challenge = await rpc.buildHaggle(counterTabletId.value, [...inventory.unlockedCharacters], seed)

      if (!challenge)
        return false

      activeHaggle.value = challenge

      return true
    }
    finally {
      isBusy.value = false
    }
  }

  function answerHaggle(choiceId: string): HaggleResolution | null {
    const challenge = activeHaggle.value

    if (!challenge)
      return null

    const resolution = evaluateHaggleAnswer(challenge, choiceId)
    haggleResult.value = resolution
    activeHaggle.value = null

    return resolution
  }

  function applySaleModifiers(baseCopper: number, baseReputation: number, existingBonusLabel: string | null) {
    let copper = baseCopper
    let reputation = baseReputation
    const labels: string[] = existingBonusLabel ? [existingBonusLabel] : []
    const entry = currentCustomerEntry.value

    if (entry?.audioChallenge) {
      copper = Math.round(copper * entry.audioChallenge.bonusCopperMultiplier)
      reputation += entry.audioChallenge.bonusReputation
      labels.push('На слух +20%')
    }

    if (entry?.memoryContext) {
      copper = Math.round(copper * entry.memoryContext.loyaltyBonusMultiplier)
      labels.push(entry.memoryContext.loyaltyLabel)
    }

    if (haggleResult.value) {
      copper = Math.max(4, Math.round(copper * haggleResult.value.multiplier))
      reputation += haggleResult.value.reputationBonus
      labels.push(haggleResult.value.bonusLabel)
    }

    if (inventory.hasMasterSealToday) {
      copper = applyMasterSealBonus(copper, true)
      labels.push(`Печать Мастера +${MASTER_SEAL_BONUS_PERCENT}%`)
    }

    return {
      copper,
      reputation,
      bonusLabel: labels.length > 0 ? labels.join(' · ') : null,
    }
  }

  async function finalizeTabletSale(params: {
    visitor: CustomerData
    offeredId: string
    offeredChar: CharacterData
    copperReward: number
    reputationReward: number
    verdict: OfferVerdict
    bonusLabel: string | null
    dialogue: string
    storyCustomerId?: string
    isTutorialVisit: boolean
  }): Promise<ShopVisitResult | null> {
    const reputationDelta = await inventory.sellCharacter(
      params.offeredId,
      params.copperReward,
      params.reputationReward,
      RESERVATION_OWNER,
      params.storyCustomerId,
    )

    if (reputationDelta === null)
      return null

    await inventory.recordGuestMemory({
      customerName: params.visitor.name,
      day: inventory.day,
      itemKind: 'tablet',
      itemText: params.offeredChar.char,
      itemTranslation: params.offeredChar.translation,
    })

    counterTabletId.value = null
    resetVisitorEncounterState()
    visitorIndex.value += 1
    dayStats.value.reputationEarned += reputationDelta
    dayStats.value.servedCount += 1

    if (params.verdict === 'perfect')
      dayStats.value.perfectCount += 1

    dayStats.value.copperEarned += params.copperReward
    pushLog({
      label: params.visitor.name,
      char: params.offeredChar.char,
      copperDelta: params.copperReward,
      reputationDelta,
      kind: 'sale',
    })

    const feedback: ShopVisitResult = {
      kind: 'sale',
      followUp: params.isTutorialVisit ? 'tutorial' : 'queue',
      verdict: params.verdict,
      customerName: params.visitor.name,
      offering: { kind: 'tablet', text: params.offeredChar.char, outcome: 'sold' },
      bonusLabel: params.bonusLabel,
      copperDelta: params.copperReward,
      reputationDelta,
      dialogue: params.dialogue,
    }
    showVisitResult(feedback)
    await refreshDerived()

    return feedback
  }

  async function answerToneCheck(selectedPinyin: string): Promise<ShopVisitResult | null> {
    const pending = pendingToneCheck.value
    const visitor = currentVisitor.value

    if (!pending || !visitor || isBusy.value)
      return null

    isBusy.value = true

    try {
      const resolution = evaluateToneCheckAnswer(
        pending.challenge,
        selectedPinyin,
        pending.baseCopper,
        pending.baseReputation,
      )
      pendingToneCheck.value = null

      if (resolution.aborted) {
        clearCounter(true)
        const appliedDelta = await inventory.adjustReputation(resolution.reputationReward)
        resetVisitorEncounterState()
        visitorIndex.value += 1
        dayStats.value.dismissedCount += 1
        dayStats.value.reputationEarned += appliedDelta

        const abortedResult: ShopVisitResult = {
          kind: 'rejected',
          followUp: 'queue',
          customerName: visitor.name,
          offering: { kind: 'tablet', text: pending.offeredChar.char, outcome: 'returned' },
          reputationDelta: appliedDelta,
          dialogue: resolution.dialogue,
        }
        showVisitResult(abortedResult)
        await refreshDerived()

        return abortedResult
      }

      const combinedBonus = [pending.bonusLabel, resolution.bonusLabel].filter(Boolean).join(' · ') || null
      const adjusted = applySaleModifiers(resolution.copperReward, resolution.reputationReward, combinedBonus)

      return await finalizeTabletSale({
        visitor,
        offeredId: pending.offeredCharacterId,
        offeredChar: pending.offeredChar,
        copperReward: adjusted.copper,
        reputationReward: adjusted.reputation,
        verdict: resolution.passed ? 'perfect' : pending.verdict,
        bonusLabel: adjusted.bonusLabel,
        dialogue: resolution.dialogue,
        storyCustomerId: pending.storyCustomerId,
        isTutorialVisit: onboarding.isChapterZero,
      })
    }
    finally {
      isBusy.value = false
    }
  }

  async function submitInspection(submission: InspectionSubmission): Promise<ShopVisitResult | null> {
    const inspection = currentInspection.value

    if (!inspection || isBusy.value)
      return null

    isBusy.value = true

    try {
      // Снимаем реактивный Proxy Vue перед отправкой в Web Worker (structured clone)
      const plainInspection: CounterfeitInspectionVisitor = inspection.mode === 'lookalike'
        ? {
            ...inspection,
            presentedChars: [...inspection.presentedChars],
            correctionChoices: [...inspection.correctionChoices],
          }
        : {
            ...inspection,
            scrambledChars: [...inspection.scrambledChars],
            correctChars: [...inspection.correctChars],
            swapIndices: [inspection.swapIndices[0], inspection.swapIndices[1]],
          }
      const plainSubmission: InspectionSubmission = submission.mode === 'lookalike'
        ? { mode: 'lookalike', chosenChar: submission.chosenChar }
        : { mode: 'scrambled-amulet', arrangedChars: [...submission.arrangedChars] }
      const evaluation = await rpc.evaluateInspection(plainInspection, plainSubmission)
      const finalCopper = evaluation.passed
        ? applyMasterSealBonus(evaluation.copperReward, inventory.hasMasterSealToday)
        : 0
      const awarded = await inventory.awardEncounterOutcome({
        copperDelta: finalCopper,
        reputationDelta: evaluation.reputationDelta,
      })

      resetVisitorEncounterState()
      visitorIndex.value += 1
      dayStats.value.reputationEarned += awarded.reputationDelta

      if (evaluation.passed) {
        dayStats.value.servedCount += 1
        dayStats.value.perfectCount += 1
        dayStats.value.copperEarned += awarded.copperDelta
        pushLog({
          label: `${inspection.visitorName} (Осмотр)`,
          char: inspection.mode === 'lookalike' ? inspection.authenticChar : inspection.correctChars.join(''),
          copperDelta: awarded.copperDelta,
          reputationDelta: awarded.reputationDelta,
          kind: 'sale',
        })
      }
      else {
        dayStats.value.dismissedCount += 1
      }

      const result: ShopVisitResult = {
        kind: evaluation.passed ? 'sale' : 'rejected',
        followUp: 'queue',
        verdict: evaluation.passed ? 'perfect' : 'rejected',
        customerName: inspection.visitorName,
        bonusLabel: evaluation.passed
          ? (inventory.hasMasterSealToday ? `Подделка раскрыта · Печать Мастера +${MASTER_SEAL_BONUS_PERCENT}%` : 'Подделка раскрыта')
          : evaluation.explanation,
        copperDelta: awarded.copperDelta,
        reputationDelta: awarded.reputationDelta,
        dialogue: evaluation.passed ? `${evaluation.dialogue} ${evaluation.explanation}` : evaluation.dialogue,
      }
      showVisitResult(result)
      await refreshDerived()

      return result
    }
    finally {
      isBusy.value = false
    }
  }

  function acceptUrgentOrder(): boolean {
    const order = currentUrgentOrder.value

    if (!order || isBusy.value)
      return false

    const targetVisitorIdx = visitorIndex.value
    writing.startUrgentOrder(order, (result) => {
      if (visitorIndex.value === targetVisitorIdx && currentUrgentOrder.value?.id === order.id) {
        resetVisitorEncounterState()
        visitorIndex.value += 1
        dayStats.value.reputationEarned += result.reputationReward

        if (result.passed) {
          dayStats.value.servedCount += 1
          dayStats.value.perfectCount += 1
          dayStats.value.copperEarned += result.copperReward
          pushLog({
            label: `${order.courierName} (Срочно)`,
            char: order.targetChar,
            copperDelta: result.copperReward,
            reputationDelta: result.reputationReward,
            kind: 'sale',
          })
        }
        else {
          dayStats.value.dismissedCount += 1
        }

        showVisitResult({
          kind: result.passed ? 'sale' : 'rejected',
          followUp: 'queue',
          verdict: result.passed ? 'perfect' : 'rejected',
          customerName: order.courierName,
          offering: { kind: 'tablet', text: order.targetChar, outcome: result.passed ? 'sold' : 'lost' },
          bonusLabel: result.passed ? 'Срочный заказ ×2!' : 'Клякса в спешке',
          copperDelta: result.copperReward,
          reputationDelta: result.reputationReward,
          dialogue: result.dialogue,
        })
        void refreshDerived()
      }
    })
    uiStore.setScreen('writing', { force: true })

    return true
  }

  function acceptCalligraphyExam(): boolean {
    const exam = currentExamVisitor.value

    if (!exam || isBusy.value)
      return false

    const targetVisitorIdx = visitorIndex.value
    writing.startCalligraphyExam(exam, (result) => {
      if (visitorIndex.value === targetVisitorIdx && currentExamVisitor.value?.id === exam.id) {
        resetVisitorEncounterState()
        visitorIndex.value += 1
        dayStats.value.reputationEarned += result.reputationReward

        if (result.passed) {
          dayStats.value.servedCount += 1
          dayStats.value.perfectCount += 1
          dayStats.value.copperEarned += result.copperReward
          pushLog({
            label: `${exam.examinerName} (Экзамен)`,
            char: '印',
            copperDelta: result.copperReward,
            reputationDelta: result.reputationReward,
            kind: 'sale',
          })
        }

        showVisitResult({
          kind: result.passed ? 'sale' : 'dismissed',
          followUp: 'queue',
          verdict: result.passed ? 'perfect' : undefined,
          customerName: exam.examinerName,
          bonusLabel: result.passed
            ? `Красная Печать Мастера (+${result.sealBonusPercent}% на весь день)`
            : undefined,
          copperDelta: result.copperReward,
          reputationDelta: result.reputationReward,
          dialogue: result.dialogue,
        })
        void refreshDerived()
      }
    })
    uiStore.setScreen('writing', { force: true })

    return true
  }

  function pushLog(entry: Omit<ShopDealLogEntry, 'id' | 'timestamp'>) {
    logSeq += 1
    dayStats.value.dealsLog = [
      { id: logSeq, timestamp: formatTime(new Date()), ...entry },
      ...dayStats.value.dealsLog,
    ].slice(0, 16)
  }

  async function deliverOffer(): Promise<ShopVisitResult | null> {
    if (isBusy.value || visitResult.value || !currentVisitor.value || (!counterTabletId.value && !counterAmuletId.value))
      return null

    isBusy.value = true

    try {
      const visitor = currentVisitor.value
      const isTutorialVisit = onboarding.isChapterZero
      const storyCustomerId = visitor.campaign || isTutorialVisit ? visitor.id : undefined

      // Выдача запечатанного Амулета
      if (counterAmuletId.value) {
        const offeredAmulet = inventory.craftedAmulets.find(a => a.id === counterAmuletId.value)

        if (!offeredAmulet)
          return null

        const appraisal = await rpc.appraiseAmuletOffer(visitor.id, {
          ...offeredAmulet,
          characterIds: [...offeredAmulet.characterIds],
        })

        if (!appraisal)
          return null

        if (!appraisal.accepted) {
          clearCounter()
          const rejected: ShopVisitResult = {
            kind: 'rejected',
            followUp: 'retry',
            customerName: visitor.name,
            offering: { kind: 'amulet', text: offeredAmulet.text, outcome: 'returned' },
            dialogue: appraisal.dialogue,
          }
          showVisitResult(rejected)

          return rejected
        }

        const adjustedAmulet = applySaleModifiers(appraisal.copperReward, appraisal.reputationReward, appraisal.bonusLabel)
        const sold = await inventory.sellAmulet(
          offeredAmulet.id,
          adjustedAmulet.copper,
          adjustedAmulet.reputation,
          storyCustomerId,
        )

        if (!sold)
          return null

        await inventory.recordGuestMemory({
          customerName: visitor.name,
          day: inventory.day,
          itemKind: 'amulet',
          itemText: offeredAmulet.text,
          itemTranslation: offeredAmulet.translation,
        })

        counterAmuletId.value = null
        resetVisitorEncounterState()
        visitorIndex.value += 1
        dayStats.value.servedCount += 1

        if (appraisal.verdict === 'perfect')
          dayStats.value.perfectCount += 1

        dayStats.value.copperEarned += adjustedAmulet.copper
        dayStats.value.reputationEarned += adjustedAmulet.reputation
        pushLog({
          label: `${visitor.name} (Амулет)`,
          char: offeredAmulet.text,
          copperDelta: adjustedAmulet.copper,
          reputationDelta: adjustedAmulet.reputation,
          kind: 'sale',
        })

        const feedback: ShopVisitResult = {
          kind: 'sale',
          followUp: 'queue',
          verdict: appraisal.verdict,
          customerName: visitor.name,
          offering: { kind: 'amulet', text: offeredAmulet.text, outcome: 'sold' },
          bonusLabel: adjustedAmulet.bonusLabel,
          copperDelta: adjustedAmulet.copper,
          reputationDelta: adjustedAmulet.reputation,
          dialogue: appraisal.dialogue,
        }
        showVisitResult(feedback)
        await refreshDerived()

        return feedback
      }

      const offeredId = counterTabletId.value!
      const offeredChar = catalogById.get(offeredId)
      const appraisal = await rpc.appraiseOffer(visitor.id, offeredId)

      if (!appraisal || !offeredChar)
        return null

      // «А как это вообще читается?» — сомневающийся клиент проверяет тон перед оплатой
      if (appraisal.accepted && currentCustomerEntry.value?.hasToneCheck && !isTutorialVisit) {
        const seed = inventory.day * 3001 + visitorIndex.value * 107 + dayStats.value.servedCount * 71 + offeredId.length * 13
        const challenge = await rpc.buildToneCheck(offeredId, visitor.id, seed)

        if (challenge) {
          activeHaggle.value = null
          pendingToneCheck.value = {
            challenge,
            offeredCharacterId: offeredId,
            offeredChar,
            baseCopper: appraisal.copperReward,
            baseReputation: appraisal.reputationReward,
            verdict: appraisal.verdict,
            bonusLabel: appraisal.bonusLabel,
            baseDialogue: appraisal.dialogue,
            storyCustomerId,
          }

          return null
        }
      }

      if (!appraisal.accepted) {
        const reputationDelta = await inventory.sellCharacter(
          offeredId,
          appraisal.copperReward,
          appraisal.reputationReward,
          RESERVATION_OWNER,
          undefined,
        )

        if (reputationDelta === null)
          return null

        counterTabletId.value = null
        resetVisitorEncounterState()
        visitorIndex.value += 1
        dayStats.value.reputationEarned += reputationDelta
        dayStats.value.dismissedCount += 1
        const rejected: ShopVisitResult = {
          kind: 'rejected',
          followUp: isTutorialVisit ? 'retry' : 'queue',
          customerName: visitor.name,
          offering: { kind: 'tablet', text: offeredChar.char, outcome: 'lost' },
          reputationDelta,
          dialogue: appraisal.dialogue,
        }
        showVisitResult(rejected)
        await refreshDerived()

        return rejected
      }

      const adjustedTablet = applySaleModifiers(appraisal.copperReward, appraisal.reputationReward, appraisal.bonusLabel)

      return await finalizeTabletSale({
        visitor,
        offeredId,
        offeredChar,
        copperReward: adjustedTablet.copper,
        reputationReward: adjustedTablet.reputation,
        verdict: appraisal.verdict,
        bonusLabel: adjustedTablet.bonusLabel,
        dialogue: appraisal.dialogue,
        storyCustomerId,
        isTutorialVisit,
      })
    }
    finally {
      isBusy.value = false
    }
  }

  async function dismissVisitor() {
    if (isBusy.value || visitResult.value || !currentVisitorEntry.value)
      return

    if (onboarding.isChapterZero)
      return

    const entry = currentVisitorEntry.value
    const offering: ShopVisitResult['offering'] = counterAmulet.value
      ? { kind: 'amulet', text: counterAmulet.value.text, outcome: 'returned' }
      : counterTablet.value
        ? { kind: 'tablet', text: counterTablet.value.char, outcome: 'returned' }
        : undefined
    clearCounter()

    if (entry.type === 'merchant') {
      resetVisitorEncounterState()
      visitorIndex.value += 1
      showVisitResult({
        kind: 'dismissed',
        followUp: 'queue',
        customerName: entry.merchant.name,
        dialogue: entry.merchant.farewellDialogue,
      })

      return
    }

    if (entry.type === 'inspection' || entry.type === 'urgent' || entry.type === 'exam') {
      resetVisitorEncounterState()
      visitorIndex.value += 1
      const name = entry.type === 'inspection'
        ? entry.inspection.visitorName
        : entry.type === 'urgent'
          ? entry.order.courierName
          : entry.exam.examinerName
      const farewell = entry.type === 'exam'
        ? 'Ничего, мастер — проверю твою кисть в другой день.'
        : entry.type === 'urgent'
          ? 'Гонец не стал ждать и умчался под дождём дальше.'
          : 'Что ж, понесу свою находку в другую лавку…'
      showVisitResult({
        kind: 'dismissed',
        followUp: 'queue',
        customerName: name,
        dialogue: farewell,
      })

      return
    }

    isBusy.value = true

    try {
      const dismissal = evaluateCustomerDismissal(entry.customer, dayStats.value.dismissedCount)
      const appliedDelta = await inventory.adjustReputation(dismissal.reputationDelta)

      visitorIndex.value += 1
      dayStats.value.dismissedCount += 1
      dayStats.value.reputationEarned += appliedDelta
      showVisitResult({
        kind: 'dismissed',
        followUp: 'queue',
        customerName: entry.customer.name,
        offering,
        reputationDelta: appliedDelta,
        dialogue: entry.customer.campaign ? 'Загляну завтра.' : undefined,
      })
      await refreshDerived()
    }
    finally {
      isBusy.value = false
    }
  }

  async function buyMerchantOffer(offerId: string, barterIds?: readonly string[]): Promise<boolean> {
    if (isBusy.value)
      return false

    const overview = activeMerchantOffers.value.find(item => item.offer.id === offerId)

    if (!overview || overview.isOwned)
      return false

    const isLesson = overview.offer.kind === 'character-lesson'

    if (barterIds ? !isLesson : !overview.canBuy)
      return false

    const copperSpent = barterIds ? 0 : overview.offer.priceCopper

    isBusy.value = true

    try {
      const ok = isLesson
        ? await inventory.buyCharacterLesson(offerId, barterIds, barterIds ? RESERVATION_OWNER : undefined)
        : await inventory.purchaseMerchantOffer(
            overview.offer.priceCopper,
            overview.offer.inkAmount ?? 0,
            overview.offer.items ?? [],
            overview.offer.scrollId,
            overview.offer.formulaId,
            overview.offer.inkCapacity,
          )

      if (!ok)
        return false

      if (barterDraft.value?.lessonId === offerId)
        closeBarter()

      boughtToday.value = {
        ...boughtToday.value,
        [offerId]: (boughtToday.value[offerId] ?? 0) + 1,
      }
      dayStats.value.copperSpent += copperSpent
      pushLog({
        label: barterIds ? `Обмен · ${overview.offer.title}` : overview.offer.title,
        copperDelta: -copperSpent,
        reputationDelta: 0,
        kind: 'merchant',
      })
      lastFeedback.value = {
        kind: 'merchant',
        copperDelta: -copperSpent,
        dialogue: isLesson
          ? `Знак ${overview.offer.title} открыт для письма. Напишите его в Каллиграфии, чтобы получить табличку.`
          : overview.offer.priceCopper === 0
            ? `Получено в дар: «${overview.offer.title}».`
            : `Куплено: «${overview.offer.title}».`,
      }
      await refreshDerived()

      return true
    }
    finally {
      isBusy.value = false
    }
  }

  async function completeOrder(orderId: string): Promise<boolean> {
    if (isBusy.value)
      return false

    const overview = orders.value.find(item => item.order.id === orderId)

    if (!overview || !overview.canFulfill)
      return false

    isBusy.value = true

    try {
      const requiredIds = overview.order.requirements.flatMap(req => Array.from<string>({ length: req.quantity }).fill(req.characterId))
      const ok = await inventory.fulfillOrder(
        overview.order.id,
        requiredIds,
        overview.order.reward.copper,
        overview.order.reward.reputation,
      )

      if (!ok)
        return false

      dayStats.value.ordersFulfilled += 1
      dayStats.value.copperEarned += overview.order.reward.copper
      dayStats.value.reputationEarned += overview.order.reward.reputation
      pushLog({
        label: `Заказ: ${overview.order.title}`,
        copperDelta: overview.order.reward.copper,
        reputationDelta: overview.order.reward.reputation,
        kind: 'order',
      })
      lastFeedback.value = {
        kind: 'order',
        copperDelta: overview.order.reward.copper,
        reputationDelta: overview.order.reward.reputation,
        dialogue: `Заказ «${overview.order.title}» запечатан и передан заказчику (${overview.order.patron})!`,
      }
      await refreshDerived()

      return true
    }
    finally {
      isBusy.value = false
    }
  }

  async function startNextDay() {
    if (isBusy.value || !isDayComplete.value || onboarding.isTutorialActive)
      return

    if (!onboarding.isChapterZero && inventory.day >= 2 && shiftCompletedAtMs.value !== null && Date.now() - shiftCompletedAtMs.value < EVENING_REST_DURATION_MS)
      return

    isBusy.value = true

    try {
      clearCounter(true)
      shiftCompletedAtMs.value = null
      lastFeedback.value = null
      const traffic = onboarding.isChapterZero
        ? inventory.shopTraffic
        : updateShopTraffic(
            inventory.shopTraffic,
            scheduledCustomers.value,
            dayStats.value.servedCount,
            dayStats.value.dismissedCount,
          )
      await inventory.advanceDay(traffic)
      await initDay(true)
      activeSection.value = 'counter'
    }
    finally {
      isBusy.value = false
    }
  }

  function resetSession() {
    try {
      sessionStorage.removeItem(SHOP_SHIFT_KEY)
    }
    catch {
      // The in-memory shift is reset even when browser storage is unavailable.
    }

    clearCounter(true)
    shiftCompletedAtMs.value = null
    activeSection.value = 'counter'
    lastFeedback.value = null
    visitResult.value = null
    initializedForDay.value = null
    void initDay(true)
  }

  function clearFeedback() {
    lastFeedback.value = null
  }

  return {
    activeSection,
    visitors,
    visitorIndex,
    currentVisitorEntry,
    currentCustomerEntry,
    currentVisitor,
    currentMerchant,
    currentInspection,
    currentUrgentOrder,
    currentExamVisitor,
    audioRepeatsUsed,
    requestAudioRepeat,
    activeHaggle,
    haggleResult,
    isCounterCheckActive,
    canStartHaggle,
    startHaggle,
    answerHaggle,
    pendingToneCheck,
    answerToneCheck,
    submitInspection,
    acceptUrgentOrder,
    acceptCalligraphyExam,
    isCharacterMerchant,
    activeMerchantOffers,
    barterOffer,
    barterSlots,
    barterPayment,
    canSubmitBarter,
    openBarter,
    closeBarter,
    findBarterSlot,
    placeBarterTablet,
    removeBarterTablet,
    submitBarter,
    isDayComplete,
    shiftCompletedAtMs,
    isBusyShift,
    remainingVisitorsCount,
    presentedIndex,
    isAwaitingNextGuest,
    isGuestPanelReady,
    arrivalDelayMs,
    presentNextVisitor,
    counterTabletId,
    counterTablet,
    counterAmuletId,
    counterAmulet,
    hasCounterOffering,
    nextDismissPenalty,
    isBusy,
    lastFeedback,
    visitResult,
    continueVisit,
    rank,
    orders,
    claimableOrdersCount,
    campaign,
    activeStoryVisitor,
    campaignChronicle,
    merchantOffers,
    dayStats,
    initDay,
    setSection,
    placeOnCounter,
    placeAmuletOnCounter,
    clearCounter,
    deliverOffer,
    dismissVisitor,
    buyMerchantOffer,
    completeOrder,
    startNextDay,
    resetSession,
    clearFeedback,
  }
})
