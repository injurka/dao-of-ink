<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { CraftedAmulet } from '@dao-of-ink/domain'
import { useMediaQuery } from '@vueuse/core'
import KitSceneAir from '~/01.kit/kit-scene-background/ui/kit-scene-air.vue'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { useCardDrag } from '~/02.shared/composables/use-card-drag'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { usePavilion } from '~/04.features/shop/model/use-pavilion'
import DictionaryText from '~/05.widgets/dictionary-link/ui/dictionary-text.vue'
import shopBg from '../assets/shop-bg.webp'
import shopCounterBg from '../assets/shop-counter-bg.webp'
import { BAZAAR_GUEST_SPRITE, COURIER_SPRITE, getCustomerSprite, INSPECTOR_SPRITE, MERCHANT_SPRITE, preloadShopSprite } from '../lib/npc-portraits'
import ShopCounter from './shop-counter.vue'
import ShopShelf from './shop-shelf.vue'

interface ShopDragItem {
  kind: 'tablet' | 'amulet'
  id: string
  char: string
  pinyin: string
}

const uiStore = useUiStore()
const onboarding = useOnboardingStore()
const inventory = useInventoryStore()
const shop = useShopStore()
const { weather, light } = usePavilion()
const vfx = useVfx()
const isWideShelf = useMediaQuery('(min-width: 48rem)')

const isShelfDrawerOpen = ref(false)

const drag = useCardDrag<ShopDragItem>({
  vfxTone: 'paper',
  allowTouch: true,
  resolveTarget: (x, y, item) => {
    const element = document.elementFromPoint(x, y)

    if (!shop.barterOffer)
      return element?.closest('[data-shop-scales]')

    if (item.kind !== 'tablet')
      return null

    const board = element?.closest('[data-shop-barter]')
    const slot = getBarterSlot(element)

    return board && shop.findBarterSlot(item.id, slot) >= 0 ? element : null
  },
  onDrop: (item, target) => {
    const placed = item.kind === 'amulet'
      ? shop.placeAmuletOnCounter(item.id)
      : shop.barterOffer
        ? shop.placeBarterTablet(item.id, getBarterSlot(target))
        : shop.placeOnCounter(item.id)

    if (placed)
      isShelfDrawerOpen.value = false

    return placed
  },
})

const shelfSection = ref<'signs' | 'amulets'>('signs')
const announcedStoryKey = ref<string | null>(null)

const hasShelfItems = computed(() => inventory.entries.length > 0
  || (onboarding.isAmuletUnlocked && inventory.craftedAmulets.length > 0))
