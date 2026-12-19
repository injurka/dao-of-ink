import type { CharacterData, CustomerData } from '@dao-of-ink/data'
import type { CraftedAmulet, EnrichedCustomerVisitor, HaggleChallenge, HaggleResolution, OfferEvaluation, OfferVerdict, ToneCheckChallenge } from '@dao-of-ink/domain'
import type { ShopWorkerAPI } from '@dao-of-ink/infrastructure'
import type { BirpcReturn } from 'birpc'
import type { Ref } from 'vue'
import type { useShopShift } from './shop-shift'
import { allCharacters } from '@dao-of-ink/data'
import { calculateSaleReward, evaluateHaggleAnswer } from '@dao-of-ink/domain'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { RESERVATION_OWNER } from './shop-merchant'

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

interface CounterContext {
  currentCustomerEntry: Readonly<Ref<EnrichedCustomerVisitor | null>>
  currentVisitor: Readonly<Ref<CustomerData | null>>
  isBusy: Ref<boolean>
  locked: Readonly<Ref<boolean>>
  ensureRpc: () => BirpcReturn<ShopWorkerAPI>
}

export function useShopCounter(shift: ReturnType<typeof useShopShift>, context: CounterContext) {
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()
  const catalogById = new Map(allCharacters.map(item => [item.id, item]))
  const { visitorIndex, dayStats } = shift
  const {
    currentCustomerEntry,
    currentVisitor,
    isBusy,
    locked,
    ensureRpc,
  } = context
  const counterTabletId = ref<string | null>(null)
  const counterAmuletId = ref<string | null>(null)
  const audioRepeatsUsed = ref(0)
  const activeHaggle = shallowRef<HaggleChallenge | null>(null)
  const haggleResult = shallowRef<HaggleResolution | null>(null)
  const pendingToneCheck = shallowRef<PendingToneCheckState | null>(null)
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

  function placeOnCounter(characterId: string): boolean {
    if (locked.value || pendingToneCheck.value || activeHaggle.value || !currentVisitor.value || (onboarding.isTutorialActive && !currentVisitor.value.acceptedItemIds.includes(characterId)))
      return false

    if (counterTabletId.value === characterId)
      return true

    if (!inventory.reserve(RESERVATION_OWNER, { [characterId]: 1 }))
      return false

    counterAmuletId.value = null
    counterTabletId.value = characterId

    return true
  }

  function placeAmuletOnCounter(amuletId: string): boolean {
    if (locked.value || pendingToneCheck.value || activeHaggle.value || !currentVisitor.value || onboarding.isTutorialActive)
      return false

    if (!inventory.craftedAmulets.some(a => a.id === amuletId))
      return false

    counterTabletId.value = null
    inventory.release(RESERVATION_OWNER)
    counterAmuletId.value = amuletId

    return true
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
      const challenge = await ensureRpc().buildHaggle(counterTabletId.value, [...inventory.unlockedCharacters], seed)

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

  function applySaleModifiers(copper: number, reputation: number, bonus: string | null) {
    return calculateSaleReward(
      copper,
      reputation,
      bonus,
      currentCustomerEntry.value,
      haggleResult.value,
      inventory.hasMasterSealToday,
    )
  }

  const previewOffer = shallowRef<OfferEvaluation | null>(null)
  watch([currentCustomerEntry, counterTabletId, counterAmulet], async ([entry, tablet, amulet], _, onCleanup) => {
    previewOffer.value = null

    if (!entry || entry.audioChallenge || entry.hasToneCheck || (!tablet && !amulet))
      return

    let stale = false
    onCleanup(() => {
      stale = true
    })
    const result = amulet
      ? await ensureRpc().appraiseAmuletOffer(entry.customer.id, { ...amulet, characterIds: [...amulet.characterIds] })
      : await ensureRpc().appraiseOffer(entry.customer.id, tablet!)

    if (!stale)
      previewOffer.value = result
  })
  const quotedReward = computed(() => {
    const offer = previewOffer.value

    if (!offer || !offer.accepted || activeHaggle.value || pendingToneCheck.value)
      return null

    return applySaleModifiers(offer.copperReward, offer.reputationReward, offer.bonusLabel)
  })

  return {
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
  }
}
