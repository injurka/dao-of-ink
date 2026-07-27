<script setup lang="ts">
import { useResearchStore } from '~/04.features/research/model/research.store'
import ResearchBoard from '~/05.widgets/research-board/ui/research-board.vue'
import { useScrollDrag } from '../lib/use-scroll-drag'
import ScrollDragPreview from './partials/scroll-drag-preview.vue'
import ScrollHeader from './partials/scroll-header.vue'
import ScrollSidebar from './partials/scroll-sidebar.vue'
import ScrollBackground from './scroll-background.vue'

const researchStore = useResearchStore()
const {
  isPointerDragging,
  dragChar,
  dragPos,
  dragRotation,
  dragTiltX,
  dragTiltY,
  dragScale,
  burstEvent,
  onPointerDown,
} = useScrollDrag()

const isPanelOpen = ref(true)
const activeTab = ref<'symbols' | 'scrolls'>('symbols')

onMounted(() => {
  if (!researchStore.activeScroll) {
    researchStore.initGrid()
  }
})
</script>

<template>
  <div class="w-full h-full bg-slate-950 flex relative overflow-hidden text-slate-200">
    <!-- TresJS Magic Background -->
    <div class="absolute inset-0 z-0 pointer-events-none">
      <ScrollBackground />
    </div>

    <!-- Sidebar Panel (Symbols & Mystery Scrolls) -->
    <ScrollSidebar
      v-model:is-open="isPanelOpen"
      v-model:active-tab="activeTab"
      @pointerdown-symbol="onPointerDown"
    />

    <!-- Center Workspace -->
    <div class="flex-grow flex flex-col items-center justify-center relative z-10">
      <ScrollHeader
        @open-scrolls="isPanelOpen = true; activeTab = 'scrolls'"
      />
      <ResearchBoard />
    </div>

    <!-- Floating Dynamic Drag Card with Physics & Canvas Burst -->
    <ScrollDragPreview
      :is-dragging="isPointerDragging"
      :drag-char="dragChar"
      :drag-pos="dragPos"
      :drag-rotation="dragRotation"
      :drag-tilt-x="dragTiltX"
      :drag-tilt-y="dragTiltY"
      :drag-scale="dragScale"
      :burst-event="burstEvent"
    />
  </div>
</template>
