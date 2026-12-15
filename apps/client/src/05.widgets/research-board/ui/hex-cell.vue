<script setup lang="ts">
import type { PuzzleNode } from '~/04.features/research/types'
import { computed, ref } from 'vue'
import { useResearchStore } from '~/04.features/research/model/research.store'

interface Props {
  node: PuzzleNode
  hexSize: number
  isFinished: boolean
  isSelectedTarget: boolean
  activeBoard?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  activeBoard: true,
})
const emit = defineEmits<{
  (e: 'click', node: PuzzleNode): void
  (e: 'drop', event: DragEvent, node: PuzzleNode): void
}>()

const scrollStore = useResearchStore()

const isDragOver = ref(false)

const isInteractive = computed(() => props.activeBoard && props.node.type === 'empty' && !props.isFinished)
const width = computed(() => props.hexSize * Math.sqrt(3))
const height = computed(() => props.hexSize * 2)
const xOffset = computed(() => props.hexSize * Math.sqrt(3) * (props.node.q + props.node.r / 2))
const yOffset = computed(() => props.hexSize * (3 / 2) * props.node.r)

function handleClick() {
  if (isInteractive.value)
    emit('click', props.node)
}
function getCharFontSize(symbol?: string) {
  if (!symbol)
    return `${props.hexSize * 0.76}px`

  if (symbol.length === 2)
    return `${props.hexSize * 0.52}px`

  if (symbol.length >= 3)
    return `${props.hexSize * 0.36}px`

  return `${props.hexSize * 0.76}px`
}
function handleDrop(event: DragEvent) {
  isDragOver.value = false
  emit('drop', event, props.node)
}
function handleDragOver(event: DragEvent) {
  if (props.node.type === 'empty' && !props.isFinished) {
    event.preventDefault()

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy'
    }

    isDragOver.value = true
  }
}
function handleDragLeave() {
  isDragOver.value = false
}
</script>

