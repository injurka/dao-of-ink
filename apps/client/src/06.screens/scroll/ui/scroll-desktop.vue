<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { PuzzleNode } from '~/04.features/research/types'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { providePixiApp } from '~/03.scene/scroll/lib/use-shared-pixi'
import { useResearchStore } from '~/04.features/research/model/research.store'
import ResearchBoard from '~/05.widgets/research-board/ui/research-board.vue'
import { preloadGameAssets } from '../lib/game-assets'
import { useGameLayout } from '../lib/use-game-layout'
import { useScrollDrag } from '../lib/use-scroll-drag'
import GameLoadingScreen from './partials/game-loading-screen.vue'
import ScrollDragPreview from './partials/scroll-drag-preview.vue'
import ScrollSidebar from './partials/scroll-sidebar.vue'
import ScrollBackground from './scroll-background.vue'

const store = useResearchStore()
const ui = useUiStore()
const vfx = useVfx()
const { rootRef, isCompact, isPanelOpen, layoutStyle } = useGameLayout()
const drag = useScrollDrag()

const pixiHost = ref<HTMLElement | null>(null)
const { isReady: isPixiReady, error: pixiError } = providePixiApp(pixiHost)
const assetsReady = ref(false)
const loadRatio = ref(0)
const loadingVisible = ref(false)
const loadingSettled = ref(false)
const isRevealed = ref(false)
let loadingDelay: ReturnType<typeof setTimeout> | undefined
let loadingTimeout: ReturnType<typeof setTimeout> | undefined
const activeTab = ref<'symbols' | 'scrolls'>('symbols')
const pendingNodeId = ref<string | null>(null)

const isSceneReady = computed(() => loadingSettled.value || (assetsReady.value && !store.isLoading && (isPixiReady.value || !!pixiError.value)))

watch(isSceneReady, (ready) => {
  if (ready)
    isRevealed.value = true
}, { immediate: true })
watch(isPanelOpen, (open) => {
  if (!open)
    pendingNodeId.value = null
})
watch(() => store.activeGrid, () => pendingNodeId.value = null)
watch(drag.isPointerDragging, (dragging) => {
  if (dragging && isCompact.value)
    isPanelOpen.value = false
})
watch(() => store.isFinished, (finished) => {
  if (!finished || ui.currentScreen !== 'scroll' || !store.activeTargetChar)
    return

  const center = getElementCenter('.scroll-workspace')

  if (center) {
    vfx.scrollMastery({
      x: center.x,
      y: center.y,
      char: store.activeTargetChar.char,
      label: store.activeTargetChar.translation,
    })
  }
})

function requestSymbol(node: PuzzleNode) {
  pendingNodeId.value = node.id
  activeTab.value = 'symbols'
  isPanelOpen.value = true
}
function placeSelectedSymbol(item: CharacterData) {
  const node = store.activeGrid.find(node => node.id === pendingNodeId.value)

  if (isCompact.value && node && !node.character) {
    const action = store.handleNodeDrop(item.char, node)

    if (action)
      playUiSound(action)
  }

  pendingNodeId.value = null

  if (isCompact.value)
    isPanelOpen.value = false
}

onMounted(() => {
  loadingDelay = setTimeout(() => loadingVisible.value = true, 180)
  loadingTimeout = setTimeout(() => loadingSettled.value = true, 12000)
  void preloadGameAssets(ratio => loadRatio.value = ratio).then(() => assetsReady.value = true)

  if (!store.activeWord && !store.isLoading)
    void store.initGrid()
})
onBeforeUnmount(() => {
  clearTimeout(loadingDelay)
  clearTimeout(loadingTimeout)
})
</script>

<template>
  <div
    ref="rootRef"
    class="scroll-desktop-view relative w-full h-full min-w-0 min-h-0 overflow-hidden bg-slate-950 text-slate-200 select-none"
    :style="layoutStyle"
    :class="{ 'is-gated': !isRevealed }"
  >
    <div ref="pixiHost" class="global-pixi-host" />
    <div class="absolute inset-0 pointer-events-none">
      <ScrollBackground />
    </div>
    <KitSectionHeader
      seal="悟"
      title="Постижение"
      subtitle="Соедините все доступные ключи потоками Ци"
    />
    <ScrollSidebar
      v-model:is-open="isPanelOpen"
      v-model:active-tab="activeTab"
      :compact="isCompact"
      @symbol-selected="placeSelectedSymbol"
      @pointerdown-symbol="drag.onPointerDown"
    />
    <div class="scroll-workspace relative z-10 h-full min-h-0 box-border flex flex-col items-center justify-center" :inert="isCompact && isPanelOpen">
      <p v-if="store.isLoading" role="status" class="text-amber-200">
        Разворачиваем свиток…
      </p>
      <p v-if="store.error" role="alert" class="text-red-300 px-4">
        {{ store.error }}
      </p>
      <ResearchBoard :select-on-click="isCompact" @request-symbol="requestSymbol" />
    </div>
    <ScrollDragPreview
      v-if="ui.currentScreen === 'scroll'"
      :is-dragging="drag.isPointerDragging.value"
      :drag-char="drag.dragChar.value"
      :drag-pos="drag.dragPos"
      :drag-rotation="drag.dragRotation.value"
      :drag-tilt-x="drag.dragTiltX.value"
      :drag-tilt-y="drag.dragTiltY.value"
      :drag-scale="drag.dragScale.value"
      :burst-event="drag.burstEvent.value"
    />
    <Transition name="gate-fade">
      <GameLoadingScreen v-if="loadingVisible && !isRevealed" :ratio="loadRatio" />
    </Transition>
  </div>
</template>

<style scoped>
.scroll-desktop-view {
  --game-top: max(140px, env(safe-area-inset-top, 0px));
  --game-bottom: max(100px, env(safe-area-inset-bottom, 0px));
  --game-left: max(var(--game-gap), env(safe-area-inset-left, 0px));
  --game-right: max(var(--game-gap), env(safe-area-inset-right, 0px));
  --font-pixel: 'Maple Mono CN', monospace;
  container: scroll-study / size;
  font-family: var(--font-pixel);
}
.scroll-workspace {
  padding: 140px var(--game-gap) var(--game-bottom);
}
.scroll-desktop-view :deep(:focus-visible) {
  outline: 2px solid #ffe19a;
  outline-offset: 3px;
}
.global-pixi-host {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}
.global-pixi-host :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
.is-gated > :not(.game-loading) {
  visibility: hidden;
}
.gate-fade-leave-active {
  transition: opacity 0.34s;
  pointer-events: none;
}
.gate-fade-leave-to {
  opacity: 0;
}

@media (max-height: 540px) {
  .scroll-desktop-view {
    --game-top: max(38px, env(safe-area-inset-top, 0px));
    --game-bottom: max(54px, env(safe-area-inset-bottom, 0px));
  }

  .scroll-workspace {
    padding: 38px var(--game-gap) var(--game-bottom);
  }
}
</style>
