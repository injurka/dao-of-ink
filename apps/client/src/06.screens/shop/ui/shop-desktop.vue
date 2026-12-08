<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { ShopSection } from '~/04.features/shop/model/shop.store'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { useCardDrag } from '~/02.shared/composables/use-card-drag'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import shopBgDay from '../assets/shop-bg-day.jpg'
import shopBgDusk from '../assets/shop-bg-dusk.jpg'
import shopCounterFgDay from '../assets/shop-counter-fg-day.webp'
import shopCounterFgDusk from '../assets/shop-counter-fg-dusk.webp'
import { getCustomerSprite, MERCHANT_SPRITE } from '../lib/npc-portraits'
import ShopCounter from './shop-counter.vue'
import ShopOrderBoard from './shop-order-board.vue'
import ShopShelf from './shop-shelf.vue'

const uiStore = useUiStore()
const onboarding = useOnboardingStore()
const shop = useShopStore()
const vfx = useVfx()
const drag = useCardDrag<CharacterData>({
  vfxTone: 'paper',
  resolveTarget: (x, y) => document.elementFromPoint(x, y)?.closest('[data-shop-scales]'),
  onDrop: item => shop.placeOnCounter(item.id),
})

const isShelfDrawerOpen = ref(false)

const sectionTabs: { id: ShopSection, label: string, icon: string }[] = [
  { id: 'counter', label: 'Прилавок', icon: 'i-mdi-storefront-outline' },
  { id: 'orders', label: 'Заказы', icon: 'i-mdi-clipboard-text-outline' },
]

const visibleSectionTabs = computed(() => onboarding.isTutorialActive
  ? sectionTabs.filter(tab => tab.id === 'counter')
  : sectionTabs)

const isDuskAtmosphere = computed(() => {
  if (shop.isDayComplete)
    return true

  if (shop.activeSection === 'counter' && shop.currentMerchant)
    return true

  return shop.currentVisitor?.kind === 'special'
})

const headerSubtitle = computed(() => {
  if (shop.activeSection === 'orders')
    return 'Выполняйте поручения гильдий и Нефритового Дворца'

  if (shop.currentMerchant)
    return 'Странствующий монах заглянул к прилавку с редкой тушью и табличками'

  if (shop.currentVisitor?.kind === 'special')
    return 'Особые гости приносят особые возможности'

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

  if (shop.currentVisitor) {
    return {
      key: `${shop.currentVisitor.id}-${shop.visitorIndex}`,
      src: getCustomerSprite(shop.currentVisitor),
      alt: shop.currentVisitor.name,
      isLarge: shop.currentVisitor.kind === 'special',
    }
  }

  return null
})

watch(() => onboarding.isTutorialActive, (active) => {
  if (active && shop.activeSection !== 'counter')
    shop.setSection('counter')
}, { immediate: true })

watch(() => shop.counterTabletId, (id) => {
  if (!id || uiStore.currentScreen !== 'shop')
    return

  const origin = getElementCenter('[data-shop-scales]') ?? getElementCenter('.parchment-scroll')

  if (origin) {
    vfx.alchemyPlace({
      x: origin.x,
      y: origin.y,
      tone: 'gold',
      scale: 0.72,
    })
  }
})

watch(() => shop.lastFeedback?.timestamp, (ts) => {
  if (!ts || uiStore.currentScreen !== 'shop')
    return

  const fb = shop.lastFeedback

  if (!fb)
    return

  const origin = getElementCenter('[data-shop-scales]') ?? getElementCenter('.parchment-scroll')

  if (!origin)
    return

  if (fb.kind === 'sale') {
    vfx.shopSale({
      x: origin.x,
      y: origin.y,
      copper: fb.copperDelta ?? 0,
      reputation: fb.reputationDelta ?? 0,
      verdict: fb.verdict === 'perfect' ? 'perfect' : fb.verdict === 'creative' ? 'creative' : 'accepted',
      target: getElementCenter('[data-shop-coins]'),
    })
  }
  else if (fb.kind === 'rejected') {
    vfx.inkMist({
      x: origin.x,
      y: origin.y,
      radius: 56,
      tone: 'crimson',
    })
  }
})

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

  if (event.key === 'Escape') {
    if (isShelfDrawerOpen.value) {
      event.preventDefault()
      isShelfDrawerOpen.value = false

      return
    }

    if (shop.hasCounterOffering) {
      event.preventDefault()
      shop.clearCounter()
      playUiSound('remove')
    }

    return
  }

  if (event.key === 'Enter' && !event.repeat && shop.activeSection === 'counter' && shop.hasCounterOffering && !(target instanceof HTMLButtonElement)) {
    event.preventDefault()
    void shop.deliverOffer().then(feedback => feedback && playUiSound(feedback.kind === 'sale' ? 'place' : 'remove'))

    return
  }

  if (!event.ctrlKey && !event.metaKey && !event.altKey) {
    if (event.key === '1')
      selectSection('counter')
    else if (event.key === '2' && !onboarding.isTutorialActive)
      selectSection('orders')
  }
}

