<script setup lang="ts">
import { onMounted } from 'vue'
import CalligraphyTest from '~/components/calligraphy-test.vue'
import GameScene from '~/scene/game-scene.vue'
import { useInventoryStore } from '~/stores/inventory.store'
import { useUiStore } from '~/stores/ui.store'
import CraftingWindow from '~/ui/crafting-window.vue'
import InventoryWindow from '~/ui/inventory-window.vue'

const inventoryStore = useInventoryStore()
const uiStore = useUiStore()

onMounted(() => {
  inventoryStore.load()
})
</script>

<template>
  <div class="game-container relative w-screen h-screen overflow-hidden">
    <!-- Слой 1: 3D сцена всегда на фоне -->
    <GameScene class="absolute inset-0 z-0" />

    <!-- Слой 2: HTML/CSS Интерфейсы поверх сцены -->
    <div class="ui-layer absolute inset-0 z-10 pointer-events-none">
      <InventoryWindow v-if="uiStore.isInventoryOpen" />
      <CraftingWindow v-if="uiStore.isCraftingOpen" />

      <!-- Временные кнопки для старого интерфейса, чтобы не потерять функционал -->
      <div class="absolute top-4 right-4 pointer-events-auto flex gap-4">
        <div class="bg-white/80 p-4 rounded-lg shadow-lg">
          <CalligraphyTest character="水" />
        </div>
      </div>
    </div>
  </div>
</template>

<style>
body {
  margin: 0;
  padding: 0;
  overflow: hidden;
}
</style>
