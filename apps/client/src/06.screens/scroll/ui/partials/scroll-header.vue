<script setup lang="ts">
import { useResearchStore } from '~/04.features/research/model/research.store'

const emit = defineEmits<{
  (e: 'open-scrolls'): void
}>()

const researchStore = useResearchStore()
</script>

<template>
  <div v-if="researchStore.activeWord" class="mb-6 text-center">
    <div class="flex items-center justify-center gap-3 mb-1">
      <h1 class="text-3xl text-amber-400 drop-shadow-lg font-medium">
        {{ researchStore.activeWord }}
      </h1>
      <button
        class="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 text-xs transition-all flex items-center gap-1 shadow-sm active:scale-95"
        @click="emit('open-scrolls')"
      >
        <div class="i-mdi-swap-horizontal text-sm" />
        Выбрать свиток
      </button>
    </div>
    <p class="text-slate-400 text-sm">
      Соедините все доступные узлы потоками Ци для постижения
    </p>
  </div>
</template>
