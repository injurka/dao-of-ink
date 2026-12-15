<script setup lang="ts">
import type { ScrollMapNodeView, ScrollWorldEdge, ScrollWorldRegion } from '~/04.features/research/types'
import { computed } from 'vue'

interface Props {
  nodes: readonly ScrollMapNodeView[]
  edges: readonly ScrollWorldEdge[]
  regions: readonly ScrollWorldRegion[]
  sanctuaryPosition: { x: number, y: number, radius: number }
  showSanctuary: boolean
  isOverviewLod: boolean
  cameraScale: number
}

interface RenderedEdge {
  id: string
  d: string
  state: 'completed' | 'active' | 'glimpse'
  fromX: number
  fromY: number
  toX: number
  toY: number
  gradId: string
  fromRevealed: boolean
}

const props = defineProps<Props>()

const compassRings = [460, 1080, 1950, 3100, 4400]

const nodeById = computed(() => new Map(props.nodes.map(node => [node.id, node])))

const visibleRegions = computed(() => props.regions.filter(region => region.visible))

const regionBannerScale = computed(() => {
  const s = Math.max(0.1, props.cameraScale)

  return Math.max(0.85, Math.min(2.6, 0.46 / s))
})

const renderedEdges = computed<RenderedEdge[]>(() => {
  const result: RenderedEdge[] = []

  for (const edge of props.edges) {
    if (edge.state === 'hidden')
      continue

    const from = nodeById.value.get(edge.fromId)
    const to = nodeById.value.get(edge.toId)

    if (!from || !to)
      continue

    const dx = to.x - from.x
    const dy = to.y - from.y
    const dist = Math.hypot(dx, dy) || 1
    // Gentle organic S-bend perpendicular to the segment for hand-painted map feel.
    const hash = edge.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    const bendSign = hash % 2 === 0 ? 1 : -1
    const bend = Math.min(110, dist * 0.12) * bendSign
    const nx = -dy / dist
    const ny = dx / dist
    const cx = (from.x + to.x) / 2 + nx * bend
    const cy = (from.y + to.y) / 2 + ny * bend

    result.push({
      id: edge.id,
      d: `M ${from.x} ${from.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x} ${to.y}`,
      state: edge.state,
      fromX: from.x,
      fromY: from.y,
      toX: to.x,
      toY: to.y,
      gradId: `mist-trail-${edge.id}`,
      fromRevealed: from.fogState === 'revealed',
    })
  }

  return result
})

const sanctuaryPath = computed(() => {
  const origin = nodeById.value.get('scroll-ming')
  const sx = origin?.x ?? 0
  const sy = origin?.y ?? 0
  const tx = props.sanctuaryPosition.x
  const ty = props.sanctuaryPosition.y

  return `M ${sx} ${sy} Q ${(sx + tx) / 2 - 48} ${(sy + ty) / 2} ${tx} ${ty}`
})
</script>