const isShelfHidden = computed(() => shop.isCounterCheckActive)
const hideShelfHints = computed(() => Boolean(shop.currentCustomerEntry?.audioChallenge))
const showShelf = computed(() => hasShelfItems.value && !isShelfHidden.value)
const headerSubtitle = computed(() => {
  if (shop.visitResult)
    return ''

  if (shop.isDayComplete)
    return 'Смена окончена — посчитайте выручку'

  if (shop.isCharacterMerchant)
    return 'Странствующий каллиграф предлагает новые знаки'

  if (shop.currentMerchant)
    return 'Странствующий монах заглянул к прилавку с редкой тушью и табличками'

  if (shop.currentInspection)
    return 'Осмотрите чужую находку с базара и разоблачите подделку'

  if (shop.currentUrgentOrder)
    return 'Срочный заказ под дождём: напишите знак по памяти на время за двойную плату'

  if (shop.currentExamVisitor)
    return 'Инспектор гильдии проверяет строгий порядок и направление черт'

  if (shop.currentVisitor?.campaign) {
    const { chapter, chapterTitle } = shop.currentVisitor.campaign

    return `Особая встреча · Глава ${chapter}: «${chapterTitle}»`
  }

  if (shop.currentVisitor?.kind === 'special')
    return 'Особые гости приносят особые возможности'

  if (!onboarding.isChapterZero && shop.isBusyShift)
    return 'Сегодня у лавки людно'

  const step = inventory.progressionStep

  if (step && step.chapter >= 5)
    return `Глава ${step.chapter} · ${step.title}`

  return 'Помогайте жителям деревни — получайте награды'
})
const activeCharacterSprite = computed(() => {
  if (shop.isDayComplete)
    return null

  if (shop.currentMerchant) {
    return {
      key: `${shop.currentMerchant.id}-${shop.visitorIndex}`,
      src: MERCHANT_SPRITE,
      alt: shop.currentMerchant.name,
      isLarge: true,
    }
  }

  if (shop.currentInspection) {
    return {
      key: `${shop.currentInspection.id}-${shop.visitorIndex}`,
      src: BAZAAR_GUEST_SPRITE,
      alt: shop.currentInspection.visitorName,
      isLarge: false,
    }
  }

  if (shop.currentUrgentOrder) {
    return {
      key: `${shop.currentUrgentOrder.id}-${shop.visitorIndex}`,
      src: COURIER_SPRITE,
      alt: shop.currentUrgentOrder.courierName,
      isLarge: true,
    }
  }

  if (shop.currentExamVisitor) {
    return {
      key: `${shop.currentExamVisitor.id}-${shop.visitorIndex}`,
      src: INSPECTOR_SPRITE,
      alt: shop.currentExamVisitor.examinerName,
      isLarge: true,
    }
  }

  if (shop.currentVisitor) {
    return {
      key: `${shop.currentVisitor.id}-${shop.visitorIndex}`,
      src: getCustomerSprite(shop.currentVisitor),
      alt: shop.currentVisitor.name,
      isLarge: shop.currentVisitor.kind === 'special' || Boolean(shop.currentVisitor.campaign),
    }
  }

  return null
})

watch(() => shop.currentVisitorEntry, (guest) => {
  shelfSection.value = guest?.type === 'customer' && guest.customer.requestKind === 'amulet' && !guest.audioChallenge ? 'amulets' : 'signs'
}, { immediate: true })
watch(() => shop.visitors[shop.visitorIndex + (shop.currentVisitorEntry ? 1 : 0)], preloadShopSprite, { immediate: true })
watch(showShelf, (visible) => {
  if (!visible)
    isShelfDrawerOpen.value = false
})
watch(() => [shop.activeStoryVisitor?.id ?? null, shop.visitorIndex, uiStore.currentScreen] as const, async ([storyId, index, screen]) => {
  if (!storyId || screen !== 'shop')
    return

  const key = `${storyId}-${index}`

  if (announcedStoryKey.value === key)
    return

  announcedStoryKey.value = key
  await nextTick()

  const origin = getElementCenter('.parchment-scroll')

  if (origin) {
    vfx.qiRipple({
      x: origin.x,
      y: origin.y,
      tone: 'gold',
      scale: 0.95,
    })
  }
}, { immediate: true })
watch(() => uiStore.currentScreen, (screen) => {
  if (screen !== 'shop') {
    drag.cancel()
    shop.clearFeedback()
  }
})
watch(() => shop.barterOffer?.lessonId, (id) => {
  if (id)
    shelfSection.value = 'signs'
})
watch(() => onboarding.chapterZeroStep, (step) => {
  if (step === 'water-sale')
    isShelfDrawerOpen.value = false
})
watch(() => [shop.counterTabletId, shop.counterAmuletId], ([tabletId, amuletId]) => {
  if ((!tabletId && !amuletId) || uiStore.currentScreen !== 'shop')
    return

  const origin = getElementCenter('[data-shop-scales]') ?? getElementCenter('.parchment-scroll')

  if (origin) {
    vfx.qiRipple({
      x: origin.x,
      y: origin.y,
      tone: 'gold',
      scale: 0.72,
    })
  }
})
watch(() => shop.visitResult, (result) => {
  if (!result || uiStore.currentScreen !== 'shop')
    return

  const origin = getElementCenter('[data-shop-scales]') ?? getElementCenter('.parchment-scroll')

  if (!origin)
    return

  if (result.kind === 'sale') {
    vfx.shopSale({
      x: origin.x,
      y: origin.y,
      copper: result.copperDelta ?? 0,
      reputation: result.reputationDelta ?? 0,
      verdict: result.verdict === 'perfect' ? 'perfect' : result.verdict === 'creative' ? 'creative' : 'accepted',
      target: getElementCenter('[data-shop-coins]'),
    })
  }
  else if (result.kind === 'rejected') {
    vfx.inkMist({
      x: origin.x,
      y: origin.y,
      radius: 56,
      tone: 'crimson',
    })
  }
})

