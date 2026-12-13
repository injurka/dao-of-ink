import type { CharacterData, CustomerData } from '@dao-of-ink/data'
import type {
  CraftedAmulet,
  MerchantOfferOverview,
  MerchantVisitorData,
  OfferVerdict,
  ShopOrderOverview,
  ShopRankInfo,
  ShopVisitor,
} from '@dao-of-ink/domain'
import type { ShopWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters } from '@dao-of-ink/data'
import { evaluateCustomerDismissal, getCampaignChronicle, getShopCampaignProgress } from '@dao-of-ink/domain'
import ShopWorker from '@dao-of-ink/infrastructure/src/workers/shop-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'

export type ShopSection = 'counter' | 'orders'

export interface ShopDealFeedback {
  kind: 'sale' | 'rejected' | 'merchant' | 'order' | 'dismissed'
  verdict?: OfferVerdict
  customerName?: string
  char?: string
  bonusLabel?: string | null
  copperDelta?: number
  reputationDelta?: number
  dialogue: string
  timestamp: number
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

const RESERVATION_OWNER = 'shop-counter'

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

export const useShopStore = defineStore('shop', () => {
  const worker = new ShopWorker()
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()
  const catalogById = new Map(allCharacters.map(c => [c.id, c]))

  const rpc = createBirpc<ShopWorkerAPI>({}, {
    post: data => worker.postMessage(data),
    on: data => worker.addEventListener('message', e => data(e.data)),
  })

  onScopeDispose(() => {
    rpc.$close()
    worker.terminate()
    inventory.release(RESERVATION_OWNER)
  })

  const activeSection = ref<ShopSection>('counter')
  const visitors = ref<ShopVisitor[]>([])
  const visitorIndex = ref(0)
  const counterTabletId = ref<string | null>(null)
  const counterAmuletId = ref<string | null>(null)
  const isBusy = ref(false)
  const lastFeedback = ref<ShopDealFeedback | null>(null)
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

  let logSeq = 0
  let refreshRev = 0
  let dayRev = 0

  const currentVisitorEntry = computed<ShopVisitor | null>(() => visitors.value[visitorIndex.value] ?? null)

  const currentVisitor = computed<CustomerData | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'customer' ? entry.customer : null
  })

  const currentMerchant = computed<MerchantVisitorData | null>(() => {
    const entry = currentVisitorEntry.value

    return entry?.type === 'merchant' ? entry.merchant : null
  })

  const activeMerchantOffers = computed<MerchantOfferOverview[]>(() => {
    const merchant = currentMerchant.value

    if (!merchant)
      return []

    const idSet = new Set(merchant.offerIds)

    return merchantOffers.value.filter(item => idSet.has(item.offer.id))
  })

  const isDayComplete = computed(() => initializedForDay.value === inventory.day && visitorIndex.value >= visitors.value.length)

  const remainingVisitorsCount = computed(() => Math.max(0, visitors.value.length - visitorIndex.value))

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

  async function initDay(force = false) {
    await inventory.load()

    if (!force && initializedForDay.value === inventory.day) {
      await refreshDerived()

      return
    }

    const request = ++dayRev
    const day = inventory.day
    const queue = await rpc.generateVisitors(
      onboarding.isTutorialActive ? 1 : day,
      inventory.reputation,
      [...inventory.ownedScrollIds],
      [...inventory.completedScrollIds],
      [...inventory.ownedFormulaIds],
      [...inventory.completedOrderIds],
      [...inventory.unlockedCharacters],
    )

    if (request !== dayRev || day !== inventory.day)
      return

    visitors.value = inventory.hasProgressionAction('sell:R-shui')
      ? queue.filter(visitor => visitor.type !== 'customer' || visitor.customer.id !== 'NPC-farmer-day1')
      : queue
    visitorIndex.value = 0
    counterTabletId.value = null
    counterAmuletId.value = null
    inventory.release(RESERVATION_OWNER)
    boughtToday.value = {}
    dayStats.value = createEmptyDayStats()
    initializedForDay.value = day
    await refreshDerived()
  }

  watch(lastFeedback, (feedback, _, onCleanup) => {
    if (feedback?.kind !== 'dismissed')
      return

    const timer = setTimeout(() => {
      if (lastFeedback.value === feedback)
        lastFeedback.value = null
    }, 4000)

    onCleanup(() => clearTimeout(timer))
  })

