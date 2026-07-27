<script setup lang="ts">
import { useUiStore } from '~/02.shared/stores/ui.store'

const uiStore = useUiStore()
</script>

<template>
  <div class="absolute inset-y-0 left-10 flex flex-col justify-center h-full z-20 pointer-events-none">
    <div class="bg-slate-900 text-slate-100 rounded-lg shadow-2xl p-6 w-[400px] border border-slate-700 pointer-events-auto">
      <div class="flex justify-between items-center mb-6">
        <h2 class="text-2xl font-bold text-emerald-400">
          Алхимия
        </h2>
        <button
          class="text-slate-400 hover:text-white transition-colors i-mdi-close text-xl"
          @click="uiStore.toggleCrafting(false)"
        />
      </div>

      <div class="flex flex-col gap-6">
        <div class="bg-slate-800 p-4 rounded border border-slate-700">
          <h3 class="font-semibold mb-2">
            Рецепт: Малое зелье
          </h3>
          <ul class="text-sm text-slate-400 space-y-1">
            <li>- Пузырек с водой</li>
            <li>- Целебная трава</li>
          </ul>
        </div>

        <div class="flex justify-center">
          <button class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-8 rounded-full shadow-lg hover:shadow-emerald-500/20 transition-all">
            Скрафтить
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