<template>
  <svg
    class="scroll-map-paths pointer-events-none absolute left-0 top-0 overflow-visible"
    width="1"
    height="1"
    aria-hidden="true"
  >
    <defs>
      <linearGradient
        v-for="edge in renderedEdges.filter(item => item.state === 'glimpse')"
        :id="edge.gradId"
        :key="edge.gradId"
        gradientUnits="userSpaceOnUse"
        :x1="edge.fromRevealed ? edge.fromX : edge.toX"
        :y1="edge.fromRevealed ? edge.fromY : edge.toY"
        :x2="edge.fromRevealed ? edge.toX : edge.fromX"
        :y2="edge.fromRevealed ? edge.toY : edge.fromY"
      >
        <stop offset="0%" stop-color="#a8c9b0" stop-opacity="0.45" />
        <stop offset="55%" stop-color="#87a994" stop-opacity="0.22" />
        <stop offset="100%" stop-color="#6b8878" stop-opacity="0.06" />
      </linearGradient>
    </defs>

    <!-- Subtle Daoist astrolabe / cartography rings anchored at the Origin -->
    <g class="cartography-rings">
      <circle
        v-for="(radius, index) in compassRings"
        :key="radius"
        cx="0"
        cy="0"
        :r="radius"
        fill="none"
        stroke="#c9b484"
        :stroke-width="index === 0 ? 1.5 : 1"
        :stroke-dasharray="index % 2 === 0 ? '8 18' : '2 14'"
        :opacity="Math.max(0.05, 0.14 - index * 0.02)"
      />
      <line
        x1="-5400"
        y1="0"
        x2="7200"
        y2="0"
        stroke="#a6bfa9"
        stroke-width="1"
        stroke-dasharray="4 26"
        opacity="0.07"
      />
      <line
        x1="0"
        y1="-3600"
        x2="0"
        y2="3400"
        stroke="#a6bfa9"
        stroke-width="1"
        stroke-dasharray="4 26"
        opacity="0.07"
      />
    </g>

    <!-- Free Synthesis Sanctuary connector -->
    <path
      v-if="showSanctuary"
      :d="sanctuaryPath"
      fill="none"
      stroke="#d4b06a"
      stroke-width="3"
      stroke-dasharray="8 10"
      stroke-linecap="round"
      opacity="0.48"
    />

    <!-- Constellation Qi trails between scrolls -->
    <g v-for="edge in renderedEdges" :key="edge.id">
      <path
        v-if="edge.state === 'completed'"
        :d="edge.d"
        fill="none"
        stroke="#d7ae62"
        stroke-width="14"
        stroke-linecap="round"
        opacity="0.14"
      />
      <path
        v-if="edge.state === 'completed'"
        :d="edge.d"
        fill="none"
        stroke="#e6c47c"
        stroke-width="4.5"
        stroke-linecap="round"
        opacity="0.78"
      />
      <path
        v-if="edge.state === 'completed'"
        :d="edge.d"
        fill="none"
        stroke="#7ee2ab"
        stroke-width="3"
        stroke-dasharray="14 28"
        stroke-linecap="round"
        opacity="0.72"
        class="qi-trail-flow"
      />

      <path
        v-else-if="edge.state === 'active'"
        :d="edge.d"
        fill="none"
        stroke="#71b48e"
        stroke-width="4.5"
        stroke-dasharray="14 12"
        stroke-linecap="round"
        opacity="0.68"
        class="qi-trail-flow"
      />

      <path
        v-else
        :d="edge.d"
        fill="none"
        :stroke="`url(#${edge.gradId})`"
        stroke-width="3.6"
        stroke-dasharray="10 14"
        stroke-linecap="round"
      />
    </g>
  </svg>

  <!-- Regional calligraphy banners floating softly above explored regions -->
  <div
    v-for="region in visibleRegions"
    :key="region.id"
    class="pointer-events-none absolute select-none text-center transition-opacity duration-300"
    :class="cameraScale > 0.78 ? 'opacity-35' : isOverviewLod ? 'opacity-92' : 'opacity-72'"
    :style="{
      left: `${region.centerX}px`,
      top: `${region.centerY - 48}px`,
      transform: `translate(-50%, -50%) scale(${regionBannerScale})`,
    }"
    aria-hidden="true"
  >
    <div class="inline-flex items-center gap-3 rounded-full border border-[#d4be8e]/30 bg-[#141e18]/88 px-5 py-2 shadow-[0_6px_22px_rgba(0,0,0,0.42)]">
      <span lang="zh" class="text-2xl font-semibold leading-none text-[#edd59c]">{{ region.chineseNumeral }}</span>
      <span class="h-4 w-px bg-[#d4be8e]/30" />
      <span class="whitespace-nowrap text-lg font-medium tracking-[0.12em] text-[#efe6cf] uppercase">{{ region.name }}</span>
      <span class="rounded-full bg-emerald-400/15 px-2.5 py-0.5 font-mono text-sm font-semibold text-emerald-200/90">
        {{ region.completedCount }}/{{ region.totalCount }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.qi-trail-flow {
  animation: qi-flow-dash 18s linear infinite;
}

@keyframes qi-flow-dash {
  from {
    stroke-dashoffset: 340;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .qi-trail-flow {
    animation: none;
  }
}
</style>
