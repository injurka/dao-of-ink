<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { GridConnection, PuzzleNode } from '~/04.features/research/types'
import { computed } from 'vue'
import KitParchmentCircle from '~/01.kit/kit-parchment-circle/ui/kit-parchment-circle.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'
import HexCell from '~/05.widgets/research-board/ui/hex-cell.vue'
import { getHexConnectionSegment } from '../lib/hex-geometry'

interface Props {
  position: { x: number, y: number, radius: number }
  isSelected: boolean
  isActive: boolean
  targetCharacter: CharacterData | null
  activeGrid: readonly PuzzleNode[]
  activeConnections: readonly GridConnection[]
  activeHexSize: number
  activeBoardRadius: number
  isFinished: boolean
  hasSelectedTablet: boolean
  compositeCount: number
}

const props = defineProps<Props>()

const emit = defineEmits<{
  select: []
  requestComposite: []
  nodeClick: [node: PuzzleNode]
  nodeDrop: [event: DragEvent, node: PuzzleNode]
}>()

const innerGridScale = computed(() => props.activeBoardRadius >= 5 ? 0.88 : 1)

function handleDiscClick(event: MouseEvent) {
  const target = event.target instanceof Element ? event.target : null

  if (target?.closest('[data-node-id]'))
    return

  emit('select')
}
</script>

<template>
  <article
    class="sanctuary-island absolute -translate-x-1/2 -translate-y-1/2 select-none"
    :style="{
      left: `${position.x}px`,
      top: `${position.y}px`,
      width: `${position.radius * 2}px`,
    }"
  >
    <!-- Completion badge for composite sign -->
    <div
      v-if="isActive && isFinished && targetCharacter"
      class="pointer-events-auto absolute -top-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap"
    >
      <div class="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/45 bg-[#18261e]/95 px-3 py-1 text-xs shadow-lg">
        <span class="i-mdi-check-decagram text-sm text-emerald-300" aria-hidden="true" />
        <span class="font-semibold tracking-[0.06em] text-emerald-100 uppercase">Знак собран</span>
        <span lang="zh" class="text-sm font-bold text-amber-100">{{ targetCharacter.char }}</span>
        <span class="text-amber-200/85">{{ formatPinyin(targetCharacter.pinyin) }}</span>
      </div>
      <DictionaryLink
        :character-id="targetCharacter.id"
        class="border-emerald-200/30 bg-[#18261e]/92 text-emerald-100 hover:border-amber-200/50"
      />
    </div>

    <div
      class="sanctuary-disc relative flex aspect-square w-full cursor-pointer items-center justify-center"
      :class="{ 'is-finished': isActive && isFinished }"
      @click="handleDiscClick"
    >
      <div
        v-if="isSelected || isActive"
        class="pointer-events-none absolute -inset-2.5 rounded-full border-2 border-amber-300/55 shadow-[0_0_38px_rgba(225,180,88,0.28)]"
        aria-hidden="true"
      />

      <KitParchmentCircle
        class="sanctuary-parchment pointer-events-none inset-0 p-[3.5%] shadow-[0_10px_38px_rgba(0,0,0,0.52)]"
        :class="{ 'research-board-circle': isActive }"
        :ring-accent-color="isActive && isFinished ? '#c89b4b' : '#b28d4f'"
        aria-hidden="true"
      />

      <template v-if="isActive && activeGrid.length > 0">
        <div
          class="grid-center"
          :style="innerGridScale !== 1 ? { transform: `scale(${innerGridScale})` } : undefined"
        >
          <svg class="connections-svg" aria-hidden="true">
            <line
              v-for="conn in activeConnections"
              :key="conn.id"
              :x1="getHexConnectionSegment(conn, activeHexSize).x1"
              :y1="getHexConnectionSegment(conn, activeHexSize).y1"
              :x2="getHexConnectionSegment(conn, activeHexSize).x2"
              :y2="getHexConnectionSegment(conn, activeHexSize).y2"
              class="connection-line"
            />
          </svg>

          <HexCell
            v-for="cell in activeGrid"
            :key="cell.id"
            :node="cell"
            :hex-size="activeHexSize"
            :is-finished="isFinished"
            :is-selected-target="hasSelectedTablet"
            :active-board="isActive && !isFinished"
            @drop="(event, targetCell) => emit('nodeDrop', event, targetCell)"
            @click="targetCell => emit('nodeClick', targetCell)"
          />
        </div>
      </template>

      <div v-else class="relative z-10 flex max-w-68 flex-col items-center px-6 text-center text-[#2c3a30]">
        <span class="i-mdi-yin-yang mb-3 text-5xl text-[#6e5a36]/55" aria-hidden="true" />
        <h3 class="m-0 text-xl font-semibold text-[#2d382b]">
          Алтарь синтеза
        </h3>
        <p class="mt-2 mb-5 text-xs leading-relaxed text-[#425245]">
          Пустой свиток для свободной сборки составных знаков из открытых ключей ({{ compositeCount }}).
        </p>
        <button
          type="button"
          class="rounded-xl border border-[#8e6d39] bg-linear-to-b from-[#4f6452] to-[#344639] px-5 py-2.5 text-sm font-semibold text-[#f3ecdc] shadow-md transition-transform hover:brightness-110 active:scale-95"
          @click.stop="emit('requestComposite')"
        >
          Выбрать составной знак
        </button>
      </div>
    </div>

    <button
      type="button"
      class="mx-auto mt-3.5 flex items-center gap-2 rounded-xl border border-amber-300/35 bg-[#1b221a]/90 px-3.5 py-1.5 text-sm font-medium text-amber-100 shadow-lg backdrop-blur-sm transition-colors hover:border-amber-200/65"
      @click="emit('requestComposite')"
    >
      <span class="i-mdi-auto-fix text-base text-amber-300" aria-hidden="true" />
      <span>{{ isActive && targetCharacter ? `Синтез: ${targetCharacter.char}` : 'Алтарь составных знаков' }}</span>
    </button>
  </article>
</template>

<style scoped>
.sanctuary-parchment {
  --parchment-frame: radial-gradient(circle at 50% 45%, #554837 0%, #372d21 72%, #231c15 100%);
  --parchment-surface: radial-gradient(circle at 48% 44%, #efe8d8 0%, #d8d3bf 68%, #b9bcac 100%);
  --parchment-edge: #8d764c;
  --parchment-shadow: rgb(64 52 30 / 0.3);

  position: absolute;
  border-color: #a68854;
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
}

.is-finished .connection-line {
  stroke: #3f845e;
  opacity: 0.96;
  filter: drop-shadow(0 0 5px rgba(90, 180, 132, 0.55));
}
</style>
