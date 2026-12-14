<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { CraftedAmulet } from '@dao-of-ink/domain'
import type { ShopSection } from '~/04.features/shop/model/shop.store'
import { useMediaQuery } from '@vueuse/core'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { useCardDrag } from '~/02.shared/composables/use-card-drag'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import shopBg from '../assets/shop-bg.png'
import shopCounterBg from '../assets/shop-counter-bg.png'
import { AUDIO_GUEST_SPRITE, BAZAAR_GUEST_SPRITE, COURIER_SPRITE, getCustomerSprite, INSPECTOR_SPRITE, MERCHANT_SPRITE, preloadShopSprites } from '../lib/npc-portraits'
import ShopCounter from './shop-counter.vue'
import ShopOrderBoard from './shop-order-board.vue'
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
const sectionTabs: { id: ShopSection, label: string, icon: string }[] = [
  { id: 'counter', label: 'Прилавок', icon: 'i-mdi-storefront-outline' },
  { id: 'orders', label: 'Заказы', icon: 'i-mdi-clipboard-text-outline' },
]
const announcedStoryKey = ref<string | null>(null)

const hasShelfItems = computed(() => inventory.entries.length > 0
  || (onboarding.isAmuletUnlocked && inventory.craftedAmulets.length > 0))
const isShelfHidden = computed(() => shop.isCounterCheckActive)
const hideShelfHints = computed(() => Boolean(shop.currentCustomerEntry?.audioChallenge))
const showShelf = computed(() => hasShelfItems.value && !isShelfHidden.value)

const visibleSectionTabs = computed(() => onboarding.isTutorialActive || shop.isCounterCheckActive
  ? sectionTabs.filter(tab => tab.id === 'counter')
  : sectionTabs)
const headerSubtitle = computed(() => {
  if (shop.activeSection === 'orders')
    return 'Выполняйте поручения гильдий и Нефритового Дворца'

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
  if (shop.activeSection !== 'counter' || shop.isDayComplete)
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
      src: shop.currentCustomerEntry?.audioChallenge ? AUDIO_GUEST_SPRITE : getCustomerSprite(shop.currentVisitor),
      alt: shop.currentVisitor.name,
      isLarge: shop.currentVisitor.kind === 'special' || Boolean(shop.currentVisitor.campaign),
    }
  }

  return null
})

watch(showShelf, (visible) => {
  if (!visible)
    isShelfDrawerOpen.value = false
})

watch(() => [shop.activeStoryVisitor?.id ?? null, shop.visitorIndex, shop.activeSection, uiStore.currentScreen] as const, async ([storyId, index, section, screen]) => {
  if (!storyId || section !== 'counter' || screen !== 'shop')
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
  if (screen !== 'shop')
    drag.cancel()
})
watch(() => shop.barterOffer?.lessonId, (id) => {
  if (id)
    shelfSection.value = 'signs'
})
watch(() => onboarding.chapterZeroStep, (step) => {
  if (step === 'water-sale')
    isShelfDrawerOpen.value = false
})
watch(() => onboarding.isTutorialActive, (active) => {
  if (active && shop.activeSection !== 'counter')
    shop.setSection('counter')
}, { immediate: true })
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
  if (!result || uiStore.currentScreen !== 'shop' || shop.activeSection !== 'counter')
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
  const glyph = event.target instanceof Element && event.target.closest('.character-card-glyph')

  if (event.pointerType !== 'touch' || (shop.barterOffer && glyph))
    drag.onPointerDown(event, { kind: 'tablet', id: item.id, char: item.char, pinyin: item.pinyin })
}

function handlePointerDownAmulet(event: PointerEvent, item: CraftedAmulet) {
  const glyph = event.target instanceof Element && event.target.closest('.amulet-glyph')

  if (event.pointerType !== 'touch' || glyph)
    drag.onPointerDown(event, { kind: 'amulet', id: item.id, char: item.text, pinyin: item.pinyin })
}

function selectSection(section: ShopSection) {
  if (shop.activeSection === section)
    return

  playUiSound('select')
  shop.setSection(section)
}
function handleKeydown(event: KeyboardEvent) {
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

  if (event.key === 'Enter' && !event.repeat && shop.activeSection === 'counter' && shop.hasCounterOffering && !shop.pendingToneCheck && !shop.activeHaggle && !(target instanceof HTMLButtonElement)) {
    event.preventDefault()
    void shop.deliverOffer().then(feedback => feedback && playUiSound(feedback.kind === 'sale' ? 'place' : 'remove'))

    return
  }

  if (!event.ctrlKey && !event.metaKey && !event.altKey) {
    if (event.key === '1')
      selectSection('counter')
    else if (event.key === '2' && !onboarding.isTutorialActive && !shop.isCounterCheckActive)
      selectSection('orders')
  }
}

