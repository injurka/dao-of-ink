import type { CharacterData, CustomerData } from '@dao-of-ink/data'
import type {
  CraftedAmulet,
  LessonBarterTerms,
  MerchantOfferOverview,
  MerchantVisitorData,
  OfferVerdict,
  ShopOrderOverview,
  ShopRankInfo,
  ShopVisitor,
} from '@dao-of-ink/domain'
import type { ShopWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters, customers } from '@dao-of-ink/data'
import {
  countCharacters,
  evaluateCustomerDismissal,
  getCampaignChronicle,
  getChapterZeroCustomerId,
  getChapterZeroSpecialOfferId,
  getProgressionVisitorId,
  getShopCampaignProgress,
  isCharacterMerchantDay,
  matchesLessonBarterTerms,
  updateShopTraffic,
} from '@dao-of-ink/domain'
import ShopWorker from '@dao-of-ink/infrastructure/src/workers/shop-worker?worker'
import { createBirpc } from 'birpc'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'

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

interface ShopShift {
  day: number
  closed?: boolean
  visitors: ShopVisitor[]
  visitorIndex: number
  boughtToday: Record<string, number>
  dayStats: ShopDayStats
}

const SHOP_SHIFT_KEY = 'dao-of-ink:shop-shift:v1'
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
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()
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
  const visitors = ref<ShopVisitor[]>([])
  const visitorIndex = ref(0)
  const presentedIndex = ref<number | null>(null)
  const isAwaitingNextGuest = ref(false)
  const isGuestPanelReady = ref(false)
  const arrivalDelayMs = ref(0)
  const counterTabletId = ref<string | null>(null)
  const counterAmuletId = ref<string | null>(null)
  const barterDraft = ref<{ lessonId: string, tablets: (string | null)[] } | null>(null)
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

  let logSeq = 0
  let refreshRev = 0
  let dayRev = 0

  const tutorialOfferId = computed(() => getChapterZeroSpecialOfferId(onboarding.chapterZeroStep, inventory.canBuySvo))
  const offersLightScroll = computed(() => tutorialOfferId.value === 'M-scroll-ming')
  const offersSvo = computed(() => tutorialOfferId.value === 'M-formula-svo')

  function createCharacterMerchant(): ShopVisitor {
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
  const currentVisitorEntry = computed<ShopVisitor | null>(() => {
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

  const currentVisitor = computed<CustomerData | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'customer' ? entry.customer : null
  })

  const currentMerchant = computed<MerchantVisitorData | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'merchant' ? entry.merchant : null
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

  function showNextVisitor() {
    clearArrivalTimer()
    clearPanelTimer()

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
    const queue = savedShift?.visitors ?? await rpc.generateVisitors(
      day,
      inventory.reputation,
      [...inventory.ownedScrollIds],
      [...inventory.completedScrollIds],
      [...inventory.ownedFormulaIds],
      [...inventory.completedOrderIds],
      [...inventory.unlockedCharacters],
      { chapter: step?.chapter ?? 10, visitorId: getProgressionVisitorId(step) },
      inventory.shopTraffic.customerTarget,
    )

    if (request !== dayRev || day !== inventory.day || onboarding.isChapterZero)
      return

    visitors.value = queue
    isShiftClosed.value = savedShift?.closed === true
    visitorIndex.value = savedShift?.visitorIndex ?? 0
    visitResult.value = null
    clearCounter()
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

  watch([initializedForDay, isShiftClosed, visitors, visitorIndex, boughtToday, dayStats], () => {
    const day = initializedForDay.value

    if (day === null || day !== inventory.day || onboarding.isChapterZero)
      return

    const shift: ShopShift = {
      day,
      closed: isShiftClosed.value,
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
    if (isBusy.value || visitResult.value || !currentVisitor.value || (onboarding.isTutorialActive && !currentVisitor.value.acceptedItemIds.includes(characterId)))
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
    if (isBusy.value || visitResult.value || !currentVisitor.value || onboarding.isTutorialActive)
      return false

    if (!inventory.craftedAmulets.some(a => a.id === amuletId))
      return false

    counterTabletId.value = null
    inventory.release(RESERVATION_OWNER)
    counterAmuletId.value = amuletId

    return true
  }

  function clearCounter() {
    barterDraft.value = null
    counterTabletId.value = null
    counterAmuletId.value = null
    inventory.release(RESERVATION_OWNER)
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

        const sold = await inventory.sellAmulet(
          offeredAmulet.id,
          appraisal.copperReward,
          appraisal.reputationReward,
          storyCustomerId,
        )

        if (!sold)
          return null

        counterAmuletId.value = null
        visitorIndex.value += 1
        dayStats.value.servedCount += 1

        if (appraisal.verdict === 'perfect')
          dayStats.value.perfectCount += 1

        dayStats.value.copperEarned += appraisal.copperReward
        dayStats.value.reputationEarned += appraisal.reputationReward
        pushLog({
          label: `${visitor.name} (Амулет)`,
          char: offeredAmulet.text,
          copperDelta: appraisal.copperReward,
          reputationDelta: appraisal.reputationReward,
          kind: 'sale',
        })

        const feedback: ShopVisitResult = {
          kind: 'sale',
          followUp: 'queue',
          verdict: appraisal.verdict,
          customerName: visitor.name,
          offering: { kind: 'amulet', text: offeredAmulet.text, outcome: 'sold' },
          bonusLabel: appraisal.bonusLabel,
          copperDelta: appraisal.copperReward,
          reputationDelta: appraisal.reputationReward,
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

      const reputationDelta = await inventory.sellCharacter(
        offeredId,
        appraisal.copperReward,
        appraisal.reputationReward,
        RESERVATION_OWNER,
        appraisal.accepted ? storyCustomerId : undefined,
      )

      if (reputationDelta === null)
        return null

      counterTabletId.value = null
      visitorIndex.value += 1
      dayStats.value.reputationEarned += reputationDelta

      if (!appraisal.accepted) {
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

      dayStats.value.servedCount += 1

      if (appraisal.verdict === 'perfect')
        dayStats.value.perfectCount += 1

      dayStats.value.copperEarned += appraisal.copperReward
      pushLog({
        label: visitor.name,
        char: offeredChar.char,
        copperDelta: appraisal.copperReward,
        reputationDelta,
        kind: 'sale',
      })

      const feedback: ShopVisitResult = {
        kind: 'sale',
        followUp: isTutorialVisit ? 'tutorial' : 'queue',
        verdict: appraisal.verdict,
        customerName: visitor.name,
        offering: { kind: 'tablet', text: offeredChar.char, outcome: 'sold' },
        bonusLabel: appraisal.bonusLabel,
        copperDelta: appraisal.copperReward,
        reputationDelta,
        dialogue: appraisal.dialogue,
      }
      showVisitResult(feedback)
      await refreshDerived()

      return feedback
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
      visitorIndex.value += 1
      showVisitResult({
        kind: 'dismissed',
        followUp: 'queue',
        customerName: entry.merchant.name,
        dialogue: entry.merchant.farewellDialogue,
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

    isBusy.value = true

    try {
      clearCounter()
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

    clearCounter()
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
    currentVisitor,
    currentMerchant,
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
