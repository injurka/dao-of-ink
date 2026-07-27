<script setup lang="ts">
import { useUiStore } from '~/02.shared/stores/ui.store'

const uiStore = useUiStore()
</script>

<template>
  <div class="absolute inset-x-0 bottom-10 flex justify-center w-full z-20 pointer-events-none">
    <div class="bg-slate-800 text-slate-100 rounded-lg shadow-2xl p-6 w-[600px] border border-slate-700 pointer-events-auto">
      <div class="flex justify-between items-center mb-4">
        <h2 class="text-2xl font-bold">
          Инвентарь
        </h2>
        <button
          class="text-slate-400 hover:text-white transition-colors i-mdi-close text-xl"
          @click="uiStore.toggleInventory(false)"
        />
      </div>
      <div class="grid grid-cols-5 gap-4">
        <!-- Пример слотов инвентаря -->
        <div v-for="i in 15" :key="i" class="bg-slate-700 rounded p-2 aspect-square flex items-center justify-center border border-slate-600 hover:border-slate-400 cursor-pointer">
          <span v-if="i === 1" class="text-xs text-center text-slate-300">Пузырек</span>
          <span v-else-if="i === 2" class="text-xs text-center text-slate-300">Трава</span>
          <span v-else class="text-slate-500 text-xs text-center">Пусто</span>
        </div>
      </div>
    </div>
  </div>
</template>