onMounted(() => {
  preloadShopSprites()
  void shop.initDay()
  window.addEventListener('keydown', handleKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="shop-scene relative flex h-full w-full flex-col overflow-hidden bg-[#1a1008] select-none">
    <!-- LAYER 0: Full-Viewport Illustrated Pavilion Background -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0 z-0">
      <img
        :src="shopBg"
        alt=""
        class="shop-bg-img absolute inset-0 h-full w-full object-cover object-bottom"
      >
      <div
        class="absolute inset-0"
        style="background: linear-gradient(180deg, rgba(22, 11, 4, 0.56) 0%, rgba(22, 11, 4, 0.08) 22%, rgba(22, 11, 4, 0) 68%, rgba(16, 8, 3, 0.52) 100%);"
      />
    </div>

    <!-- LAYER 1: Ambient Floating Golden Sunbeams -->
    <div aria-hidden="true" class="ambient-motes pointer-events-none absolute inset-0 z-[2] overflow-hidden">
      <span class="mote mote-1" />
      <span class="mote mote-2" />
      <span class="mote mote-3" />
      <span class="mote mote-4" />
      <span class="mote mote-5" />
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

    <!-- LAYER 5: Unified Section Header + Landscape Centered Tabs -->
    <div
      class="shop-topbar relative z-30 flex shrink-0 flex-col items-center"
      :class="{ 'has-section-tabs': visibleSectionTabs.length > 1 }"
    >
      <KitSectionHeader
        class="shop-section-header"
        seal="坊"
        title="Лавка"
        :subtitle="headerSubtitle"
        placement="flow"
      />

      <!-- Carved Wood Section Switcher (Прилавок / Заказы): centered under Лавка on desktop/portrait, replaces title in short landscape -->
      <div class="shop-hud-left mt-1.5 flex flex-col items-center gap-1.5">
        <div class="shop-hud-tabs flex items-center gap-1 rounded-xl border-2 border-[#5c3417] bg-[#2a170b]/90 p-1 shadow-lg backdrop-blur-sm" role="tablist" aria-label="Разделы лавки">
          <button
            v-for="tab in visibleSectionTabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="shop.activeSection === tab.id"
            :data-coach="tab.id === 'counter' ? 'shop-counter-tab' : undefined"
            class="relative inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all"
            :class="shop.activeSection === tab.id
              ? 'bg-gradient-to-b from-[#fae29c] to-[#dfa63f] text-[#351a08] shadow-sm'
              : 'text-[#e3c699] hover:bg-white/8 hover:text-amber-100'"
            @click="selectSection(tab.id)"
          >
            <span :class="tab.icon" class="text-xs" aria-hidden="true" />
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.id === 'counter' && shop.activeStoryVisitor && shop.activeSection !== 'counter'"
              class="inline-flex items-center gap-1 rounded-full bg-[#d9942a] px-1.5 py-0.5 text-[9px] font-extrabold leading-none text-[#2c1504] shadow-sm"
            >
              <span class="h-1.5 w-1.5 rounded-full bg-[#8f1f14]" aria-hidden="true" />
              Встреча
            </span>
            <span
              v-if="tab.id === 'orders' && shop.claimableOrdersCount > 0"
              class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b93324] px-1 font-mono text-[9px] font-bold leading-none text-amber-50"
            >
              {{ shop.claimableOrdersCount }}
            </span>
          </button>

          <button
            v-if="showShelf"
            type="button"
            data-coach="shop-shelf-toggle"
            class="inline-flex items-center gap-1 rounded-lg border border-[#7b4c24] bg-[#3f2412] px-2 py-1 text-[11px] font-bold text-[#fae2a6] md:hidden"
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
      class="shop-stage relative z-20 mx-auto flex min-h-0 w-full max-w-[1260px] flex-1 items-center gap-4 px-4 pb-[var(--nav-safe-bottom)] pt-4 sm:px-6 lg:gap-5"
      :class="showShelf ? 'justify-end' : 'justify-center'"
    >
      <div
        aria-hidden="true"
        class="npc-spacer hidden shrink-0 w-[24%] lg:w-[27%]"
      />

      <!-- Center Scroll (Buyer, Wandering Monk, or Evening Summary) OR Notice Board -->
      <div
        class="shop-center-slot flex min-h-0 min-w-0 flex-1 flex-col justify-center"
        :class="shop.activeSection === 'counter' ? 'max-h-full max-w-[520px]' : 'h-[min(64vh,510px)] max-w-[640px]'"
      >
        <ShopCounter v-if="shop.activeSection === 'counter'" :is-over-scales="drag.isOverTarget.value" />
        <ShopOrderBoard v-else />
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

.mote {
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: radial-gradient(circle, rgba(255, 245, 198, 0.9) 0%, rgba(255, 210, 110, 0) 70%);
  animation: mote-drift 11s ease-in-out infinite;
  opacity: 0.65;
}

.mote-1 {
  left: 14%;
  top: 28%;
  animation-delay: 0s;
}
.mote-2 {
  left: 34%;
  top: 18%;
  animation-delay: -2.4s;
  animation-duration: 13s;
}
.mote-3 {
  left: 52%;
  top: 32%;
  animation-delay: -5.1s;
  animation-duration: 9.5s;
}
.mote-4 {
  left: 24%;
  top: 52%;
  animation-delay: -7.2s;
  animation-duration: 12s;
}
.mote-5 {
  left: 68%;
  top: 22%;
  animation-delay: -3.8s;
  animation-duration: 14s;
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

@keyframes mote-drift {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(0.9);
    opacity: 0.35;
  }
  50% {
    transform: translate3d(18px, -24px, 0) scale(1.25);
    opacity: 0.85;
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

  .shop-topbar.has-section-tabs .shop-section-header {
    display: none;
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

@media (max-height: 540px) and (min-width: 768px) {
  .shop-topbar:not(.has-section-tabs) .shop-hud-left {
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
    padding: 0.5rem 0.625rem var(--nav-safe-bottom);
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
  .npc-sprite-large,
  .mote {
    animation: none;
  }
}
</style>