  watch(() => [
    inventory.isLoaded,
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

  function placeOnCounter(characterId: string): boolean {
    if (isBusy.value || !currentVisitor.value || (onboarding.isTutorialActive && (onboarding.step !== 'sell' || characterId !== 'R-shui')))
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
    if (isBusy.value || !currentVisitor.value || onboarding.isTutorialActive)
      return false

    if (!inventory.craftedAmulets.some(a => a.id === amuletId))
      return false

    counterTabletId.value = null
    inventory.release(RESERVATION_OWNER)
    counterAmuletId.value = amuletId

    return true
  }

  function clearCounter() {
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

  async function deliverOffer(): Promise<ShopDealFeedback | null> {
    if (isBusy.value || !currentVisitor.value || (!counterTabletId.value && !counterAmuletId.value))
      return null

    isBusy.value = true

    try {
      const visitor = currentVisitor.value
      const storyCustomerId = visitor.campaign || visitor.id === 'NPC-farmer-day1' ? visitor.id : undefined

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
          const rejected: ShopDealFeedback = {
            kind: 'rejected',
            verdict: 'rejected',
            customerName: visitor.name,
            char: offeredAmulet.text,
            dialogue: appraisal.dialogue,
            timestamp: Date.now(),
          }
          lastFeedback.value = rejected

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

        const feedback: ShopDealFeedback = {
          kind: 'sale',
          verdict: appraisal.verdict,
          customerName: visitor.name,
          char: offeredAmulet.text,
          bonusLabel: appraisal.bonusLabel,
          copperDelta: appraisal.copperReward,
          reputationDelta: appraisal.reputationReward,
          dialogue: appraisal.dialogue,
          timestamp: Date.now(),
        }
        lastFeedback.value = feedback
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
        const rejected: ShopDealFeedback = {
          kind: 'rejected',
          verdict: 'rejected',
          customerName: visitor.name,
          char: offeredChar.char,
          reputationDelta,
          dialogue: `${visitor.name} ушёл. Табличка ${offeredChar.char} потеряна.`,
          timestamp: Date.now(),
        }
        lastFeedback.value = rejected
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

      const feedback: ShopDealFeedback = {
        kind: 'sale',
        verdict: appraisal.verdict,
        customerName: visitor.name,
        char: offeredChar.char,
        bonusLabel: appraisal.bonusLabel,
        copperDelta: appraisal.copperReward,
        reputationDelta,
        dialogue: appraisal.dialogue,
        timestamp: Date.now(),
      }
      lastFeedback.value = feedback
      await refreshDerived()

      return feedback
    }
    finally {
      isBusy.value = false
    }
  }

  async function dismissVisitor() {
    if (isBusy.value || !currentVisitorEntry.value)
      return

    if (onboarding.isTutorialActive && currentVisitor.value?.id === 'NPC-farmer-day1')
      return

    const entry = currentVisitorEntry.value
    clearCounter()
    visitorIndex.value += 1

    if (entry.type === 'merchant') {
      lastFeedback.value = {
        kind: 'dismissed',
        customerName: entry.merchant.name,
        dialogue: entry.merchant.farewellDialogue,
        timestamp: Date.now(),
      }

      return
    }

    isBusy.value = true

    try {
      const dismissal = evaluateCustomerDismissal(entry.customer, dayStats.value.dismissedCount)
      const appliedDelta = await inventory.adjustReputation(dismissal.reputationDelta)

      dayStats.value.dismissedCount += 1
      dayStats.value.reputationEarned += appliedDelta
      lastFeedback.value = {
        kind: 'dismissed',
        customerName: entry.customer.name,
        reputationDelta: appliedDelta < 0 ? appliedDelta : undefined,
        dialogue: appliedDelta < 0
          ? dismissal.dialogue
          : entry.customer.campaign
            ? 'Гость ушёл разочарованным, но пообещал заглянуть завтра.'
            : `${entry.customer.name} покинул лавку ни с чем.`,
        timestamp: Date.now(),
      }
      await refreshDerived()
    }
    finally {
      isBusy.value = false
    }
  }

  async function buyMerchantOffer(offerId: string): Promise<boolean> {
    if (isBusy.value)
      return false

    const overview = merchantOffers.value.find(item => item.offer.id === offerId)

    if (!overview || !overview.canBuy)
      return false

    isBusy.value = true

    try {
      const ok = await inventory.purchaseMerchantOffer(
        overview.offer.priceCopper,
        overview.offer.inkAmount ?? 0,
        overview.offer.items ?? [],
        overview.offer.scrollId,
        overview.offer.formulaId,
        overview.offer.inkCapacity,
      )

      if (!ok)
        return false

      boughtToday.value = {
        ...boughtToday.value,
        [offerId]: (boughtToday.value[offerId] ?? 0) + 1,
      }
      dayStats.value.copperSpent += overview.offer.priceCopper
      pushLog({
        label: overview.offer.title,
        copperDelta: -overview.offer.priceCopper,
        reputationDelta: 0,
        kind: 'merchant',
      })
      lastFeedback.value = {
        kind: 'merchant',
        copperDelta: -overview.offer.priceCopper,
        dialogue: overview.offer.priceCopper === 0
          ? `Принят дар монаха: «${overview.offer.title}».`
          : `Приобретено у монаха: «${overview.offer.title}».`,
        timestamp: Date.now(),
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
        timestamp: Date.now(),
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

    const isFirstDawn = onboarding.isFirstDawnPending

    isBusy.value = true

    try {
      clearCounter()
      lastFeedback.value = null
      await inventory.advanceDay()
      await initDay(true)
      activeSection.value = 'counter'

      if (isFirstDawn && onboarding.isFirstRecallPending)
        onboarding.syncScreenForState()
    }
    finally {
      isBusy.value = false
    }
  }

  function resetSession() {
    clearCounter()
    activeSection.value = 'counter'
    lastFeedback.value = null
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
    activeMerchantOffers,
    isDayComplete,
    remainingVisitorsCount,
    counterTabletId,
    counterTablet,
    counterAmuletId,
    counterAmulet,
    hasCounterOffering,
    nextDismissPenalty,
    isBusy,
    lastFeedback,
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
