import type { CharacterData, CustomerData } from '@dao-of-ink/data'
import type {
  CalligraphyExamVisitor,
  CounterfeitInspectionVisitor,
  EnrichedCustomerVisitor,
  InspectionSubmission,
  LiveShopVisitor,
  MerchantVisitorData,
  OfferVerdict,
  UrgentCourierOrder,
} from '@dao-of-ink/domain'
import type { ShopWorkerAPI } from '@dao-of-ink/infrastructure'
import { customers } from '@dao-of-ink/data'
import {
  applyMasterSealBonus,
  evaluateCustomerDismissal,
  evaluateToneCheckAnswer,
  getCampaignChronicle,
  getChapterZeroCustomerId,
  getChapterZeroSpecialOfferId,
  getProgressionVisitorId,
  getShopCampaignProgress,
  getShopRank,
  isCharacterMerchantDay,
  listMerchantOffers,
  MASTER_SEAL_BONUS_PERCENT,
  updateShopTraffic,
} from '@dao-of-ink/domain'
import ShopWorker from '@dao-of-ink/infrastructure/src/workers/shop-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopCounter } from './shop-counter'
import { useShopEncounters } from './shop-encounters'
import { CHARACTER_MERCHANT_ID, RESERVATION_OWNER, useShopMerchant } from './shop-merchant'
import { useShopShift } from './shop-shift'