function getBarterSlot(element: Element | null): number | undefined {
  const slot = element?.closest<HTMLElement>('[data-shop-barter-slot]')?.dataset.shopBarterSlot

  return slot === undefined ? undefined : Number(slot)
}
function handlePointerDownTablet(event: PointerEvent, item: CharacterData) {
  drag.onPointerDown(event, { kind: 'tablet', id: item.id, char: item.char, pinyin: item.pinyin })
}
function handlePointerDownAmulet(event: PointerEvent, item: CraftedAmulet) {
  drag.onPointerDown(event, { kind: 'amulet', id: item.id, char: item.text, pinyin: item.pinyin })
}
function handleKeydown(event: KeyboardEvent) {
  if (document.querySelector('dialog[open], [role="dialog"]') || (event.target instanceof HTMLElement && event.target.isContentEditable))
    return

  if (uiStore.currentScreen !== 'shop')
    return

  const target = event.target

  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)
    return

  if (shop.isAwaitingNextGuest && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault()
    shop.presentNextVisitor()

    return
  }

  if (event.key === 'Escape') {
    if (isShelfDrawerOpen.value) {
      event.preventDefault()
      isShelfDrawerOpen.value = false

      return
    }

    if (shop.barterOffer && !shop.isBusy) {
      event.preventDefault()
      shop.closeBarter()

      return
    }

    if (shop.hasCounterOffering && !shop.isCounterCheckActive) {
      event.preventDefault()
      shop.clearCounter()
      playUiSound('remove')
    }

    return
  }

  if (event.key === 'Enter' && !event.repeat && shop.hasCounterOffering && !shop.pendingToneCheck && !shop.activeHaggle && !(target instanceof HTMLButtonElement)) {
    event.preventDefault()
    void shop.deliverOffer().then(feedback => feedback && playUiSound(feedback.kind === 'sale' ? 'place' : 'remove'))
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div :data-light="light" :data-weather="weather" class="shop-scene relative flex h-full w-full flex-col overflow-hidden bg-[#1a1008] select-none">
    <!-- LAYER 0: Full-Viewport Illustrated Pavilion Background -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0 z-0">
      <img
        :src="shopBg"
        alt=""
        class="shop-bg-img absolute inset-0 h-full w-full object-cover object-bottom"
      >
      <div class="sky" />
      <KitSceneAir scene="shop" :weather="weather" />
    </div>

    <!-- LAYER 2: Living Illustrated NPC Character (Buyer or Wandering Monk) standing BEHIND the wooden counter -->
    <div class="npc-stage pointer-events-none absolute inset-0 z-[5] mx-auto max-w-[1260px]">
      <Transition
        enter-active-class="motion-safe:transition-all motion-safe:duration-450 motion-safe:ease-out"
        enter-from-class="motion-safe:opacity-0 motion-safe:-translate-x-10 motion-safe:scale-95"
        leave-active-class="motion-safe:transition-all motion-safe:duration-250 motion-safe:ease-in"
        leave-to-class="motion-safe:opacity-0 motion-safe:translate-x-6 motion-safe:scale-95"
      >
        <img
          v-if="activeCharacterSprite"
          :key="activeCharacterSprite.key"
          :src="activeCharacterSprite.src"
          :alt="activeCharacterSprite.alt"
          class="npc-sprite absolute object-contain object-bottom drop-shadow-[0_12px_24px_rgba(18,8,2,0.55)]"
          :class="activeCharacterSprite.isLarge ? 'npc-sprite-large' : 'npc-sprite-regular'"
        >
      </Transition>
    </div>

    <!-- LAYER 3: Foreground Wooden Counter Edge Overlay (genuine 2.5D depth over NPC waist!) -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0 z-[8]">
      <img
        :src="shopCounterBg"
        alt=""
        class="shop-bg-img absolute inset-0 h-full w-full object-cover object-bottom"
      >
    </div>

    <div aria-hidden="true" class="counter-light pointer-events-none absolute inset-0 z-[9]" />

    <!-- LAYER 5: Unified Section Header + Mobile Shelf Toggle -->
    <div class="shop-topbar relative z-30 flex shrink-0 flex-col items-center">
      <KitSectionHeader
        class="shop-section-header"
        seal="坊"
        title="Лавка"
        :subtitle="headerSubtitle"
        placement="flow"
      />

      <div v-if="showShelf" class="shop-hud-left mt-1.5 flex flex-col items-center gap-1.5 md:hidden">
        <div class="shop-hud-tabs flex items-center gap-1 rounded-xl border-2 border-[#5c3417] bg-[#2a170b]/90 p-1 shadow-lg backdrop-blur-sm">
          <button
            type="button"
            data-coach="shop-shelf-toggle"
            class="inline-flex items-center gap-1 rounded-lg border border-[#7b4c24] bg-[#3f2412] px-2 py-1 text-[11px] font-bold text-[#fae2a6]"
            @click="isShelfDrawerOpen = !isShelfDrawerOpen"
          >
            <span class="i-mdi-cards-outline text-xs" aria-hidden="true" />
            <span>Предметы</span>
          </button>
        </div>
      </div>
    </div>

    <!-- LAYER 6: Interactive Pavilion UI Stage -->
    <div
      class="shop-stage relative z-20 mx-auto flex min-h-0 w-full max-w-[1260px] flex-1 items-center gap-4 px-4 pb-[calc(var(--nav-safe-bottom)+0.5rem)] pt-4 sm:px-6 lg:gap-5"
      :class="showShelf ? 'justify-end' : 'justify-center'"
    >
      <div
        aria-hidden="true"
        class="npc-spacer hidden shrink-0 w-[24%] lg:w-[27%]"
      />

      <!-- Center Scroll (Buyer, Wandering Monk, or Evening Summary) -->
      <div class="shop-center-slot flex h-full max-h-full min-h-0 min-w-0 max-w-[520px] flex-1 flex-col justify-center">
        <ShopCounter :is-over-scales="drag.isOverTarget.value" />
      </div>

      <div v-if="showShelf && isWideShelf" class="shop-rack-slot flex h-[min(100%,64dvh,30rem)] w-[clamp(14.5rem,30%,23rem)] shrink-0">
        <ShopShelf
          v-model:section="shelfSection"
          :hide-hints="hideShelfHints"
          @pointerdown-tablet="handlePointerDownTablet"
          @pointerdown-amulet="handlePointerDownAmulet"
        />
      </div>
    </div>

    <!-- Narrow Screen Talisman Rack Drawer (< md) -->
    <Transition
      enter-active-class="transition-opacity duration-150 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="pointer-events-none transition-opacity duration-150 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-if="showShelf && isShelfDrawerOpen && !isWideShelf"
        class="shop-shelf-drawer absolute inset-0 z-40 flex items-center justify-end px-2.5 pt-[var(--hud-safe-top)] pb-[var(--nav-safe-bottom)]"
        :class="{ 'pointer-events-none opacity-0': drag.isDragging.value }"
      >
        <button
          type="button"
          aria-label="Закрыть полку предметов"
          class="absolute inset-0 h-full w-full bg-black/60 backdrop-blur-[2px]"
          @click="isShelfDrawerOpen = false"
        />
        <div class="relative z-10 flex h-full max-h-[34rem] w-[min(calc(100%-0.5rem),25rem)] flex-col">
          <ShopShelf
            v-model:section="shelfSection"
            :hide-hints="hideShelfHints"
            @pointerdown-tablet="handlePointerDownTablet"
            @pointerdown-amulet="handlePointerDownAmulet"
            @picked="isShelfDrawerOpen = false"
          />
        </div>
      </div>
    </Transition>

    <!-- Zero-layout-shift floating purchase feedback toast -->
    <Transition
      enter-active-class="motion-safe:transition-all motion-safe:duration-200 motion-safe:ease-out"
      enter-from-class="motion-safe:opacity-0 motion-safe:translate-y-2"
      leave-active-class="motion-safe:transition-all motion-safe:duration-180 motion-safe:ease-in"
      leave-to-class="motion-safe:opacity-0 motion-safe:translate-y-2"
    >
      <div
        v-if="shop.lastFeedback && !shop.visitResult && !shop.isDayComplete"
        role="status"
        class="pointer-events-auto absolute bottom-[calc(var(--nav-safe-bottom)+0.5rem)] left-1/2 z-30 flex w-max max-w-[min(32rem,calc(100%-2rem))] -translate-x-1/2 items-center gap-2.5 rounded-xl border-2 border-[#c48d34] bg-[#291b0d]/95 px-3.5 py-2 text-xs text-[#fef0cc] shadow-[0_12px_28px_rgba(12,6,2,0.65)] backdrop-blur-md"
      >
        <p class="m-0 min-w-0 flex-1 break-words font-medium">
          <DictionaryText :text="shop.lastFeedback.dialogue" tone="dark" />
        </p>
        <span
          v-if="shop.lastFeedback.copperDelta"
          class="shrink-0 font-mono text-[11px] font-bold"
          :class="shop.lastFeedback.copperDelta > 0 ? 'text-[#ffd56b]' : 'text-rose-300'"
        >
          {{ shop.lastFeedback.copperDelta > 0 ? `+${shop.lastFeedback.copperDelta}` : shop.lastFeedback.copperDelta }}м
        </span>
        <button
          type="button"
          aria-label="Скрыть уведомление"
          class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#fef0cc]/65 transition hover:bg-white/10 hover:text-[#fef0cc]"
          @click="shop.clearFeedback()"
        >
          <span class="i-mdi-close text-xs" aria-hidden="true" />
        </button>
      </div>
    </Transition>

    <KitCharacterDragPreview
      variant="paper"
      :active="drag.isDragging.value"
      :char="drag.dragItem.value?.char ?? null"
      :pinyin="drag.dragItem.value?.kind === 'tablet' ? drag.dragItem.value.pinyin : undefined"
      :x="drag.dragPos.x"
      :y="drag.dragPos.y"
      :rotation="drag.dragRotation.value"
      :tilt-x="drag.dragTiltX.value"
      :tilt-y="drag.dragTiltY.value"
      :scale="drag.dragScale.value"
      :is-over-target="drag.isOverTarget.value"
    />
  </div>
</template>

<style scoped>
.shop-bg-img {
  image-rendering: auto;
}

.npc-sprite {
  bottom: 0;
  left: 15%;
  width: auto;
  translate: -50% 0;
}

.npc-sprite-regular {
  height: 86%;
  animation: npc-breathe 4.4s ease-in-out infinite;
}

.npc-sprite-large {
  height: 91%;
  animation: npc-breathe 5.2s ease-in-out infinite;
}

.sky,
.sky::before,
.sky::after {
  position: absolute;
  inset: 0;
}
.sky {
  background:
    linear-gradient(180deg, #190f07a8, #31170408 24%, transparent 64%, #1b0c05a1),
    radial-gradient(ellipse at 34% 20%, #ffdaa14d, transparent 48%);
}
.sky::before,
.sky::after {
  content: '';
  opacity: 0;
}
.sky::before {
  background:
    linear-gradient(158deg, #732c3f91, #ffae474f 37%, #79232066 72%),
    radial-gradient(ellipse at 46% 31%, #ffdb78, transparent 37%);
}
.sky::after {
  background: linear-gradient(#0b173eda, #35325891 42%, #171432ba);
}
.counter-light {
  background:
    linear-gradient(180deg, transparent 68%, #39130428), radial-gradient(ellipse at 23% 86%, #ffcb5845, transparent 31%);
}
.shop-scene[data-weather] {
  --sun: 0.15;
}
.shop-scene[data-weather] .sky {
  background: linear-gradient(#1b223b96, #34465c60 40%, #53607950 68%, #1b0c05a1);
}
.shop-scene[data-light='noon'] .sky::before {
  opacity: 0.25;
}
.shop-scene[data-light='sunset'] .sky::before,
.shop-scene[data-light='dusk'] .sky::after {
  opacity: 1;
}
.shop-scene[data-light='sunset'] .counter-light {
  opacity: 0.65;
}
.shop-scene[data-light='dusk'] .counter-light {
  opacity: 0.1;
}
.shop-scene[data-light='dusk'] .shop-bg-img {
  filter: brightness(0.68) saturate(0.8);
}
.shop-scene[data-light='dusk'] {
  --sun: 0;
}
.shop-scene[data-light='sunset'] {
  --sun: 0.55;
}

.sky::before,
.sky::after,
.counter-light,
.shop-bg-img {
  transition:
    opacity var(--light-time, 0s),
    filter var(--light-time, 0s);
}
.npc-sprite-regular,
.npc-sprite-large {
  animation-play-state: var(--scene-play, running);
}

@keyframes npc-breathe {
  0%,
  100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-4px);
  }
}

.shop-center-slot:has(.merchant-scroll) {
  max-width: 580px;
}

@media (width > 560px) and (height > 540px) {
  .shop-section-header:not(:has(.section-header-subtitle))::after {
    content: '';
    height: 1.34375rem;
  }
}

@media (width >= 35rem) {
  .shop-stage:has(.shop-npc-panel) > .npc-spacer {
    display: block;
  }
}

@media (max-height: 540px) and (min-width: 560px) {
  .shop-topbar {
    flex-direction: row;
    justify-content: center;
    align-items: center;
    gap: 0.5rem;
    min-height: var(--hud-safe-top);
  }

  .shop-hud-left {
    margin-top: 0;
  }
}

@media (max-height: 540px) and (min-width: 560px) and (max-width: 767px) {
  .shop-topbar .shop-section-header {
    display: none;
  }
}

@media (max-height: 540px) {
  .shop-hud-tabs {
    padding: 2px;
  }

  .shop-hud-tabs button {
    padding: 3px 7px;
    font-size: 10px;
  }

  .shop-stage {
    padding: 0.5rem 0.625rem calc(var(--nav-safe-bottom) + 0.5rem);
    gap: 0.625rem;
  }

  .npc-spacer {
    width: 21%;
  }

  .shop-center-slot {
    height: 100%;
    max-height: 100%;
  }

  .shop-rack-slot {
    height: 100%;
    width: clamp(13.5rem, 30%, 17.5rem);
  }
}

@media (width < 48rem), (max-height: 540px) {
  .npc-sprite {
    left: 12%;
  }
}

@media (width < 48rem) {
  .npc-spacer {
    width: 19%;
  }
}

@media (width < 35rem) {
  .npc-sprite {
    top: calc(var(--hud-safe-top) + 4.25rem);
    bottom: auto;
    left: 50%;
    height: min(56%, 25rem);
  }

  .shop-stage:has(.shop-npc-panel) {
    padding-top: clamp(0px, calc(100dvh - 500px), 13rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .npc-sprite-regular,
  .npc-sprite-large {
    animation: none;
  }
}
</style>
