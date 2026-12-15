<script setup lang="ts">
import type { PuzzleNode, ScrollMapNodeView, ScrollWorldBounds } from '~/04.features/research/types'
import { ORIGIN_SCROLL_ID } from '@dao-of-ink/domain'
import { useEventListener } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { SANCTUARY_NODE_ID } from '~/04.features/research/types'
import { useWorldCamera } from '../lib/use-world-camera'
import ScrollMapControls from './scroll-map-controls.vue'
import ScrollMapGlimpse from './scroll-map-glimpse.vue'
import ScrollMapIsland from './scroll-map-island.vue'
import ScrollMapPaths from './scroll-map-paths.vue'
import ScrollMapSanctuary from './scroll-map-sanctuary.vue'

interface Props {
  selectOnClick: boolean
  isCompact: boolean
  isSidebarCollapsed: boolean
  hasLeftCard: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  requestSymbol: [node: PuzzleNode]
  requestComposite: []
  toggleSidebar: []
}>()

const viewportRef = useTemplateRef<HTMLDivElement>('viewport')
const store = useResearchStore()
const uiStore = useUiStore()
const vfx = useVfx()

const OVERVIEW_LOD_THRESHOLD = 0.5
let revealCleanupTimer: ReturnType<typeof setTimeout> | undefined
let hasPerformedInitialFocus = false

const safeInsets = computed(() => {
  if (props.isCompact) {
    return {
      top: 96,
      right: 16,
      bottom: 104,
      left: 16,
    }
  }

  return {
    top: 84,
    right: props.isSidebarCollapsed ? 28 : 376,
    bottom: 98,
    left: props.hasLeftCard ? 324 : 28,
  }
})

const mapBounds = computed<ScrollWorldBounds>(() => {
  const base = store.worldMap.bounds

  if (!store.isFreeSynthesisUnlocked)
    return base

  const s = store.worldMap.sanctuaryPosition

  return {
    minX: Math.min(base.minX, s.x - s.radius),
    maxX: Math.max(base.maxX, s.x + s.radius),
    minY: Math.min(base.minY, s.y - s.radius),
    maxY: Math.max(base.maxY, s.y + s.radius),
  }
})

const camera = useWorldCamera({
  viewport: viewportRef,
  insets: safeInsets,
  bounds: mapBounds,
  minScale: 0.11,
  maxScale: 1.45,
  initialScale: 0.9,
})

const isOverviewLod = computed(() => camera.scale.value < OVERVIEW_LOD_THRESHOLD)

const visibleRevealedNodes = computed<ScrollMapNodeView[]>(() => {
  const rect = camera.visibleWorldRect.value

  return store.worldNodeViews.filter((node) => {
    if (node.fogState !== 'revealed')
      return false

    if (node.isActive || node.isSelected || node.isNewlyRevealed)
      return true

    return node.x + node.radius >= rect.minX
      && node.x - node.radius <= rect.maxX
      && node.y + node.radius >= rect.minY
      && node.y - node.radius <= rect.maxY
  })
})

const visibleGlimpseNodes = computed<ScrollMapNodeView[]>(() => {
  const rect = camera.visibleWorldRect.value

  return store.worldNodeViews.filter((node) => {
    if (node.fogState !== 'glimpse')
      return false

    if (node.isSelected)
      return true

    return node.x + node.radius >= rect.minX
      && node.x - node.radius <= rect.maxX
      && node.y + node.radius >= rect.minY
      && node.y - node.radius <= rect.maxY
  })
})

const completedCount = computed(() => store.worldNodeViews.filter(node => node.status === 'completed').length)
const totalCount = computed(() => store.worldNodeViews.length)
const hasActiveTarget = computed(() => Boolean(store.activeScroll || store.isSanctuaryActive || store.readyScrolls.length > 0))

watch([() => store.focusRequestSeq, () => store.focusTargetId], ([seq, targetId]) => {
  if (seq === 0 || !targetId)
    return

  focusNodeById(targetId, !hasPerformedInitialFocus)
  hasPerformedInitialFocus = true
})

watch(() => store.worldNodeViews.filter(node => node.isNewlyRevealed).map(node => node.scrollId).join(','), (csv) => {
  if (!csv)
    return

  clearTimeout(revealCleanupTimer)
  revealCleanupTimer = setTimeout(() => {
    store.clearRecentlyRevealed()
  }, 1600)
})