interface ShopDealFeedback {
  kind: 'merchant'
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

export const EVENING_REST_DURATION_MS = 60_000
const GUEST_PANEL_LEAD_MS = 320
const FIRST_GUEST_PAUSE_MS = 900
const FEEDBACK_AUTO_DISMISS_MS = 3800

export const useShopStore = defineStore('shop', () => {
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()

  let client: ReturnType<typeof connectShop> | undefined
  function connectShop() {
    const worker = new ShopWorker()
    const rpc = createBirpc<ShopWorkerAPI>({}, {
      post: data => worker.postMessage(data),
      on: data => worker.addEventListener('message', e => data(e.data)),
    })

    return { worker, rpc }
  }

  function ensureRpc() {
    client ??= connectShop()

    return client.rpc
  }

  let arrivalTimer: ReturnType<typeof setTimeout> | undefined
  let panelTimer: ReturnType<typeof setTimeout> | undefined
  let feedbackTimer: ReturnType<typeof setTimeout> | undefined

  onScopeDispose(() => {
    clearTimeout(arrivalTimer)
    clearTimeout(panelTimer)
    clearTimeout(feedbackTimer)
    client?.rpc.$close()
    client?.worker.terminate()
    inventory.release(RESERVATION_OWNER)
  })

  const shift = useShopShift()
  const {
    visitors,
    visitorIndex,
    boughtToday,
    dayStats,
    initializedForDay,
    isShiftClosed,
    shiftCompletedAtMs,
    pushLog,
    commitShift,
    restoreShift,
  } = shift
  const presentedIndex = ref<number | null>(null)
  const isAwaitingNextGuest = ref(false)
  const isGuestPanelReady = ref(false)
  const arrivalDelayMs = ref(0)
  const isBusy = ref(false)
  const lastFeedback = ref<ShopDealFeedback | null>(null)
  const visitResult = shallowRef<ShopVisitResult | null>(null)
  const rank = computed(() => getShopRank(inventory.reputation))
  const merchantOffers = computed(() => listMerchantOffers(
    inventory.coins,
    inventory.reputation,
    boughtToday.value,
    undefined,
    inventory.ownedScrollIds,
    inventory.completedScrollIds,
    inventory.ownedFormulaIds,
    inventory.inkCapacity,
    inventory.ink,
  ))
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

  const currentVisitorKey = computed<string | null>(() => {
    const entry = currentVisitorEntry.value

    if (!entry)
      return null

    switch (entry.type) {
      case 'customer':
        return `customer:${visitorIndex.value}:${entry.customer.id}`
      case 'merchant':
        return `merchant:${visitorIndex.value}:${entry.merchant.id}`
      case 'inspection':
        return `inspection:${visitorIndex.value}:${entry.inspection.id}`
      case 'urgent':
        return `urgent:${visitorIndex.value}:${entry.order.id}`
      case 'exam':
        return `exam:${visitorIndex.value}:${entry.exam.id}`
    }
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

  const {
    counterTabletId,
    counterAmuletId,
    counterTablet,
    counterAmulet,
    hasCounterOffering,
    pendingToneCheck,
    activeHaggle,
    haggleResult,
    canStartHaggle,
    audioRepeatsUsed,
    quotedReward,
    placeOnCounter,
    placeAmuletOnCounter,
    requestAudioRepeat,
    startHaggle,
    answerHaggle,
    applySaleModifiers,
  } = useShopCounter(shift, {
    currentCustomerEntry,
    currentVisitor,
    isBusy,
    ensureRpc,
    locked: computed(() => isBusy.value || Boolean(visitResult.value)),
  })

  const isCounterCheckActive = computed(() => Boolean(pendingToneCheck.value || activeHaggle.value || currentInspection.value))

  const {
    barterDraft,
    isCharacterMerchant,
    activeMerchantOffers,
    barterOffer,
    barterSlots,
    barterPayment,
    canSubmitBarter,
    openBarter,
    closeBarter,
    findBarterSlot,
    setBarterTablets,
    placeBarterTablet,
    removeBarterTablet,
  } = useShopMerchant(
    currentMerchant,
    merchantOffers,
    tutorialOfferId,
    isBusy,
    clearCounter,
  )

  const isDayComplete = computed(() => !visitResult.value && (onboarding.isChapterZero
    ? onboarding.isFirstDawnPending
    : initializedForDay.value === inventory.day
      && (isShiftClosed.value || (!isAwaitingNextGuest.value && visitorIndex.value >= visitors.value.length))))

  const scheduledCustomers = computed(() => visitors.value.filter(visitor => visitor.type === 'customer').length)
  const isBusyShift = computed(() => scheduledCustomers.value >= 5)

  const remainingVisitorsCount = computed(() => onboarding.isChapterZero
    ? Number(Boolean(currentVisitorEntry.value))
    : isShiftClosed.value ? 0 : Math.max(0, visitors.value.length - visitorIndex.value))

  const nextDismissPenalty = computed(() => {
    const customer = currentVisitor.value

    if (!customer || inventory.reputation <= 0)
      return 0

    return Math.min(inventory.reputation, Math.abs(evaluateCustomerDismissal(customer, dayStats.value.dismissedCount).reputationDelta))
  })

  const campaign = computed(() => getShopCampaignProgress(inventory.completedOrderIds))
  const activeStoryVisitor = computed(() => (currentVisitor.value?.campaign ? currentVisitor.value : null))
  const campaignChronicle = computed(() => getCampaignChronicle(inventory.completedOrderIds, activeStoryVisitor.value))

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
    if (visitors.value.length !== before)
      void commitShift()

    if (visitors.value.length !== before && !visitResult.value && !isAwaitingNextGuest.value && presentedIndex.value === null)
      awaitNextGuest(FIRST_GUEST_PAUSE_MS)
  })

  watch(currentVisitorKey, () => {
    clearFeedback()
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
    clearFeedback()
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

  async function showVisitResult(result: ShopVisitResult) {
    await commitShift()
    clearFeedback()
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

      return
    }

    const request = ++dayRev
    const day = inventory.day
    const step = inventory.progressionStep
    const savedShift = !force && inventory.shopShift?.day === day ? inventory.shopShift : null
    const queue = savedShift
      ? await ensureRpc().restoreLiveVisitors(structuredClone(toRaw(savedShift.visitors)))
      : await ensureRpc().generateLiveVisitors({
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

    restoreShift(queue, savedShift)
    visitResult.value = null
    clearCounter(true)
    queueCharacterMerchant()
    clearArrivalTimer()

    if (!savedShift || visitors.value.length !== savedShift.visitors.length)
      await commitShift()

    if (savedShift || visitorIndex.value >= visitors.value.length)
      showNextVisitor()
    else
      awaitNextGuest(FIRST_GUEST_PAUSE_MS)
  }

  watch(() => [inventory.isLoaded, onboarding.isChapterZero, inventory.day], () => {
    if (inventory.isLoaded && !isBusy.value && initializedForDay.value !== inventory.day)
      void initDay()
  }, { immediate: true })

  watch(() => [inventory.quantities, inventory.craftedAmulets], () => {
    if (counterTabletId.value && inventory.availableQuantity(counterTabletId.value, RESERVATION_OWNER) < 1) {
      counterTabletId.value = null
      inventory.release(RESERVATION_OWNER)
    }

    if (!isBusy.value && barterPayment.value.some(id => inventory.availableQuantity(id, RESERVATION_OWNER) < 1))
      setBarterTablets(barterSlots.value.map(id => id && inventory.availableQuantity(id, RESERVATION_OWNER) > 0 ? id : null))

    if (counterAmuletId.value && !inventory.craftedAmulets.some(a => a.id === counterAmuletId.value))
      counterAmuletId.value = null
  }, { deep: true })

  async function submitBarter() {
    const offer = barterOffer.value

    return offer && canSubmitBarter.value
      ? buyMerchantOffer(offer.lessonId, barterPayment.value)
      : false
  }

  function clearCounter(force = false) {
    if (!force && (isBusy.value || pendingToneCheck.value || activeHaggle.value))
      return

    barterDraft.value = null
    counterTabletId.value = null
    counterAmuletId.value = null
    activeHaggle.value = null
    pendingToneCheck.value = null
    inventory.release(RESERVATION_OWNER)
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
    const reputationDelta = inventory.sellCharacter(
      params.offeredId,
      params.copperReward,
      params.reputationReward,
      RESERVATION_OWNER,
      params.storyCustomerId,
    )

    if (reputationDelta === null)
      return null

    inventory.recordGuestMemory({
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
    await showVisitResult(feedback)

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
        const appliedDelta = inventory.adjustReputation(resolution.reputationReward)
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
        await showVisitResult(abortedResult)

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
      const evaluation = await ensureRpc().evaluateInspection(plainInspection, plainSubmission)
      const finalCopper = evaluation.passed
        ? applyMasterSealBonus(evaluation.copperReward, inventory.hasMasterSealToday)
        : 0
      const awarded = inventory.awardEncounterOutcome({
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
      await showVisitResult(result)

      return result
    }
    finally {
      isBusy.value = false
    }
  }

  const { acceptUrgentOrder, acceptCalligraphyExam } = useShopEncounters(shift, {
    currentUrgentOrder,
    currentExamVisitor,
    isBusy,
    resetVisitorEncounterState,
    showVisitResult,
  })

  async function deliverOffer(): Promise<ShopVisitResult | null> {
    if (isBusy.value || visitResult.value || activeHaggle.value || pendingToneCheck.value || !currentVisitor.value || (!counterTabletId.value && !counterAmuletId.value))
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

        const appraisal = await ensureRpc().appraiseAmuletOffer(visitor.id, {
          ...offeredAmulet,
          characterIds: [...offeredAmulet.characterIds],
        })

        if (!appraisal)
          return null

        if (!appraisal.accepted) {
          clearCounter(true)
          const rejected: ShopVisitResult = {
            kind: 'rejected',
            followUp: 'retry',
            customerName: visitor.name,
            offering: { kind: 'amulet', text: offeredAmulet.text, outcome: 'returned' },
            dialogue: appraisal.dialogue,
          }
          await showVisitResult(rejected)

          return rejected
        }

        const adjustedAmulet = applySaleModifiers(appraisal.copperReward, appraisal.reputationReward, appraisal.bonusLabel)
        const sold = inventory.sellAmulet(
          offeredAmulet.id,
          adjustedAmulet.copper,
          adjustedAmulet.reputation,
          storyCustomerId,
        )

        if (!sold)
          return null

        inventory.recordGuestMemory({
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
        await showVisitResult(feedback)

        return feedback
      }

      const offeredId = counterTabletId.value!
      const offeredChar = counterTablet.value
      const appraisal = await ensureRpc().appraiseOffer(visitor.id, offeredId)

      if (!appraisal || !offeredChar)
        return null

      // «А как это вообще читается?» — сомневающийся клиент проверяет тон перед оплатой
      if (appraisal.accepted && currentCustomerEntry.value?.hasToneCheck && !isTutorialVisit) {
        const seed = inventory.day * 3001 + visitorIndex.value * 107 + dayStats.value.servedCount * 71 + offeredId.length * 13
        const challenge = await ensureRpc().buildToneCheck(offeredId, visitor.id, seed)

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
        const reputationDelta = inventory.sellCharacter(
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
        await showVisitResult(rejected)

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
    if (isBusy.value || visitResult.value || pendingToneCheck.value || activeHaggle.value || !currentVisitorEntry.value)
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

    isBusy.value = true

    try {
      if (entry.type === 'merchant') {
        resetVisitorEncounterState()
        visitorIndex.value += 1
        await showVisitResult({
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
        await showVisitResult({
          kind: 'dismissed',
          followUp: 'queue',
          customerName: name,
          dialogue: farewell,
        })

        return
      }

      const dismissal = evaluateCustomerDismissal(entry.customer, dayStats.value.dismissedCount)
      const appliedDelta = inventory.adjustReputation(dismissal.reputationDelta)

      visitorIndex.value += 1
      dayStats.value.dismissedCount += 1
      dayStats.value.reputationEarned += appliedDelta
      await showVisitResult({
        kind: 'dismissed',
        followUp: 'queue',
        customerName: entry.customer.name,
        offering,
        reputationDelta: appliedDelta,
        dialogue: entry.customer.campaign ? 'Загляну завтра.' : undefined,
      })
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
        ? inventory.buyCharacterLesson(offerId, barterIds, barterIds ? RESERVATION_OWNER : undefined)
        : inventory.purchaseMerchantOffer(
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
      await commitShift()
      showFeedback({
        kind: 'merchant',
        copperDelta: -copperSpent,
        dialogue: isLesson
          ? `Знак ${overview.offer.title} открыт для письма. Напишите его в Каллиграфии, чтобы получить табличку.`
          : overview.offer.priceCopper === 0
            ? `Получено в дар: «${overview.offer.title}».`
            : `Куплено: «${overview.offer.title}».`,
      })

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
      clearFeedback()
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
    }
    finally {
      isBusy.value = false
    }
  }

  function resetSession() {
    inventory.shopShift = null
    clearCounter(true)
    shiftCompletedAtMs.value = null
    clearFeedback()
    visitResult.value = null
    initializedForDay.value = null
    void initDay(true)
  }

  function showFeedback(feedback: ShopDealFeedback) {
    clearFeedback()
    lastFeedback.value = feedback
    feedbackTimer = setTimeout(clearFeedback, FEEDBACK_AUTO_DISMISS_MS)
  }

  function clearFeedback() {
    clearTimeout(feedbackTimer)
    feedbackTimer = undefined
    lastFeedback.value = null
  }

  return {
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
    quotedReward,
    nextDismissPenalty,
    isBusy,
    lastFeedback,
    visitResult,
    continueVisit,
    rank,
    campaign,
    activeStoryVisitor,
    campaignChronicle,
    merchantOffers,
    dayStats,
    initDay,
    placeOnCounter,
    placeAmuletOnCounter,
    clearCounter,
    deliverOffer,
    dismissVisitor,
    buyMerchantOffer,
    startNextDay,
    resetSession,
    clearFeedback,
  }
})
