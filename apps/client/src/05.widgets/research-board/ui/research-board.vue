<script setup lang="ts">
import type { GridConnection, PuzzleNode } from '~/04.features/research/types'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import KitParchmentCircle from '~/01.kit/kit-parchment-circle/ui/kit-parchment-circle.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import HexCell from './hex-cell.vue'

interface Props {
  selectOnClick: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ requestSymbol: [node: PuzzleNode], requestComposite: [] }>()

const scrollStore = useResearchStore()
const uiStore = useUiStore()
const vfx = useVfx()

const viewportRef = ref<HTMLDivElement | null>(null)
const boardSize = 710
const boardScale = ref(1)
let resizeObserver: ResizeObserver | undefined

const boardStyle = computed(() => ({ width: `${boardSize}px`, transform: `translate(-50%, -50%) scale(${boardScale.value})` }))
const canChooseComposite = computed(() => scrollStore.compositeStudyEntries.length > 0)

function updateBoardScale() {
  const viewport = viewportRef.value

  if (!viewport)
    return

  const { width, height } = viewport.getBoundingClientRect()
  boardScale.value = Math.max(0, Math.min(width / boardSize, height / boardSize, 1))
}
function getLinePos(q: number, r: number) {
  const size = scrollStore.hexSize
  const x = size * Math.sqrt(3) * (q + r / 2)
  const y = size * (3 / 2) * r

  return { x, y }
}
function getConnectionPos(conn: GridConnection) {
  const start = getLinePos(conn.q1, conn.r1)
  const end = getLinePos(conn.q2, conn.r2)
  const dx = end.x - start.x
  const dy = end.y - start.y
  // Stop at the square tile edge, with a small gap around its border.
  const inset = scrollStore.hexSize * 0.62 / Math.max(Math.abs(dx), Math.abs(dy))

  return {
    x1: start.x + dx * inset,
    y1: start.y + dy * inset,
    x2: end.x - dx * inset,
    y2: end.y - dy * inset,
  }
}
function onDrop(event: DragEvent, node: PuzzleNode) {
  const symbol = event.dataTransfer?.getData('text/plain') || scrollStore.selectedTablet

  if (symbol) {
    const action = scrollStore.handleNodeDrop(symbol, node)

    if (action)
      playUiSound(action)
  }
}
function onNodeClick(node: PuzzleNode) {
  if ((props.selectOnClick || node.requiredCharacter) && !node.character && !scrollStore.isFinished) {
    emit('requestSymbol', node)

    return
  }

  const action = scrollStore.handleNodeClick(node)

  if (action) {
    playUiSound(action)

    if (action === 'place') {
      const center = getElementCenter(`[data-node-id="${node.id}"]`)

      if (center) {
        vfx.qiRipple({
          x: center.x,
          y: center.y,
          tone: 'jade',
          scale: 0.68,
        })
      }
    }
  }
}

function goToShop() {
  playUiSound('select')
  uiStore.setScreen('shop')
}

onMounted(() => {
  resizeObserver = new ResizeObserver(updateBoardScale)

  if (viewportRef.value)
    resizeObserver.observe(viewportRef.value)

  updateBoardScale()
})
onUnmounted(() => resizeObserver?.disconnect())
</script>