function focusNodeById(nodeId: string, instant = false) {
  if (nodeId === SANCTUARY_NODE_ID) {
    const s = store.worldMap.sanctuaryPosition
    const targetScale = camera.getOptimalFocusScale(s.radius)
    camera.flyTo(
      s.x,
      s.y,
      targetScale,
      instant ? 0 : 480,
    )

    return
  }

  const node = store.worldNodeById.get(nodeId)

  if (!node)
    return

  const focusRadius = node.fogState === 'glimpse' ? node.radius * 1.15 : node.radius
  const targetScale = camera.getOptimalFocusScale(focusRadius)
  camera.flyTo(
    node.x,
    node.y,
    targetScale,
    instant ? 0 : 480,
  )
}

function handleSelectIsland(nodeId: string) {
  playUiSound('select')
  void store.selectMapNode(nodeId, { focus: true })
}

function handleSelectSanctuary() {
  playUiSound('select')
  void store.selectMapNode(SANCTUARY_NODE_ID, { focus: true })
}

function handleBackdropClick(event: MouseEvent) {
  if (event.target !== viewportRef.value)
    return

  if (store.selectedMapNodeId)
    void store.selectMapNode(null, { focus: false })
}

function handleNodeDrop(event: DragEvent, node: PuzzleNode) {
  const symbol = event.dataTransfer?.getData('text/plain') || store.selectedTablet

  if (symbol) {
    const action = store.handleNodeDrop(symbol, node)

    if (action)
      playUiSound(action)
  }
}

function handleNodeClick(node: PuzzleNode) {
  if ((props.selectOnClick || node.requiredCharacter) && !node.character && !store.isFinished) {
    emit('requestSymbol', node)

    return
  }

  const action = store.handleNodeClick(node)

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

function handleFocusActive() {
  playUiSound('select')

  if (store.activeScroll) {
    void store.selectMapNode(store.activeScroll.id, { focus: true })

    return
  }

  if (store.isSanctuaryActive) {
    void store.selectMapNode(SANCTUARY_NODE_ID, { focus: true })

    return
  }

  const firstReady = store.readyScrolls[0]

  if (firstReady) {
    void store.selectMapNode(firstReady.id, { focus: true })

    return
  }

  void store.selectMapNode(ORIGIN_SCROLL_ID, { focus: true })
}

function handleFitWorld() {
  playUiSound('select')
  camera.fitBounds(mapBounds.value, props.isCompact ? 38 : 68, 0.9)
}

function handleOpenDictionary(characterId: string) {
  playUiSound('select')
  uiStore.openDictionary(characterId)
}

useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (uiStore.currentScreen !== 'scroll')
    return

  const active = document.activeElement

  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)
    return

  if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    camera.zoomBy(1.2)
  }
  else if (event.key === '-' || event.key === '_') {
    event.preventDefault()
    camera.zoomBy(1 / 1.2)
  }
  else if (event.key === '0') {
    event.preventDefault()
    handleFitWorld()
  }
})

onMounted(() => {
  if (store.focusTargetId) {
    focusNodeById(store.focusTargetId, true)
    hasPerformedInitialFocus = true
  }
  else {
    focusNodeById(ORIGIN_SCROLL_ID, true)
  }
})

onBeforeUnmount(() => {
  clearTimeout(revealCleanupTimer)
})
</script>

