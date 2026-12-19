<script setup lang="ts">
import type { FloatingBadgeAnchor, ScrollWorldEngineSnapshot } from '../lib/scroll-world-engine'
import type { PuzzleNode, ScrollWorldBounds } from '~/04.features/research/types'
import { FIRST_SCROLL_COMPLETION_REPUTATION, ORIGIN_SCROLL_ID } from '@dao-of-ink/domain'
import { useEventListener } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useVfx } from '~/01.kit/kit-vfx'
import { useSceneMotion } from '~/02.shared/composables/use-scene-motion'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { SANCTUARY_NODE_ID } from '~/04.features/research/types'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'
import { distinctTabletsHint } from '../lib/distinct-tablets-hint'
import { ScrollWorldEngine } from '../lib/scroll-world-engine'
import { useWorldCamera } from '../lib/use-world-camera'
import ScrollMapControls from './scroll-map-controls.vue'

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
defineExpose({
  hitTestActiveHexCell,
  getNodeScreenCenter,
  getIslandScreenCenter,
})

const viewportRef = useTemplateRef<HTMLDivElement>('viewport')
const canvasHostRef = useTemplateRef<HTMLDivElement>('canvasHost')
const badgeRef = useTemplateRef<HTMLDivElement>('badgeEl')
const store = useResearchStore()
const { atmosphere } = useSceneMotion()
const uiStore = useUiStore()
const vfx = useVfx()

const isPointerInteractive = ref(false)
let engine: ScrollWorldEngine | null = null
let revealCleanupTimer: ReturnType<typeof setTimeout> | undefined
let hasPerformedInitialFocus = false

