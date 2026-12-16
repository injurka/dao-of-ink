<script setup lang="ts">
import type { Component } from 'vue'
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { useEventListener } from '@vueuse/core'
import KitCursor from '~/01.kit/kit-cursor/ui/kit-cursor.vue'
import KitVfxStage from '~/01.kit/kit-vfx/ui/kit-vfx-stage.vue'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import DictionaryCharacterPopover from '~/05.widgets/dictionary-link/ui/dictionary-character-popover.vue'
import SettingsMenu from '~/05.widgets/settings/ui/settings-menu.vue'
import AmuletDesktop from '~/06.screens/amulet/ui/amulet-desktop.vue'
import BookDesktop from '~/06.screens/book/ui/book-desktop.vue'
import ScrollDesktop from '~/06.screens/scroll/ui/scroll-desktop.vue'
import shopIllustration from '~/06.screens/shop/assets/shop-bg.webp'
import ShopDesktop from '~/06.screens/shop/ui/shop-desktop.vue'
import WritingDesktop from '~/06.screens/writing/ui/writing-desktop.vue'

const inventoryStore = useInventoryStore()
const shopStore = useShopStore()
const writingStore = useWritingStore()
const uiStore = useUiStore()
const screenStage = useTemplateRef('screenStage')

// Экраны монтируем при первом визите: фоновые изображения и стор-инициализация
// не должны грузиться на старте для всех разделов сразу.
const visitedScreens = reactive(new Set<ScreenName>([uiStore.currentScreen]))
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const isDevMenuOpen = ref(false)
const isResourceLegendOpen = ref(false)
const DevMenu = import.meta.env.DEV ? defineAsyncComponent(() => import('~/05.widgets/dev-menu/ui/dev-menu.vue')) : null
const screenComponents = {
  shop: ShopDesktop,
  amulet: AmuletDesktop,
  writing: WritingDesktop,
  scroll: ScrollDesktop,
  book: BookDesktop,
} satisfies Record<ScreenName, Component>

const mountedScreens = computed(() => uiStore.screens.filter(screen => visitedScreens.has(screen)))
const activeNavigationLock = computed<string | null>(() => {
  if (writingStore.hasActiveChallenge && !writingStore.lastRushResult && !writingStore.examCompletedResult)
    return 'Завершите испытание кисти, прежде чем покинуть стол'

  if (uiStore.currentScreen === 'shop') {
    if (shopStore.pendingToneCheck)
      return 'Завершите проверку тона у прилавка'

    if (shopStore.activeHaggle)
      return 'Завершите торг за знание у прилавка'

    if (shopStore.currentInspection)
      return 'Завершите осмотр подделки у прилавка'

    if (shopStore.currentCustomerEntry?.audioChallenge)
      return 'Ответьте гостю на слух, не подглядывая в другие разделы'
  }

  return null
})

watch(activeNavigationLock, reason => uiStore.setNavigationLock(reason), { immediate: true })
watch(() => uiStore.currentScreen, (screen) => {
  const animate = !reducedMotion.matches
  const isFirstVisit = !visitedScreens.has(screen)

  if (isFirstVisit)
    visitedScreens.add(screen)

  updateScreenFade(screen, animate)

  if (isFirstVisit) {
    void nextTick(() => {
      const element = screenStage.value?.querySelector<HTMLElement>(`:scope > [data-screen="${screen}"]`)

      if (!element || !animate)
        return

      for (const animation of element.getAnimations())
        animation.cancel()

      element.animate([{ opacity: 0, visibility: 'visible' }, { opacity: 1, visibility: 'visible' }], { duration: 220, easing: 'ease-in-out' })
    })
  }
})