<template>
  <div
    ref="viewport"
    class="scroll-world-viewport absolute inset-0 h-full w-full touch-none overflow-hidden select-none"
    :class="camera.isPanning.value ? 'cursor-grabbing' : 'cursor-grab'"
    role="region"
    aria-label="Бесконечная карта мира свитков"
    @pointerdown="camera.onPointerDown"
    @pointermove="camera.onPointerMove"
    @pointerup="camera.onPointerUp"
    @pointercancel="camera.onPointerUp"
    @wheel.prevent="camera.onWheel"
    @click="handleBackdropClick"
  >
    <!-- Infinite World Plane -->
    <div
      class="world-plane pointer-events-none absolute left-0 top-0 origin-top-left"
      :style="camera.worldTransformStyle.value"
    >
      <!-- Constellation paths, cartography rings, and region banners -->
      <ScrollMapPaths
        :nodes="store.worldNodeViews"
        :edges="store.worldMap.edges"
        :regions="store.worldMap.regions"
        :sanctuary-position="store.worldMap.sanctuaryPosition"
        :show-sanctuary="store.isFreeSynthesisUnlocked"
        :is-overview-lod="isOverviewLod"
        :camera-scale="camera.scale.value"
      />

      <!-- Interactive Layer (Islands, Glimpses, Sanctuary) -->
      <div class="pointer-events-auto">
        <!-- Shrouded glimpse scrolls in the mist -->
        <ScrollMapGlimpse
          v-for="node in visibleGlimpseNodes"
          :key="node.id"
          :node="node"
          @select="handleSelectIsland"
        />

        <!-- Revealed scroll islands (Completed masterpieces, Active puzzle, Ready previews) -->
        <ScrollMapIsland
          v-for="node in visibleRevealedNodes"
          :key="node.id"
          :node="node"
          :is-overview-lod="isOverviewLod"
          :active-grid="store.activeGrid"
          :active-connections="store.gridConnections"
          :active-hex-size="store.hexSize"
          :active-board-radius="store.boardRadius"
          :is-finished="store.isFinished"
          :is-just-completed="store.isFinished && store.lastCompletedNodeId === node.scrollId"
          :last-completion-was-first-time="store.lastCompletionWasFirstTime"
          :connected-distinct-count="store.connectedDistinctCount"
          :has-selected-tablet="Boolean(store.selectedTablet)"
          @select="handleSelectIsland"
          @node-click="handleNodeClick"
          @node-drop="handleNodeDrop"
          @open-dictionary="handleOpenDictionary"
        />

        <!-- Free Synthesis Sanctuary Altar (unlocked after campaign) -->
        <ScrollMapSanctuary
          v-if="store.isFreeSynthesisUnlocked"
          :position="store.worldMap.sanctuaryPosition"
          :is-selected="store.selectedMapNodeId === SANCTUARY_NODE_ID"
          :is-active="store.isSanctuaryActive"
          :target-character="store.isSanctuaryActive ? store.activeTargetChar : null"
          :active-grid="store.activeGrid"
          :active-connections="store.gridConnections"
          :active-hex-size="store.hexSize"
          :active-board-radius="store.boardRadius"
          :is-finished="store.isFinished"
          :has-selected-tablet="Boolean(store.selectedTablet)"
          :composite-count="store.compositeStudyEntries.length"
          @select="handleSelectSanctuary"
          @request-composite="emit('requestComposite')"
          @node-click="handleNodeClick"
          @node-drop="handleNodeDrop"
        />
      </div>
    </div>

    <!-- Subtle edge mist vignette framing the infinite map -->
    <div class="map-edge-vignette pointer-events-none absolute inset-0 z-10" aria-hidden="true" />

    <!-- Inline status feedback (loading / error) -->
    <div
      v-if="store.isLoading || store.error"
      class="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2"
    >
      <p
        v-if="store.isLoading"
        role="status"
        class="m-0 rounded-full border border-amber-200/25 bg-[#16201a]/90 px-4 py-1.5 text-xs text-amber-200 shadow-lg backdrop-blur-sm"
      >
        Разворачиваем свиток…
      </p>
      <p
        v-else-if="store.error"
        role="alert"
        class="m-0 rounded-full border border-red-300/30 bg-[#2a1414]/92 px-4 py-1.5 text-xs text-red-200 shadow-lg backdrop-blur-sm"
      >
        {{ store.error }}
      </p>
    </div>

    <!-- Floating Map Controls (bottom-left above global nav) -->
    <div
      class="pointer-events-none absolute z-20 flex items-center gap-2"
      :class="isCompact ? 'bottom-[calc(var(--nav-safe-bottom)+0.5rem)] left-3' : 'bottom-[calc(var(--nav-safe-bottom)+0.75rem)] left-5'"
    >
      <ScrollMapControls
        :scale="camera.scale.value"
        :completed-count="completedCount"
        :total-count="totalCount"
        :has-active-target="hasActiveTarget"
        :is-compact="isCompact"
        :is-sidebar-collapsed="isSidebarCollapsed"
        @zoom-in="camera.zoomBy(1.24)"
        @zoom-out="camera.zoomBy(1 / 1.24)"
        @fit-world="handleFitWorld"
        @focus-active="handleFocusActive"
        @toggle-sidebar="emit('toggleSidebar')"
      />
    </div>
  </div>
</template>

<style scoped>
.map-edge-vignette {
  background: radial-gradient(ellipse at 50% 50%, transparent 62%, rgba(9, 15, 11, 0.42) 100%);
}
</style>
