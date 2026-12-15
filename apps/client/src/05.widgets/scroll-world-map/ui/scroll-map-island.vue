<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { GridConnection, PuzzleNode, ScrollMapNodeView } from '~/04.features/research/types'
import { allCharacters } from '@dao-of-ink/data'
import { FIRST_SCROLL_COMPLETION_REPUTATION } from '@dao-of-ink/domain'
import { computed } from 'vue'
import KitParchmentCircle from '~/01.kit/kit-parchment-circle/ui/kit-parchment-circle.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'
import HexCell from '~/05.widgets/research-board/ui/hex-cell.vue'
import { getHexCenter, getHexConnectionSegment } from '../lib/hex-geometry'

interface Props {
  node: ScrollMapNodeView
  isOverviewLod: boolean
  activeGrid: readonly PuzzleNode[]
  activeConnections: readonly GridConnection[]
  activeHexSize: number
  activeBoardRadius: number
  isFinished: boolean
  isJustCompleted: boolean
  lastCompletionWasFirstTime: boolean
  connectedDistinctCount: number
  hasSelectedTablet: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  select: [nodeId: string]
  nodeClick: [node: PuzzleNode]
  nodeDrop: [event: DragEvent, node: PuzzleNode]
  openDictionary: [characterId: string]
}>()

const characterById = new Map(allCharacters.map(item => [item.id, item]))

const isCompleted = computed(() => props.node.status === 'completed' || (props.node.isActive && props.isFinished))
const isActiveInteractive = computed(() => props.node.isActive && !props.isFinished)
const isMissingComponents = computed(() => props.node.status === 'missing-components')

const displayedNodes = computed<readonly PuzzleNode[]>(() => {
  if (props.node.isActive && props.activeGrid.length > 0)
    return props.activeGrid

  if (isCompleted.value && props.node.solution)
    return props.node.solution.nodes

  if (props.node.status === 'ready' && props.node.previewBoard)
    return props.node.previewBoard.nodes

  return []
})

const displayedConnections = computed<readonly GridConnection[]>(() => {
  if (props.node.isActive)
    return props.activeConnections

  if (isCompleted.value && props.node.solution)
    return props.node.solution.connections

  return []
})

const displayedHexSize = computed(() => {
  if (props.node.isActive)
    return props.activeHexSize

  if (isCompleted.value && props.node.solution)
    return props.node.solution.hexSize

  if (props.node.previewBoard)
    return props.node.previewBoard.hexSize

  return 38
})

const displayedRadius = computed(() => {
  if (props.node.isActive)
    return props.activeBoardRadius

  if (isCompleted.value && props.node.solution)
    return props.node.solution.radius

  if (props.node.previewBoard)
    return props.node.previewBoard.radius

  return 3
})

const innerGridScale = computed(() => displayedRadius.value >= 5 ? 0.88 : 1)

const showFullHexBoard = computed(() => {
  if (isMissingComponents.value)
    return false

  if (isActiveInteractive.value)
    return true

  if (props.isOverviewLod)
    return false

  return displayedNodes.value.length > 0
})

const ringAccentColor = computed(() => {
  if (isCompleted.value)
    return '#c89b4b'

  if (isMissingComponents.value)
    return '#9a7a48'

  if (props.node.isActive || props.node.isSelected)
    return '#6ca882'

  return '#536c5c'
})

const requiredComponents = computed<CharacterData[]>(() => props.node.target.components
  .map(id => characterById.get(id))
  .filter((item): item is CharacterData => Boolean(item)))

const lodConstellationLines = computed(() => {
  if (!isCompleted.value || !props.node.solution)
    return []

  const size = props.node.solution.hexSize
  const scale = 0.78

  return props.node.solution.connections.map((conn) => {
    const seg = getHexConnectionSegment(conn, size, 0.2)

    return {
      id: conn.id,
      x1: seg.x1 * scale,
      y1: seg.y1 * scale,
      x2: seg.x2 * scale,
      y2: seg.y2 * scale,
    }
  })
})

