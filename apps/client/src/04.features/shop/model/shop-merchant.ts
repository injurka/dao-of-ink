import type { LessonBarterTerms, MerchantOfferOverview, MerchantVisitorData } from '@dao-of-ink/domain'
import type { Ref } from 'vue'
import { allCharacters } from '@dao-of-ink/data'
import { countCharacters, matchesLessonBarterTerms } from '@dao-of-ink/domain'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'

export const CHARACTER_MERCHANT_ID = 'character-merchant'
export const RESERVATION_OWNER = 'shop-counter'
const catalogById = new Map(allCharacters.map(c => [c.id, c]))

export function useShopMerchant(
  currentMerchant: Readonly<Ref<MerchantVisitorData | null>>,
  merchantOffers: Ref<MerchantOfferOverview[]>,
  tutorialOfferId: Readonly<Ref<string | null | undefined>>,
  isBusy: Ref<boolean>,
  clearCounter: () => void,
) {
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()
  const offersSvo = computed(() => tutorialOfferId.value === 'M-formula-svo')
  const barterDraft = ref<{ lessonId: string, tablets: (string | null)[] } | null>(null)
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
    if (!isCharacterMerchant.value)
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

  return {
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
  }
}
