<script setup lang="ts">
import KitCursor from '~/01.kit/kit-cursor/kit-cursor.vue'
import { useUiStore } from '~/02.shared/stores/ui.store'
import GameScene from '~/03.scene/game-scene.vue'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

const inventoryStore = useInventoryStore()
const uiStore = useUiStore()

onMounted(() => {
  inventoryStore.load()
})
</script>

<template>
  <div class="game-container relative w-screen h-screen overflow-hidden bg-black text-white">
    <!-- Custom Ink Cursor (Dot + Ring Outline) -->
    <KitCursor />

    <!-- Sliding Screens Container -->
    <div
      class="flex h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.25,1,0.5,1)]"
      :style="{ transform: `translateX(-${uiStore.currentScreenIndex * 100}vw)` }"
    >
      <!-- Screen 0: Main Game Scene -->
      <div class="w-screen h-screen flex-shrink-0 relative">
        <!-- Слой 1: 3D сцена всегда на фоне -->
        <GameScene class="absolute inset-0 z-0" />

        <!-- Слой 2: HTML/CSS Интерфейсы поверх сцены -->
        <div class="ui-layer absolute inset-0 z-10 pointer-events-none">
          <InventoryWindow v-if="uiStore.isInventoryOpen" />
          <CraftingWindow v-if="uiStore.isCraftingOpen" />
        </div>
      </div>

      <!-- Screen 1: Writing Practice -->
      <div class="w-screen h-screen flex-shrink-0 relative">
        <WritingDesktop class="absolute inset-0 z-10" />
      </div>

      <!-- Screen 2: Scroll Comprehension -->
      <div class="w-screen h-screen flex-shrink-0 relative">
        <ScrollDesktop class="absolute inset-0 z-10" />
      </div>
    </div>

    <!-- Global UI: Screen Navigation -->
    <ScreenNavigation />
  </div>
</template>

<style>
html {
  padding: 0;
  margin: 0;
  border: none;
  font-size: 17px;
  height: 100%;
  overflow: hidden;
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
</style>