onMounted(() => {
  void shop.initDay()
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="shop-scene relative flex h-full w-full flex-col overflow-hidden bg-[#1a1008] select-none">
    <!-- LAYER 0: Full-Viewport Illustrated Pavilion Background (Day <-> Dusk crossfade) -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0 z-0">
      <img
        :src="shopBgDay"
        alt=""
        class="shop-bg-img absolute inset-0 h-full w-full object-cover object-bottom transition-opacity duration-700"
        :class="isDuskAtmosphere ? 'opacity-0' : 'opacity-100'"
      >
      <img
        :src="shopBgDusk"
        alt=""
        class="shop-bg-img absolute inset-0 h-full w-full object-cover object-bottom transition-opacity duration-700"
        :class="isDuskAtmosphere ? 'opacity-100' : 'opacity-0'"
      >
      <div
        class="absolute inset-0"
        style="background: linear-gradient(180deg, rgba(22, 11, 4, 0.56) 0%, rgba(22, 11, 4, 0.08) 22%, rgba(22, 11, 4, 0) 68%, rgba(16, 8, 3, 0.52) 100%);"
      />
    </div>

    <!-- LAYER 1: Ambient Floating Golden Sunbeams / Dusk Lantern Embers -->
    <div aria-hidden="true" class="ambient-motes pointer-events-none absolute inset-0 z-[2] overflow-hidden">
      <span class="mote mote-1" :class="isDuskAtmosphere ? 'is-dusk' : ''" />
      <span class="mote mote-2" :class="isDuskAtmosphere ? 'is-dusk' : ''" />
      <span class="mote mote-3" :class="isDuskAtmosphere ? 'is-dusk' : ''" />
      <span class="mote mote-4" :class="isDuskAtmosphere ? 'is-dusk' : ''" />
      <span class="mote mote-5" :class="isDuskAtmosphere ? 'is-dusk' : ''" />
    </div>

    <!-- LAYER 2: Living Illustrated NPC Character (Buyer or Wandering Monk) standing BEHIND the wooden counter -->
    <div class="npc-stage pointer-events-none absolute inset-0 z-[5]">
      <Transition
        enter-active-class="transition-all duration-450 ease-out"
        enter-from-class="opacity-0 -translate-x-10 scale-95"
        leave-active-class="transition-all duration-250 ease-in"
        leave-to-class="opacity-0 translate-x-6 scale-95"
        mode="out-in"
      >
        <img
          v-if="activeCharacterSprite"
          :key="activeCharacterSprite.key"
          :src="activeCharacterSprite.src"
          :alt="activeCharacterSprite.alt"
          class="npc-sprite absolute bottom-[17%] left-[3%] object-contain drop-shadow-[0_12px_24px_rgba(18,8,2,0.55)] sm:left-[6%] lg:left-[8%]"
          :class="activeCharacterSprite.isLarge ? 'npc-sprite-large' : 'npc-sprite-regular'"
        >
      </Transition>
    </div>

    <!-- LAYER 3: Foreground Wooden Counter Edge Overlay (genuine 2.5D depth over NPC waist!) -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0 z-[8]">
      <img
        :src="shopCounterFgDay"
        alt=""
        class="shop-bg-img absolute inset-0 h-full w-full object-cover object-bottom transition-opacity duration-700"
        :class="isDuskAtmosphere ? 'opacity-0' : 'opacity-100'"
      >
      <img
        :src="shopCounterFgDusk"
        alt=""
        class="shop-bg-img absolute inset-0 h-full w-full object-cover object-bottom transition-opacity duration-700"
        :class="isDuskAtmosphere ? 'opacity-100' : 'opacity-0'"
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

      <!-- Carved Wood Section Switcher (Прилавок / Заказы): inline in short landscape, top-left below ResourceHud otherwise -->
      <div class="shop-hud-left absolute z-30 flex flex-col items-start gap-1.5">
        <div class="shop-hud-tabs flex items-center gap-1 rounded-xl border-2 border-[#5c3417] bg-[#2a170b]/90 p-1 shadow-lg backdrop-blur-sm" role="tablist" aria-label="Разделы лавки">
          <button
            v-for="tab in visibleSectionTabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="shop.activeSection === tab.id"
            class="relative inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all"
            :class="shop.activeSection === tab.id
              ? 'bg-gradient-to-b from-[#fae29c] to-[#dfa63f] text-[#351a08] shadow-sm'
              : 'text-[#e3c699] hover:bg-white/8 hover:text-amber-100'"
            @click="selectSection(tab.id)"
          >
            <span :class="tab.icon" class="text-xs" aria-hidden="true" />
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.id === 'orders' && shop.claimableOrdersCount > 0"
              class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b93324] px-1 font-mono text-[9px] font-bold leading-none text-amber-50"
            >
              {{ shop.claimableOrdersCount }}
            </span>
          </button>

          <button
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
    <div class="shop-stage relative z-20 mx-auto flex min-h-0 w-full max-w-[1260px] flex-1 items-center justify-end gap-4 px-4 pb-[var(--nav-safe-bottom)] pt-4 sm:px-6 lg:gap-5">
      <!-- Left visual spacer reserving room for the live NPC standing behind the counter -->
      <div
        v-if="activeCharacterSprite"
        aria-hidden="true"
        class="npc-spacer hidden shrink-0 md:block md:w-[24%] lg:w-[27%]"
      />

      <!-- Center Scroll (Buyer, Wandering Monk, or Evening Summary) OR Notice Board -->
      <div
        class="shop-center-slot flex min-h-0 min-w-0 flex-1 flex-col justify-center"
        :class="shop.activeSection === 'counter' ? (shop.currentMerchant ? 'max-h-full max-w-[580px]' : 'max-h-full max-w-[520px]') : 'h-[min(64vh,510px)] max-w-[640px]'"
      >
        <ShopCounter v-if="shop.activeSection === 'counter'" :is-over-scales="drag.isOverTarget.value" />
        <ShopOrderBoard v-else />
      </div>

      <div class="shop-rack-slot hidden h-[min(100%,64dvh,30rem)] w-[clamp(14.5rem,30%,23rem)] shrink-0 md:flex">
        <ShopShelf @pointerdown-tablet="drag.onPointerDown" />
      </div>
    </div>

    <!-- Narrow Screen Talisman Rack Drawer (< md) -->
    <Transition
      enter-active-class="transition-opacity duration-150 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-150 ease-in"
      leave-to-class="opacity-0"
    >
      <div v-show="isShelfDrawerOpen" class="shop-shelf-drawer absolute inset-0 z-40 flex items-center justify-end px-2.5 pt-[var(--hud-safe-top)] pb-[var(--nav-safe-bottom)] md:hidden">
        <button
          type="button"
          aria-label="Закрыть полку предметов"
          class="absolute inset-0 h-full w-full bg-black/60 backdrop-blur-[2px]"
          @click="isShelfDrawerOpen = false"
        />
        <div class="relative z-10 flex h-full max-h-[34rem] w-[min(calc(100%-0.5rem),25rem)] flex-col">
          <ShopShelf @pointerdown-tablet="drag.onPointerDown" @picked="isShelfDrawerOpen = false" />
        </div>
      </div>
    </Transition>

    <KitCharacterDragPreview
      variant="paper"
      :active="drag.isDragging.value"
      :char="drag.dragItem.value?.char ?? null"
      :pinyin="drag.dragItem.value?.pinyin"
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

.npc-sprite-regular {
  height: clamp(230px, 54vh, 450px);
  width: auto;
  animation: npc-breathe 4.4s ease-in-out infinite;
}

.npc-sprite-large {
  height: clamp(250px, 62vh, 520px);
  width: auto;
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

.mote.is-dusk {
  width: 7px;
  height: 7px;
  background: radial-gradient(circle, rgba(255, 186, 82, 0.95) 0%, rgba(220, 82, 36, 0) 72%);
  opacity: 0.85;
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

.shop-hud-left {
  top: var(--hud-safe-top);
  left: max(0.75rem, env(safe-area-inset-left, 0px));
}

@media (max-width: 640px) and (min-height: 541px) {
  .shop-hud-left {
    position: relative;
    top: auto;
    left: auto;
    align-self: center;
    margin-top: 0.375rem;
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
    position: relative;
    top: auto;
    left: auto;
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

  .npc-sprite-regular {
    height: 62vh;
    bottom: 14%;
    left: 2%;
  }

  .npc-sprite-large {
    height: 68vh;
    bottom: 14%;
    left: 1%;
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

@media (prefers-reduced-motion: reduce) {
  .npc-sprite-regular,
  .npc-sprite-large,
  .mote {
    animation: none;
  }
}
</style>