const safeInsets = computed(() => {
  if (props.isCompact) {
    return {
      top: 88,
      right: 16,
      bottom: 92,
      left: 68,
    }
  }

  return {
    top: 84,
    right: props.isSidebarCollapsed ? 28 : 376,
    bottom: 96,
    left: props.hasLeftCard ? 332 : 88,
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
  fitPadding: () => props.isCompact ? 38 : 68,
  minScale: 0.11,
  maxScale: 1.45,
  initialScale: 0.9,
  onTap: handleCanvasTap,
  onHover: handleCanvasHover,
  onPointerLeave: handleCanvasLeave,
})

const completedCount = computed(() => store.worldNodeViews.filter(node => node.status === 'completed').length)
const totalCount = computed(() => store.worldNodeViews.length)
const hasActiveTarget = computed(() => Boolean(store.activeScroll || store.isSanctuaryActive || store.readyScrolls.length > 0))
const activeScrollNode = computed(() => store.worldNodeViews.find(node => node.isActive) ?? null)
const isJustCompletedScroll = computed(() => Boolean(activeScrollNode.value && store.isFinished && store.lastCompletedNodeId === activeScrollNode.value.scrollId))
const isCompletedSanctuary = computed(() => Boolean(store.isSanctuaryActive && store.isFinished && store.activeTargetChar))
const isActiveInteractiveScroll = computed(() => Boolean(activeScrollNode.value && !store.isFinished))
const hasFloatingBadge = computed(() => isJustCompletedScroll.value || isCompletedSanctuary.value || isActiveInteractiveScroll.value)
const studyUnlockGoal = computed(() => activeScrollNode.value?.scroll.studyUnlock ?? null)
const distinctTabletsNotice = computed(() => {
  const goal = studyUnlockGoal.value

  return goal ? distinctTabletsHint(store.connectedDistinctCount, goal.minDistinctTablets) : null
})
const engineSnapshot = computed<ScrollWorldEngineSnapshot>(() => ({
  nodes: store.worldNodeViews,
  edges: store.worldMap.edges,
  regions: store.worldMap.regions,
  sanctuaryPosition: store.worldMap.sanctuaryPosition,
  showSanctuary: store.isFreeSynthesisUnlocked,
  isSanctuarySelected: store.selectedMapNodeId === SANCTUARY_NODE_ID,
  isSanctuaryActive: store.isSanctuaryActive,
  sanctuaryTargetChar: store.isSanctuaryActive ? (store.activeTargetChar?.char ?? null) : null,
  compositeCount: store.compositeStudyEntries.length,
  activeGrid: store.activeGrid,
  activeConnections: store.gridConnections,
  activeHexSize: store.hexSize,
  activeBoardRadius: store.boardRadius,
  isFinished: store.isFinished,
  hasSelectedTablet: Boolean(store.selectedTablet),
  dragHoveredNodeId: store.hoveredNodeId,
}))

watch(atmosphere, active => engine?.setReducedMotion(!active))
watch(engineSnapshot, (snapshot) => {
  engine?.syncState(snapshot)
}, { deep: true })
watch(() => uiStore.currentScreen === 'scroll', (active) => {
  engine?.setActive(active)
})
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

function updateBadgeAnchor(anchor: FloatingBadgeAnchor) {
  const el = badgeRef.value

  if (!el)
    return

  el.style.visibility = anchor.visible ? 'visible' : 'hidden'
  el.style.opacity = anchor.visible ? anchor.opacity.toFixed(2) : '0'

  if (anchor.visible)
    el.style.transform = `translate3d(${anchor.x.toFixed(1)}px, ${anchor.y.toFixed(1)}px, 0) translate(-50%, -100%)`
}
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
function handleCanvasHover(localX: number, localY: number) {
  isPointerInteractive.value = engine?.updatePointerHover(localX, localY) ?? false
}
function handleCanvasLeave() {
  isPointerInteractive.value = false
  engine?.clearPointerHover()
}
function handleCanvasTap(localX: number, localY: number) {
  const hit = engine?.hitTestPoint(localX, localY)

  if (!hit)
    return

  switch (hit.type) {
    case 'active-cell':
      handleNodeClick(hit.node)
      break
    case 'missing-chip':
      handleOpenDictionary(hit.characterId)
      break
    case 'sanctuary-composite':
      emit('requestComposite')
      break
    case 'sanctuary':
      playUiSound('select')
      void store.selectMapNode(SANCTUARY_NODE_ID, { focus: true })
      break
    case 'island':
    case 'glimpse':
      playUiSound('select')
      void store.selectMapNode(hit.nodeId, { focus: true })
      break
    case 'backdrop':
      if (store.selectedMapNodeId)
        void store.selectMapNode(null, { focus: false })

      break
  }
}
function handleCanvasDrop(event: DragEvent) {
  const cell = engine?.hitTestActiveHexCell(event.clientX, event.clientY)

  if (!cell)
    return

  const symbol = event.dataTransfer?.getData('text/plain') || store.selectedTablet

  if (symbol) {
    const action = store.handleNodeDrop(symbol, cell)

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
      const center = engine?.getNodeScreenCenter(node.id)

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
  camera.fitBounds()
}
function handleOpenDictionary(characterId: string) {
  playUiSound('select')
  uiStore.openDictionary(characterId)
}
function hitTestActiveHexCell(clientX: number, clientY: number): PuzzleNode | undefined {
  return engine?.hitTestActiveHexCell(clientX, clientY)
}
function getNodeScreenCenter(nodeId: string): { x: number, y: number } | null {
  return engine?.getNodeScreenCenter(nodeId) ?? null
}
function getIslandScreenCenter(islandId?: string): { x: number, y: number } | null {
  return engine?.getIslandScreenCenter(islandId) ?? null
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
  const host = canvasHostRef.value

  if (host) {
    engine = new ScrollWorldEngine(camera, updateBadgeAnchor)
    engine.setReducedMotion(!atmosphere.value)
    engine.setActive(uiStore.currentScreen === 'scroll')
    engine.syncState(engineSnapshot.value)
    void engine.mount(host)
  }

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
  engine?.destroy()
  engine = null
})
</script>

<template>
  <div
    ref="viewport"
    class="scroll-world-viewport absolute inset-0 h-full w-full touch-none overflow-hidden select-none"
    :class="camera.isPanning.value ? 'cursor-grabbing' : isPointerInteractive ? 'cursor-pointer' : 'cursor-grab'"
    role="region"
    aria-label="Бесконечная карта мира свитков"
    @pointerdown="camera.onPointerDown"
    @pointermove="camera.onPointerMove"
    @pointerup="camera.onPointerUp"
    @pointercancel="camera.onPointerCancel"
    @lostpointercapture="camera.onLostPointerCapture"
    @pointerleave="camera.onPointerLeave"
    @wheel.prevent="camera.onWheel"
    @dragover.prevent
    @drop.prevent="handleCanvasDrop"
  >
    <!-- Pure PixiJS WebGL World Map Canvas -->
    <div ref="canvasHost" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />

    <!-- Subtle edge mist vignette framing the infinite map -->
    <div class="map-edge-vignette pointer-events-none absolute inset-0 z-10" aria-hidden="true" />

    <!-- Single screen-space floating status / completion badge above active island -->
    <div
      ref="badgeEl"
      class="pointer-events-none absolute left-0 top-0 z-20 whitespace-nowrap"
      style="visibility: hidden;"
    >
      <Transition name="island-badge">
        <div
          v-if="hasFloatingBadge && isJustCompletedScroll && activeScrollNode"
          role="status"
          aria-live="polite"
          class="pointer-events-auto flex items-center gap-2"
          @pointerdown.stop
        >
          <div class="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/45 bg-[#18261e]/95 px-3 py-1 text-xs shadow-[0_0_24px_rgba(92,184,132,0.28)]">
            <span class="i-mdi-check-decagram text-sm text-emerald-300" aria-hidden="true" />
            <span class="font-semibold tracking-[0.06em] text-emerald-100 uppercase">Свиток постигнут</span>
            <span
              v-if="store.lastCompletionWasFirstTime"
              class="rounded-full bg-amber-300/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
            >
              +{{ FIRST_SCROLL_COMPLETION_REPUTATION }} Дао
            </span>
          </div>
          <DictionaryLink
            :character-id="activeScrollNode.target.id"
            class="border-emerald-200/30 bg-[#18261e]/92 text-emerald-100 hover:border-amber-200/50 hover:bg-emerald-300/18 hover:text-amber-100"
          />
        </div>

        <div
          v-else-if="hasFloatingBadge && isCompletedSanctuary && store.activeTargetChar"
          role="status"
          aria-live="polite"
          class="pointer-events-auto flex items-center gap-2"
          @pointerdown.stop
        >
          <div class="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/45 bg-[#18261e]/95 px-3 py-1 text-xs shadow-lg">
            <span class="i-mdi-check-decagram text-sm text-emerald-300" aria-hidden="true" />
            <span class="font-semibold tracking-[0.06em] text-emerald-100 uppercase">Знак собран</span>
            <span lang="zh" class="text-sm font-bold text-amber-100">{{ store.activeTargetChar.char }}</span>
            <span class="text-amber-200/85">{{ formatPinyin(store.activeTargetChar.pinyin) }}</span>
          </div>
          <DictionaryLink
            :character-id="store.activeTargetChar.id"
            class="border-emerald-200/30 bg-[#18261e]/92 text-emerald-100 hover:border-amber-200/50"
          />
        </div>

        <div
          v-else-if="hasFloatingBadge && isActiveInteractiveScroll && studyUnlockGoal && distinctTabletsNotice"
          role="status"
          aria-live="polite"
          class="rounded-full border border-amber-200/25 bg-[#1a221c]/92 px-2.5 py-0.5 text-[11px] text-amber-100 shadow-lg"
          aria-description="Готовые ключи уже стоят на поле и в счёт не входят — выложите свои знаки в цепочку"
        >
          Разных знаков в цепочке: <strong class="text-emerald-300">{{ store.connectedDistinctCount }}/{{ studyUnlockGoal.minDistinctTablets }}</strong>
          <span class="text-amber-200/80"> · {{ distinctTabletsNotice }}</span>
        </div>

        <div
          v-else-if="hasFloatingBadge && isActiveInteractiveScroll"
          class="rounded-full border border-amber-200/20 bg-[#1a221c]/90 px-2.5 py-0.5 text-[10px] text-amber-100/90 shadow-md"
        >
          {{ store.activeGrid.some(item => item.requiredCharacter)
            ? 'Положите ключи слева и справа от знака'
            : 'Соедините ключи с центром потоками Ци' }}
        </div>
      </Transition>
    </div>

    <!-- Inline status feedback (loading / error) -->
    <div
      v-if="store.isLoading || store.error"
      class="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2"
    >
      <p
        v-if="store.isLoading"
        role="status"
        class="m-0 rounded-full border border-amber-200/25 bg-[#16201a]/92 px-4 py-1.5 text-xs text-amber-200 shadow-lg"
      >
        Разворачиваем свиток…
      </p>
      <p
        v-else-if="store.error"
        role="alert"
        class="m-0 rounded-full border border-red-300/30 bg-[#2a1414]/92 px-4 py-1.5 text-xs text-red-200 shadow-lg"
      >
        {{ store.error }}
      </p>
    </div>

    <!-- Floating Vertical Map Controls (bottom-left above global nav) -->
    <div
      class="pointer-events-none absolute z-20 flex flex-col items-start gap-2"
      :class="isCompact
        ? 'bottom-[calc(var(--nav-safe-bottom)+0.5rem)] left-[max(0.75rem,env(safe-area-inset-left,0px))]'
        : 'bottom-[calc(var(--nav-safe-bottom)+0.75rem)] left-5'"
      @pointerdown.stop
    >
      <ScrollMapControls
        :scale="camera.displayScale.value"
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

@media (prefers-reduced-motion: reduce) {
  .island-badge-enter-active,
  .island-badge-leave-active {
    transition: none;
  }
}
</style>