const lodConstellationDots = computed(() => {
  if (!isCompleted.value || !props.node.solution)
    return []

  const size = props.node.solution.hexSize
  const scale = 0.78

  return props.node.solution.nodes
    .filter(item => item.character)
    .map((item) => {
      const pos = getHexCenter(item.q, item.r, size)

      return {
        id: item.id,
        x: pos.x * scale,
        y: pos.y * scale,
        isTarget: item.type === 'target',
      }
    })
})

function handleIslandClick(event: MouseEvent) {
  const target = event.target instanceof Element ? event.target : null

  if (target?.closest('[data-node-id]'))
    return

  emit('select', props.node.id)
}
</script>

<template>
  <article
    class="scroll-island absolute -translate-x-1/2 -translate-y-1/2 select-none"
    :data-scroll-id="node.scrollId"
    :class="{
      'is-active': node.isActive,
      'is-selected': node.isSelected,
      'is-completed': isCompleted,
      'is-ready': node.status === 'ready',
      'is-missing': isMissingComponents,
      'is-overview': isOverviewLod && !isActiveInteractive,
    }"
    :style="{
      left: `${node.x}px`,
      top: `${node.y}px`,
      width: `${node.radius * 2}px`,
    }"
  >
    <!-- Floating top status / progress / mastery badge -->
    <div class="pointer-events-none absolute -top-12 left-1/2 z-30 flex -translate-x-1/2 items-center justify-center whitespace-nowrap">
      <Transition name="island-badge">
        <div
          v-if="isJustCompleted"
          role="status"
          aria-live="polite"
          class="pointer-events-auto flex items-center gap-2"
        >
          <div class="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/45 bg-[#18261e]/95 px-3 py-1 text-xs shadow-[0_0_24px_rgba(92,184,132,0.28)] backdrop-blur-sm">
            <span class="i-mdi-check-decagram text-sm text-emerald-300" aria-hidden="true" />
            <span class="font-semibold tracking-[0.06em] text-emerald-100 uppercase">Свиток постигнут</span>
            <span
              v-if="lastCompletionWasFirstTime"
              class="rounded-full bg-amber-300/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
            >
              +{{ FIRST_SCROLL_COMPLETION_REPUTATION }} Дао
            </span>
          </div>
          <DictionaryLink
            :character-id="node.target.id"
            class="border-emerald-200/30 bg-[#18261e]/92 text-emerald-100 hover:border-amber-200/50 hover:bg-emerald-300/18 hover:text-amber-100"
          />
        </div>
        <div
          v-else-if="isActiveInteractive && node.scroll.studyUnlock"
          role="status"
          class="rounded-full border border-amber-200/25 bg-[#1a221c]/90 px-3 py-1 text-xs text-amber-100 shadow-lg backdrop-blur-sm"
        >
          Разных знаков в цепочке: <strong class="text-emerald-300">{{ connectedDistinctCount }}/{{ node.scroll.studyUnlock.minDistinctTablets }}</strong>
        </div>
        <div
          v-else-if="isActiveInteractive"
          class="rounded-full border border-amber-200/20 bg-[#1a221c]/88 px-3 py-1 text-[11px] text-amber-100/90 shadow-md backdrop-blur-sm"
        >
          {{ activeGrid.some(item => item.requiredCharacter)
            ? 'Положите ключи слева и справа от знака'
            : 'Соедините ключи с центром потоками Ци' }}
        </div>
      </Transition>
    </div>

    <!-- Main circular scroll canvas -->
    <div
      class="island-disc relative aspect-square w-full cursor-pointer transition-transform duration-300"
      :class="{ 'is-finished': isCompleted }"
      @click="handleIslandClick($event)"
    >
      <!-- Ready invitation halo -->
      <div
        v-if="node.status === 'ready' && !isCompleted"
        class="ready-beacon pointer-events-none absolute -inset-3 rounded-full"
        aria-hidden="true"
      />

      <!-- Selected focus ring -->
      <div
        v-if="node.isSelected"
        class="selected-halo pointer-events-none absolute -inset-2.5 rounded-full border-2 border-amber-200/55 shadow-[0_0_38px_rgba(240,198,108,0.28)]"
        aria-hidden="true"
      />

      <KitParchmentCircle
        class="island-parchment pointer-events-none inset-0 p-[3.5%] shadow-[0_10px_38px_rgba(0,0,0,0.52)]"
        :class="{
          'research-board-circle': node.isActive,
          'is-finished-circle': isCompleted,
          'is-missing-circle': isMissingComponents,
        }"
        :ring-accent-color="ringAccentColor"
        aria-hidden="true"
      />

      <div
        v-if="isCompleted && !isOverviewLod"
        class="finished-aura pointer-events-none"
        aria-hidden="true"
      />

      <!-- MODE 1: Full Hex Board (Active puzzle, Saved completed board, or Ready preview) -->
      <div
        v-if="showFullHexBoard"
        class="grid-center"
        :class="{ 'opacity-82': node.status === 'ready' && !node.isActive }"
        :style="innerGridScale !== 1 ? { transform: `scale(${innerGridScale})` } : undefined"
      >
        <svg class="connections-svg" aria-hidden="true">
          <line
            v-for="conn in displayedConnections"
            :key="conn.id"
            :x1="getHexConnectionSegment(conn, displayedHexSize).x1"
            :y1="getHexConnectionSegment(conn, displayedHexSize).y1"
            :x2="getHexConnectionSegment(conn, displayedHexSize).x2"
            :y2="getHexConnectionSegment(conn, displayedHexSize).y2"
            class="connection-line"
          />
        </svg>

        <HexCell
          v-for="cell in displayedNodes"
          :key="cell.id"
          :node="cell"
          :hex-size="displayedHexSize"
          :is-finished="isCompleted"
          :is-selected-target="hasSelectedTablet"
          :active-board="isActiveInteractive"
          @drop="(event, targetCell) => emit('nodeDrop', event, targetCell)"
          @click="targetCell => emit('nodeClick', targetCell)"
        />
      </div>

      <!-- MODE 2: Missing components (out of fog, awaiting keys; zoomed-in view) -->
      <div
        v-else-if="isMissingComponents && !isOverviewLod"
        class="relative z-10 flex h-full w-full flex-col items-center justify-center px-10 text-center"
      >
        <span lang="zh" class="text-7xl leading-none font-semibold text-[#3b4b3e]/65">{{ node.target.char }}</span>
        <span class="mt-3 rounded-full border border-[#7c6a47]/45 bg-[#dfd7c3]/80 px-3 py-1 text-xs font-medium text-[#4a3c24]">
          Нужны ключи
        </span>
        <div class="mt-3 flex flex-wrap justify-center gap-2">
          <button
            v-for="comp in requiredComponents"
            :key="comp.id"
            type="button"
            class="rounded-lg border border-[#76603b]/45 bg-[#f2e8cf]/90 px-2.5 py-1 font-mono text-base font-semibold text-[#3f2c15] shadow-xs transition-transform hover:scale-105 hover:border-[#9e7736]"
            @click.stop="emit('openDictionary', comp.id)"
          >
            {{ comp.char }}
          </button>
        </div>
      </div>

      <!-- MODE 3: Overview LOD Medallion (clean, crisp & ultra-fast when zoomed far out) -->
      <div
        v-else
        class="relative z-10 flex h-full w-full flex-col items-center justify-center"
      >
        <svg
          v-if="lodConstellationLines.length > 0"
          class="pointer-events-none absolute left-1/2 top-1/2 overflow-visible"
          width="1"
          height="1"
          aria-hidden="true"
        >
          <line
            v-for="seg in lodConstellationLines"
            :key="seg.id"
            :x1="seg.x1"
            :y1="seg.y1"
            :x2="seg.x2"
            :y2="seg.y2"
            stroke="#3a855c"
            stroke-width="11"
            stroke-linecap="round"
            opacity="0.34"
          />
          <circle
            v-for="dot in lodConstellationDots"
            :key="dot.id"
            :cx="dot.x"
            :cy="dot.y"
            :r="dot.isTarget ? 22 : 14"
            :fill="dot.isTarget ? '#c69340' : '#4a8b66'"
            opacity="0.34"
          />
        </svg>

        <span
          lang="zh"
          class="relative z-10 font-semibold leading-none drop-shadow-[0_3px_10px_rgba(255,250,235,0.5)]"
          :class="[
            node.radius <= 240 ? 'text-[8.5rem]' : 'text-[11rem]',
            isCompleted ? 'text-[#4e2a14]' : isMissingComponents ? 'text-[#475449]/80' : 'text-[#283e30]',
          ]"
        >
          {{ node.target.char }}
        </span>

        <!-- Corner mastery / ready / key-lock seal visible even at 12% overview zoom -->
        <span
          v-if="isCompleted"
          class="absolute right-8 top-8 z-20 grid size-16 place-items-center rounded-full border-4 border-[#d6b368] bg-[#1e3528] text-emerald-300 shadow-lg"
          aria-hidden="true"
        >
          <span class="i-mdi-check-bold text-3xl" />
        </span>
        <span
          v-else-if="node.status === 'ready'"
          class="absolute right-8 top-8 z-20 grid size-16 place-items-center rounded-full border-4 border-emerald-300/75 bg-[#1b3025] text-amber-200 shadow-lg"
          aria-hidden="true"
        >
          <span class="i-mdi-sparkles text-3xl" />
        </span>
        <span
          v-else-if="isMissingComponents"
          class="absolute right-8 top-8 z-20 grid size-16 place-items-center rounded-full border-4 border-[#b89b62]/75 bg-[#2a271f] text-amber-200/90 shadow-lg"
          aria-hidden="true"
        >
          <span class="i-mdi-key-variant text-3xl" />
        </span>
      </div>

      <!-- Ready click-to-activate cue when zoomed in on an inactive ready scroll -->
      <div
        v-if="showFullHexBoard && node.status === 'ready' && !node.isActive"
        class="pointer-events-none absolute inset-x-0 bottom-7 z-20 flex justify-center"
      >
        <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/45 bg-[#1c2e24]/90 px-3.5 py-1 text-xs font-medium text-emerald-100 shadow-lg backdrop-blur-xs">
          <span class="i-mdi-cursor-default-click-outline text-sm text-amber-300" aria-hidden="true" />
          Нажмите, чтобы постичь
        </span>
      </div>

      <!-- Fog-parting animation overlay for newly unveiled scrolls -->
      <div
        v-if="node.isNewlyRevealed"
        class="fog-parting-overlay pointer-events-none absolute -inset-12 z-30 rounded-full"
        aria-hidden="true"
      />
    </div>

    <!-- Crisp calligraphic nameplate below the scroll island -->
    <button
      type="button"
      class="mx-auto flex max-w-full items-center gap-2 rounded-xl border text-left shadow-lg transition-colors"
      :class="[
        isOverviewLod && !isActiveInteractive ? 'mt-4 px-5 py-2.5' : 'mt-3.5 px-3.5 py-1.5',
        isCompleted
          ? 'border-[#cfa862]/45 bg-[#192119]/94 text-[#f5e7c2] hover:border-amber-200/70'
          : node.isActive || node.isSelected
            ? 'border-emerald-300/45 bg-[#17241d]/95 text-amber-50'
            : 'border-white/14 bg-[#161f1a]/92 text-stone-200 hover:border-amber-200/35',
      ]"
      @click="emit('select', node.id)"
    >
      <span
        lang="zh"
        class="font-semibold leading-none text-amber-200"
        :class="isOverviewLod && !isActiveInteractive ? 'text-2xl' : 'text-lg'"
      >{{ node.target.char }}</span>
      <span
        class="min-w-0 truncate font-medium"
        :class="isOverviewLod && !isActiveInteractive ? 'text-2xl' : 'text-sm'"
      >{{ node.scroll.title }}</span>
      <span
        v-if="!isOverviewLod || isActiveInteractive"
        class="shrink-0 font-mono text-xs text-amber-300/80"
        lang="zh-Latn-pinyin"
      >{{ formatPinyin(node.target.pinyin) }}</span>
      <span
        v-if="isCompleted"
        class="i-mdi-check-circle shrink-0 text-emerald-400"
        :class="isOverviewLod && !isActiveInteractive ? 'text-2xl' : 'text-sm'"
        aria-hidden="true"
      />
      <span
        v-else-if="node.status === 'ready'"
        class="shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]"
        :class="isOverviewLod && !isActiveInteractive ? 'size-4' : 'size-2'"
        aria-hidden="true"
      />
    </button>
  </article>