<template>
  <div class="board-viewport" :class="{ 'with-result': scrollStore.isFinished }">
    <slot name="above-board" />
    <div ref="viewportRef" class="board-stage">
      <div
        class="research-board-container pointer-events-auto"
        :class="{ 'is-finished': scrollStore.isFinished }"
        :style="boardStyle"
      >
        <KitParchmentCircle
          class="research-board-circle pointer-events-none inset-0 p-[3.5%] shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
          :class="{ 'is-finished-circle': scrollStore.isFinished }"
          :ring-accent-color="scrollStore.isFinished ? '#c89b4b' : '#536c5c'"
          aria-hidden="true"
        />

        <div
          v-if="scrollStore.isFinished"
          class="finished-aura pointer-events-none"
          aria-hidden="true"
        />

        <template v-if="scrollStore.activeWord">
          <!-- Grid Container -> Origin centered -->
          <div class="grid-center">
            <!-- Connections SVG -->
            <svg class="connections-svg">
              <g transform="translate(0, 0)">
                <line
                  v-for="conn in scrollStore.gridConnections"
                  :key="conn.id"
                  :x1="getConnectionPos(conn).x1"
                  :y1="getConnectionPos(conn).y1"
                  :x2="getConnectionPos(conn).x2"
                  :y2="getConnectionPos(conn).y2"
                  class="connection-line"
                />
              </g>
            </svg>

            <!-- Hex Cells -->
            <HexCell
              v-for="node in scrollStore.activeGrid"
              :key="node.id"
              :node="node"
              :hex-size="scrollStore.hexSize"
              :is-finished="scrollStore.isFinished"
              :is-selected-target="!!scrollStore.selectedTablet"
              @drop="onDrop"
              @click="onNodeClick"
            />
          </div>
        </template>

        <div v-else class="empty-state">
          <div class="yin-yang-icon">
            <span class="i-mdi-yin-yang inline-block " aria-hidden="true" />
          </div>
          <h2 class="empty-title">
            {{ scrollStore.readyScrolls.length > 0 || canChooseComposite ? 'Стол постижения' : 'Нет новых свитков для постижения' }}
          </h2>
          <p class="empty-subtitle">
            {{ scrollStore.readyScrolls.length > 0
              ? 'Разверните приобретённый свиток, чтобы соединить ключи и открыть новый рецепт.'
              : canChooseComposite
                ? 'Выберите рецепт из изученных ключей.'
                : 'Загляните к Странствующему монаху в Лавке, чтобы приобрести новые Загадочные Свитки.' }}
          </p>
          <button
            v-if="scrollStore.readyScrolls.length > 0"
            class="start-btn"
            @click="scrollStore.initGrid"
          >
            Развернуть свиток
          </button>
          <button
            v-else-if="canChooseComposite"
            class="start-btn"
            @click="emit('requestComposite')"
          >
            Выбрать составной знак
          </button>
          <button
            v-else
            class="start-btn"
            @click="goToShop"
          >
            К монаху в Лавку
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board-viewport {
  flex: 1;
  width: 100%;
  min-width: 0;
  min-height: 0;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.board-viewport.with-result {
  container-type: inline-size;
  justify-content: center;

  .board-stage {
    max-height: min(100cqw, 710px);
  }
}

.board-stage {
  box-sizing: border-box;
  flex: 1;
  width: 100%;
  min-height: 0;
  position: relative;
}

.research-board-container {
  position: absolute;
  left: 50%;
  top: 50%;
  transform-origin: center;
  flex-shrink: 0;
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  isolation: isolate;
}

@container scroll-study (min-width: 901px) {
  .research-board-container {
    user-select: none;
  }
}

.research-board-circle {
  --parchment-frame: radial-gradient(circle at 50% 45%, #46564e 0%, #2f3c35 72%, #222b27 100%);
  --parchment-surface: radial-gradient(circle at 48% 44%, #e4e9e1 0%, #cbd6c9 68%, #a9bbac 100%);
  --parchment-edge: #65796b;
  --parchment-shadow: rgb(37 55 44 / 0.32);

  position: absolute;
  border-color: #64796c;
  transition:
    box-shadow 0.45s ease,
    border-color 0.45s ease;
}

.research-board-circle.is-finished-circle {
  --parchment-edge: #9b8955;
  --parchment-shadow: rgb(62 110 78 / 0.28);

  border-color: #b79b5c;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.75),
    0 0 38px rgba(108, 198, 146, 0.28),
    0 0 18px rgba(212, 170, 92, 0.24);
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
  animation: aura-breathe 3.6s ease-in-out infinite;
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
  animation: connection-pulse 2.8s ease-in-out infinite;
}

.empty-state {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  max-width: 360px;
  padding: 0 16px;
  color: #26392e;
}

.yin-yang-icon {
  font-size: 4rem;
  opacity: 0.35;
  margin-bottom: 16px;
  animation: spin 24s linear infinite;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-size: 1.5rem;
  font-weight: 600;
  margin: 0 0 8px;
  color: #25392e;
}

.empty-subtitle {
  font-size: 0.875rem;
  line-height: 1.5;
  color: #3c5143;
  margin: 0 0 24px;
}

.start-btn {
  padding: 12px 32px;
  background: linear-gradient(180deg, #496251 0%, #304539 100%);
  color: #eef4ed;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.95rem;
  border: 1px solid #587563;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: linear-gradient(180deg, #587563 0%, #415b4a 100%);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4);
  }

  &:active {
    transform: scale(0.96);
  }
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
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

@keyframes connection-pulse {
  0%,
  100% {
    stroke-width: 3px;
    opacity: 0.92;
  }
  50% {
    stroke-width: 3.6px;
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .finished-aura,
  .is-finished .connection-line {
    animation: none;
  }
}
</style>
