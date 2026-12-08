<script setup lang="ts">
import KitCursor from '~/01.kit/kit-cursor/ui/kit-cursor.vue'
import KitVfxStage from '~/01.kit/kit-vfx/ui/kit-vfx-stage.vue'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import AlchemyDesktop from '~/06.screens/alchemy/ui/alchemy-desktop.vue'
import ShopDesktop from '~/06.screens/shop/ui/shop-desktop.vue'

const inventoryStore = useInventoryStore()

const uiStore = useUiStore()
const isDevMenuOpen = ref(false)

const DevMenu = import.meta.env.DEV ? defineAsyncComponent(() => import('~/05.widgets/dev-menu/ui/dev-menu.vue')) : null

onMounted(() => {
  inventoryStore.load()
})
</script>

<template>
  <div class="game-container relative w-full bg-black text-white" :class="{ 'normal-cursor': isDevMenuOpen }">
    <!-- Custom Ink Cursor (Dot + Ring Outline) -->
    <KitCursor v-if="!isDevMenuOpen" />

    <!-- Sliding Screens Container -->
    <div
      class="flex h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.25,1,0.5,1)]"
      :style="{ transform: `translateX(-${uiStore.currentScreenIndex * 100}%)` }"
    >
      <!-- Screen 0: The Shop -->
      <div class="relative h-full w-full shrink-0" :inert="uiStore.currentScreen !== 'shop'">
        <ShopDesktop class="absolute inset-0 z-10" />
      </div>

      <!-- Screen 1: Alchemy Workbench -->
      <div class="relative h-full w-full shrink-0" :inert="uiStore.currentScreen !== 'game'">
        <AlchemyDesktop class="absolute inset-0 z-10" />
      </div>

      <!-- Screen 1: Writing Practice -->
      <div class="relative h-full w-full shrink-0" :inert="uiStore.currentScreen !== 'writing'">
        <WritingDesktop class="absolute inset-0 z-10" />
      </div>

      <!-- Screen 2: Scroll Comprehension -->
      <div class="relative h-full w-full shrink-0" :inert="uiStore.currentScreen !== 'scroll'">
        <ScrollDesktop class="absolute inset-0 z-10" />
      </div>
    </div>

    <!-- Global UI: Resource HUD, Screen Navigation & Overlay Portal (below KitCursor) -->
    <ResourceHud />
    <ScreenNavigation />
    <KitVfxStage />
    <div id="game-overlays" class="pointer-events-none fixed inset-0 z-[80]" />
    <component :is="DevMenu" v-if="DevMenu" v-model="isDevMenuOpen" />
  </div>
</template>

<style>
.game-container {
  --nav-safe-bottom: max(4.75rem, env(safe-area-inset-bottom, 0px));
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  overflow: clip;
}

html {
  padding: 0;
  margin: 0;
  border: none;
  font-size: clamp(13.5px, min(1.25vw, 2.15dvh), 17px);
  height: 100%;
  overflow: hidden;
}

@media (max-height: 540px) {
  .game-container {
    --nav-safe-bottom: max(3.1rem, env(safe-area-inset-bottom, 0px));
  }
}

@media (max-height: 440px) {
  html {
    font-size: 12.5px;
  }
}

body {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: none;
  overflow-y: auto;
  overscroll-behavior-y: none;

  font-family:
    'Maple Mono CN',
    -apple-system,
    'Segoe UI',
    sans-serif;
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