</template>

<style scoped>
.island-disc {
  display: flex;
  align-items: center;
  justify-content: center;
}

.scroll-island:not(.is-active):not(.is-selected) :deep(.parchment-ring),
.is-overview :deep(.parchment-ring) {
  animation: none;
}

.scroll-island:not(.is-active):not(.is-selected) .finished-aura {
  animation: none;
}

.island-parchment {
  --parchment-frame: radial-gradient(circle at 50% 45%, #46564e 0%, #2f3c35 72%, #222b27 100%);
  --parchment-surface: radial-gradient(circle at 48% 44%, #e4e9e1 0%, #cbd6c9 68%, #a9bbac 100%);
  --parchment-edge: #65796b;
  --parchment-shadow: rgb(37 55 44 / 0.32);

  position: absolute;
  border-color: #64796c;
  transition:
    box-shadow 0.4s ease,
    border-color 0.4s ease;
}

.island-parchment.is-finished-circle {
  --parchment-surface: radial-gradient(circle at 48% 44%, #edece0 0%, #d8dfcf 68%, #bac8b4 100%);
  --parchment-edge: #a38d57;
  --parchment-shadow: rgb(62 110 78 / 0.28);

  border-color: #c2a25d;
  box-shadow:
    0 10px 38px rgba(0, 0, 0, 0.52),
    0 0 36px rgba(108, 198, 146, 0.24),
    0 0 20px rgba(214, 174, 94, 0.22);
}

.island-parchment.is-missing-circle {
  --parchment-surface: radial-gradient(circle at 48% 44%, #dcded5 0%, #bec8be 68%, #9cad9f 100%);
  border-color: #847858;
  opacity: 0.9;
}

.ready-beacon {
  background: radial-gradient(circle, rgba(114, 212, 158, 0.22) 0%, rgba(114, 212, 158, 0.06) 56%, transparent 74%);
  animation: beacon-pulse 3.2s ease-in-out infinite;
}

.finished-aura {
  position: absolute;
  inset: 7%;
  border-radius: 9999px;
  background: radial-gradient(
    circle at 50% 50%,
    rgba(220, 186, 108, 0.16) 0%,
    rgba(96, 175, 130, 0.12) 48%,
    transparent 74%
  );
  z-index: 5;
  animation: aura-breathe 3.8s ease-in-out infinite;
}

.grid-center {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  z-index: 10;
}

.connections-svg {
  position: absolute;
  inset: 0;
  overflow: visible;
  pointer-events: none;
  z-index: 0;
  width: 1px;
  height: 1px;
}

.connection-line {
  stroke: #4d6c58;
  stroke-width: 3px;
  stroke-linecap: round;
  opacity: 0.85;
  transition:
    stroke 0.35s ease,
    filter 0.35s ease;
}

.is-finished .connection-line {
  stroke: #3f845e;
  opacity: 0.96;
  filter: drop-shadow(0 0 5px rgba(90, 180, 132, 0.55));
}

.fog-parting-overlay {
  background: radial-gradient(
    circle at 50% 50%,
    rgba(196, 214, 198, 0.45) 0%,
    rgba(104, 134, 114, 0.28) 38%,
    rgba(52, 74, 60, 0.12) 56%,
    transparent 70%
  );
  animation: fog-part-reveal 1.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.island-badge-enter-active,
.island-badge-leave-active {
  transition:
    opacity 0.24s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.island-badge-enter-from,
.island-badge-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.95);
}

@keyframes beacon-pulse {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.985);
  }
  50% {
    opacity: 1;
    transform: scale(1.025);
  }
}

@keyframes aura-breathe {
  0%,
  100% {
    opacity: 0.72;
    transform: scale(0.99);
  }
  50% {
    opacity: 1;
    transform: scale(1.015);
  }
}

@keyframes fog-part-reveal {
  0% {
    opacity: 0.95;
    transform: scale(0.75);
  }
  45% {
    opacity: 0.65;
    transform: scale(1.18);
  }
  100% {
    opacity: 0;
    transform: scale(1.65);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ready-beacon,
  .finished-aura,
  .fog-parting-overlay {
    animation: none;
  }

  .fog-parting-overlay {
    opacity: 0;
  }
}
</style>