function updateScreenFade(screen: ScreenName, animate: boolean) {
  const screens = screenStage.value?.querySelectorAll<HTMLElement>(':scope > [data-screen]') ?? []

  // Sample the running fade before Vue updates inert, so a second click starts from the current image.
  for (const element of screens) {
    const opacity = Number(getComputedStyle(element).opacity)
    const targetOpacity = element.dataset.screen === screen ? 1 : 0

    for (const animation of element.getAnimations())
      animation.cancel()

    if (!animate || opacity === targetOpacity)
      continue

    element.animate([{ opacity, visibility: 'visible' }, { opacity: targetOpacity, visibility: 'visible' }], { duration: 220, easing: 'ease-in-out' })
  }
}

useOnboardingStore()
useEventListener(
  window,
  'keydown',
  (event: KeyboardEvent) => {
    if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  },
  { capture: true },
)
useEventListener(reducedMotion, 'change', () => {
  if (reducedMotion.matches)
    updateScreenFade(uiStore.currentScreen, false)
})

onMounted(() => {
  inventoryStore.load()
})
</script>

<template>
  <div class="game-container relative w-full bg-black text-white" :class="{ 'normal-cursor': isDevMenuOpen }">
    <!-- Custom Ink Cursor (Dot + Ring Outline) -->
    <KitCursor v-if="!isDevMenuOpen" />

    <div ref="screenStage" class="relative isolate h-full w-full">
      <div
        v-for="screen in mountedScreens"
        :key="screen"
        class="game-screen absolute inset-0"
        :data-screen="screen"
        :inert="uiStore.currentScreen !== screen"
      >
        <component :is="screenComponents[screen]" class="absolute inset-0 z-10" />
      </div>
    </div>

    <!-- Global UI: Resource HUD, Screen Navigation & Overlay Portal (below KitCursor) -->
    <ResourceHud v-model:legend-open="isResourceLegendOpen" />
    <ScreenNavigation />
    <SettingsMenu />
    <OnboardingCoach :is-resource-legend-open="isResourceLegendOpen" :shop-illustration="shopIllustration" />
    <KitVfxStage />
    <div id="game-overlays" class="pointer-events-none fixed inset-0 z-[80]" />
    <DictionaryCharacterPopover />
    <component :is="DevMenu" v-if="DevMenu" v-model="isDevMenuOpen" />
  </div>
</template>

<style>
.game-container {
  --hud-safe-top: calc(max(0.75rem, env(safe-area-inset-top, 0px)) + 3rem);
  --nav-safe-bottom: max(4.75rem, env(safe-area-inset-bottom, 0px));
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  overflow: clip;
}

.game-screen {
  /* Add the fading layers without darkening the image where they overlap. */
  mix-blend-mode: plus-lighter;
}

.game-screen[inert] {
  opacity: 0;
  visibility: hidden;
}

html {
  --font-ui: 'Maple Mono CN', monospace;

  font-family: var(--font-ui);
  padding: 0;
  margin: 0;
  border: none;
  font-size: clamp(13.5px, min(1.25vw, 2.15dvh), 17px);
  height: 100%;
  overflow: hidden;
}

@media (max-height: 540px) {
  .game-container {
    --hud-safe-top: calc(max(6px, env(safe-area-inset-top, 0px)) + 2.5rem);
    --nav-safe-bottom: max(2.85rem, env(safe-area-inset-bottom, 0px));
  }
}

@media (max-height: 440px) {
  html {
    font-size: 12.5px;
  }
}

body {
  font-family: var(--font-ui);
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: none;
  overflow-y: auto;
  overscroll-behavior-y: none;
}

button,
input,
select,
textarea,
code,
kbd,
pre,
samp {
  font-family: inherit;
}

*,
*::before,
*::after {
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
  -webkit-touch-callout: none;
  user-select: none;
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
  cursor: none !important;
}

input,
textarea {
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
  cursor: text !important;
}

.normal-cursor,
.normal-cursor * {
  cursor: auto !important;
}

.normal-cursor input,
.normal-cursor textarea {
  cursor: text !important;
}
</style>