<template>
  <div
    class="hex-cell"
    :data-node-id="activeBoard ? node.id : undefined"
    :data-no-pan="isInteractive ? 'true' : undefined"
    :class="[
      `cell-${node.type}`,
      {
        'filled': !!node.character,
        'component-slot': !!node.requiredCharacter,
        'finished-cell': isFinished && (node.type === 'anchor' || node.type === 'target' || !!node.character),
        'dimmed-cell': isFinished && node.type === 'empty' && !node.character,
        'interactive': isInteractive,
        'selected-target': isInteractive && isSelectedTarget,
        'drag-over-cell': isInteractive && (isDragOver || scrollStore.hoveredNodeId === node.id),
      },
    ]"
    :style="{
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(calc(${xOffset}px - 50%), calc(${yOffset}px - 50%))`,
    }"
    :role="isInteractive ? 'button' : undefined"
    :tabindex="isInteractive ? 0 : undefined"
    :aria-label="node.character || (node.requiredCharacter ? (node.q < 0 ? 'Левая ячейка' : 'Правая ячейка') : 'Пустая ячейка')"
    @dragover="handleDragOver"
    @dragenter.prevent="isDragOver = true"
    @dragleave="handleDragLeave"
    @drop.prevent="handleDrop"
    @keydown.enter.self.prevent="handleClick"
    @keydown.space.self.prevent="handleClick"
    @click="handleClick"
  >
    <div class="hex-cell-inner">
      <div class="cell-surface" />
      <span v-if="node.requiredCharacter && !node.character" class="pointer-events-none relative text-lg text-[#45634d]" aria-hidden="true">+</span>

      <Transition name="placement">
        <span
          v-if="node.character"
          :key="node.character"
          class="hex-char"
          :style="{ fontSize: getCharFontSize(node.character) }"
        >
          {{ node.character }}
        </span>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.hex-cell {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
  outline: none;

  &.interactive {
    cursor: pointer;
  }
}

@container scroll-study (min-width: 901px) {
  .hex-cell {
    user-select: none;
  }
}

.hex-cell-inner {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cell-surface {
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  background: #a0b2a2;
  border: 1px solid #6a8271;
  pointer-events: none;
  transition:
    width 0.16s ease-out,
    height 0.16s ease-out,
    border-radius 0.16s ease-out,
    background 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.16s ease-out;
}

.hex-char {
  position: relative;
  color: #293d30;
  font-family: 'Maple Mono CN', monospace;
  font-weight: 500;
  text-align: center;
  line-height: 1.15;
  pointer-events: none;
}

.component-slot:not(.filled) .cell-surface {
  width: 66%;
  height: 57%;
  border: 1.5px dashed #567661;
  border-radius: 7px;
  background: #e9f1e4;
}

.filled .cell-surface {
  width: 66%;
  height: 57%;
  border-radius: 7px;
  background: #eef3ec;
  border-color: #819b88;
  box-shadow: 0 2px 4px rgba(34, 58, 44, 0.16);
}

.cell-anchor {
  .cell-surface {
    background: #d7e5d9;
    border-color: #567661;
    box-shadow:
      0 2px 4px rgba(34, 58, 44, 0.18),
      inset 0 3px #567661;
  }

  .hex-char {
    color: #2b4a37;
    font-weight: 600;
  }
}

.cell-target {
  .cell-surface {
    background: rgba(255, 240, 210, 0.56);
    border: 1.5px dashed #9d6833;
    box-shadow:
      0 0 0 3px rgba(180, 120, 48, 0.14),
      inset 0 0 10px rgba(217, 152, 68, 0.18);
  }

  .hex-char {
    color: rgba(116, 53, 30, 0.72);
    font-weight: 600;
  }
}

.interactive:hover .cell-surface,
.hex-cell:focus-visible .cell-surface,
.selected-target:not(.filled) .cell-surface {
  background: #dcefe1;
  border-color: #5d856c;
  box-shadow: 0 0 0 3px rgba(67, 110, 86, 0.15);
}

.drag-over-cell .cell-surface {
  width: 66%;
  height: 57%;
  border-radius: 7px;
  background: #dcefe1;
  border-color: #436e56;
  box-shadow: 0 2px 7px rgba(34, 58, 44, 0.2);
  transform: scale(1.03);
}

.finished-cell {
  .cell-surface {
    background: #e4f2e5;
    border-color: #4f7e62;
    box-shadow:
      0 2px 10px rgba(64, 130, 92, 0.28),
      0 0 0 1px rgba(200, 155, 75, 0.25),
      inset 0 3px #59836b;
  }

  .hex-char {
    color: #294735;
  }
}

.cell-target.finished-cell {
  .cell-surface {
    background: linear-gradient(145deg, #f8eccb 0%, #e7d4a5 100%);
    border: 1.5px solid #b5843b;
    box-shadow:
      0 0 16px rgba(212, 168, 83, 0.42),
      0 2px 6px rgba(56, 38, 18, 0.22);
  }

  .hex-char {
    color: #5a2b14;
    font-weight: 700;
  }
}

.dimmed-cell .cell-surface {
  opacity: 0.36;
}
.placement-enter-active {
  animation: glyph-stamp 480ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cell-empty .hex-cell-inner:has(.placement-enter-active) .cell-surface {
  animation: placement-pulse 480ms ease-out;
}

@keyframes glyph-stamp {
  0% {
    opacity: 0;
    transform: translateY(-8px) scale(1.3);
  }
  45% {
    opacity: 1;
    transform: translateY(1px) scale(0.94);
  }
  75% {
    transform: translateY(0) scale(1.04);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes placement-pulse {
  0% {
    box-shadow: 0 0 0 0 #66977680;
    background: #dcefe1;
  }
  55% {
    box-shadow: 0 0 0 9px #66977620;
  }
  100% {
    box-shadow: 0 0 0 15px #66977600;
  }
}
</style>
