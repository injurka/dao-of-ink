<script setup lang="ts">
import type { PuzzleNode } from '~/04.features/research/types'
import { useResearchStore } from '~/04.features/research/model/research.store'
import HexCell from './hex-cell.vue'

const researchStore = useResearchStore()

function getLinePos(q: number, r: number) {
  const size = researchStore.hexSize
  const x = size * Math.sqrt(3) * (q + r / 2)
  const y = size * (3 / 2) * r
  return { x, y }
}

function onDrop(event: DragEvent, node: PuzzleNode) {
  const symbol = event.dataTransfer?.getData('text/plain') || researchStore.selectedTablet
  if (symbol) {
    researchStore.handleNodeDrop(symbol, node)
  }
}
</script>

<template>
  <div class="relative w-[600px] h-[600px] flex items-center justify-center select-none overflow-hidden rounded-xl border-4 border-amber-900/50 bg-[#e4d5b7] shadow-2xl">
    <!-- Parchment Texture & Vignette -->
    <div class="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/rice-paper-2.png')] opacity-80 pointer-events-none z-0" />
    <div class="absolute inset-0 bg-radial-gradient from-transparent via-amber-900/10 to-amber-900/60 pointer-events-none z-0" />

    <template v-if="researchStore.activeWord">
      <!-- Grid Container -> Origin at center (50%, 50%) -->
      <div class="absolute top-1/2 left-1/2 w-0 h-0 z-10">
        <!-- Connections SVG -->
        <svg class="absolute inset-0 overflow-visible pointer-events-none z-0" style="width: 1px; height: 1px;">
          <g transform="translate(0, 0)">
            <line
              v-for="conn in researchStore.gridConnections"
              :key="conn.id"
              :x1="getLinePos(conn.q1, conn.r1).x"
              :y1="getLinePos(conn.q1, conn.r1).y"
              :x2="getLinePos(conn.q2, conn.r2).x"
              :y2="getLinePos(conn.q2, conn.r2).y"
              class="stroke-amber-500"
              stroke-width="5"
              stroke-linecap="round"
              style="filter: drop-shadow(0 0 6px #f59e0b); animation: pulse-line 1.5s infinite alternate;"
            />
          </g>
        </svg>

        <!-- Hex Cells -->
        <HexCell
          v-for="node in researchStore.activeGrid"
          :key="node.id"
          :node="node"
          :hex-size="researchStore.hexSize"
          :is-finished="researchStore.isFinished"
          :is-selected-target="!!researchStore.selectedTablet"
          @drop="onDrop"
          @click="researchStore.handleNodeClick"
        />
      </div>
    </template>

    <div v-else class="z-10 flex flex-col items-center justify-center text-amber-900/80 text-center max-w-sm px-4">
      <div class="i-mdi-yin-yang text-6xl opacity-30 mb-4 animate-spin-slow" />
      <h2 class="text-2xl  mb-2 text-amber-900 drop-shadow-sm">
        Магический стол пустует
      </h2>
      <p class="text-amber-900/80 text-sm">
        Нажмите "Развернуть свиток" чтобы открыть сетку и начать исследование тайных символов.
      </p>
      <button
        class="mt-6 px-8 py-3 bg-gradient-to-b from-amber-700 to-amber-900 hover:from-amber-600 hover:to-amber-800 text-amber-100 rounded shadow-[0_4px_10px_rgba(0,0,0,0.3)] transition-all font-medium border border-amber-600 active:scale-95"
        @click="researchStore.initGrid"
      >
        Развернуть свиток
      </button>
    </div>
  </div>
</template>

<style scoped>
.bg-radial-gradient {
  background: radial-gradient(circle at center, var(--un-gradient-stops));
}
.animate-spin-slow {
  animation: spin 20s linear infinite;
}
@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}
@keyframes pulse-line {
  0% {
    stroke-width: 4;
    opacity: 0.7;
  }
  100% {
    stroke-width: 6;
    opacity: 1;
    filter: drop-shadow(0 0 10px #f59e0b);
  }
}
</style>
