<script setup lang="ts">
import { useResearchStore } from '~/04.features/research/model/research.store'
import ResearchBoard from '~/05.widgets/research-board/ui/research-board.vue'
import ScrollBackground from './scroll-background.vue'

const researchStore = useResearchStore()
</script>

<template>
  <div class="w-full h-full bg-slate-950 flex relative overflow-hidden text-slate-200">
    <!-- TresJS Magic Background -->
    <div class="absolute inset-0 z-0 pointer-events-none">
      <ScrollBackground />
    </div>

    <!-- Left Sidebar (Inventory of Tablets) -->
    <div class="relative z-20 w-80 border-r border-amber-900/30 bg-black/60 backdrop-blur flex flex-col p-6 shadow-xl">
      <h2 class="text-xl  text-amber-500 mb-6 flex items-center gap-2">
        <div class="i-mdi-script-text-outline text-2xl"></div>
        Радикалы
      </h2>

      <div class="grid grid-cols-3 gap-3">
        <button
          v-for="symbol in ['火', '水', '木', '金', '土']"
          :key="symbol"
          class="aspect-square flex items-center justify-center text-2xl  rounded-lg transition-all duration-200 border-2"
          :class="researchStore.selectedTablet === symbol 
            ? 'bg-amber-600/30 border-amber-500 text-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.2)]' 
            : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:border-slate-600'"
          @click="researchStore.selectedTablet = symbol"
        >
          {{ symbol }}
        </button>
      </div>

      <div class="mt-auto space-y-4">
        <p class="text-sm text-slate-500">
          Выберите радикал в меню слева и кликните по пустой ячейке на пергаменте, чтобы нанести символ. Ваша цель - соединить узлы!
        </p>
        <button
          v-if="researchStore.activeWord"
          class="w-full py-2 bg-red-900/30 hover:bg-red-800/50 text-red-400 border border-red-900/50 rounded transition-colors"
          @click="researchStore.clearGrid"
        >
          Свернуть свиток
        </button>
      </div>
    </div>

    <!-- Center Workspace -->
    <div class="flex-grow flex flex-col items-center justify-center relative z-10">
      <div class="mb-8 text-center" v-if="researchStore.activeWord">
        <h1 class="text-4xl  text-amber-400 drop-shadow-lg mb-2">
          Постижение Свитка
        </h1>
        <p class="text-slate-400 text-lg">Соедините все якоря потоками Ци</p>
      </div>

      <ResearchBoard />
    </div>
  </div>
</template>
