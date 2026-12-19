<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { PuzzleNode } from '~/04.features/research/types'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { useVfx } from '~/01.kit/kit-vfx'
import { useCardDrag } from '~/02.shared/composables/use-card-drag'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import ScrollWorldCanvas from '~/05.widgets/scroll-world-map/ui/scroll-world-canvas.vue'
import { preloadGameAssets } from '../lib/game-assets'
import GameLoadingScreen from './partials/game-loading-screen.vue'
import ScrollGlimpseCard from './partials/scroll-glimpse-card.vue'
import ScrollSidebar from './partials/scroll-sidebar.vue'
import ScrollStudyCard from './partials/scroll-study-card.vue'
import ScrollBackground from './scroll-background.vue'

type CompactDrawer = 'left' | 'right' | null

const store = useResearchStore()
const ui = useUiStore()
const vfx = useVfx()
const worldCanvasRef = useTemplateRef('worldCanvas')
const { isCompact, isShortLandscape } = useViewportLayout()
const drag = useCardDrag<CharacterData, PuzzleNode>({
  vfxTone: 'jade',
  baseScale: 0.9,
  resolveTarget: findScrollNode,
  onDragStart: item => (store.selectedTablet = item.char),
  onHoverChange: node => (store.hoveredNodeId = node?.id ?? null),
  onDrop: (item, node) => handleScrollNodeDrop(item, node),
})

const assetsReady = ref(false)
const isFogSettled = ref(false)
const loadRatio = ref(0)
const loadingVisible = ref(false)
const loadingSettled = ref(false)
const isRevealed = ref(false)
const activeTab = ref<'symbols' | 'scrolls'>('symbols')
const scrollScope = ref<'mystery' | 'treatise'>('mystery')
const activeDrawer = ref<CompactDrawer>(null)
const isSidebarCollapsed = ref(false)
const pendingNodeId = ref<string | null>(null)
let loadingDelay: ReturnType<typeof setTimeout> | undefined
let loadingTimeout: ReturnType<typeof setTimeout> | undefined
let revealVfxTimer: ReturnType<typeof setTimeout> | undefined

const isSceneReady = computed(() => loadingSettled.value || (assetsReady.value && !store.isLoading && isFogSettled.value))

const inspectedStudyTarget = computed(() => {
  const selected = store.selectedNodeView

  if (selected && (selected.status === 'ready' || selected.status === 'completed')) {
    return {
      character: selected.target,
      scroll: selected.scroll,
      finished: selected.status === 'completed' || (selected.isActive && store.isFinished),
    }
  }

  if (store.isSanctuaryActive && store.activeTargetChar) {
    return {
      character: store.activeTargetChar,
      scroll: null,
      finished: store.isFinished,
    }
  }

  return null
})

const inspectedGlimpseNode = computed(() => {
  const selected = store.selectedNodeView

  if (!selected)
    return null

  if (selected.fogState === 'glimpse' || selected.status === 'missing-components')
    return selected

  return null
})

const hasLeftCard = computed(() => Boolean(inspectedStudyTarget.value || inspectedGlimpseNode.value))
const canShuffle = computed(() => store.canShuffle && inspectedStudyTarget.value?.character.id === store.activeTargetChar?.id)

watch(isSceneReady, (ready) => {
  if (ready)
    isRevealed.value = true
}, { immediate: true })

watch(activeDrawer, (drawer) => {
  if (drawer !== 'right')
    pendingNodeId.value = null
})

watch(() => store.activeGrid, () => {
  pendingNodeId.value = null
  drag.cancel()
})

watch(() => store.isFinished, (finished) => {
  if (!finished || ui.currentScreen !== 'scroll' || !store.activeTargetChar)
    return

  const center = worldCanvasRef.value?.getIslandScreenCenter()

  if (center) {
    vfx.scrollMastery({
      x: center.x,
      y: center.y,
      char: store.activeTargetChar.char,
      label: `${formatPinyin(store.activeTargetChar.pinyin)} · ${store.activeScroll ? 'Свиток постигнут' : 'Знак собран'}`,
    })
  }

  for (const node of store.activeGrid) {
    if (node.type !== 'target' && !node.character)
      continue

    const nodeCenter = worldCanvasRef.value?.getNodeScreenCenter(node.id)

    if (nodeCenter) {
      vfx.qiRipple({
        x: nodeCenter.x,
        y: nodeCenter.y,
        tone: node.type === 'target' ? 'gold' : 'jade',
        scale: node.type === 'target' ? 1.05 : 0.62,
      })
    }
  }
})

watch(() => ui.scrollTargetId, async (targetId) => {
  if (!targetId)
    return

  const id = ui.takeScrollTarget()

  if (id)
    await store.openCharacterById(id)
}, { immediate: true })

watch(() => ui.currentScreen, (screen) => {
  if (screen !== 'scroll')
    return

  store.hydrateVisibleMapBoards()
  const freshIds = store.acknowledgeNewlyRevealed()

  if (freshIds.length > 0) {
    const firstFresh = freshIds.find(id => store.worldNodeById.get(id)?.status === 'ready') ?? freshIds[0]!
    void store.selectMapNode(firstFresh, { focus: true })

    clearTimeout(revealVfxTimer)
    revealVfxTimer = setTimeout(() => {
      const center = worldCanvasRef.value?.getIslandScreenCenter(firstFresh)

      if (center) {
        vfx.qiRipple({
          x: center.x,
          y: center.y,
          tone: 'gold',
          scale: 1.25,
        })
      }
    }, 520)
  }
})

function findScrollNode(x: number, y: number): PuzzleNode | undefined {
  return worldCanvasRef.value?.hitTestActiveHexCell(x, y)
}

function triggerNodePlaceVfx(nodeId: string) {
  const center = worldCanvasRef.value?.getNodeScreenCenter(nodeId)

  if (center) {
    vfx.qiRipple({
      x: center.x,
      y: center.y,
      tone: 'jade',
      scale: 0.68,
    })
  }
}

function handleScrollNodeDrop(item: CharacterData, node: PuzzleNode): boolean {
  const action = store.handleNodeDrop(item.char, node)

  if (action === 'place') {
    triggerNodePlaceVfx(node.id)
    pendingNodeId.value = null
  }

  return action === 'place'
}

function toggleRightDrawer() {
  activeDrawer.value = activeDrawer.value === 'right' ? null : 'right'
}

function shuffleBoard() {
  playUiSound('select')
  activeDrawer.value = null
  void store.shuffleBoard()
}

function toggleDesktopSidebar() {
  playUiSound('select')
  isSidebarCollapsed.value = !isSidebarCollapsed.value
}

function closeLeftCard() {
  playUiSound('select')
  void store.selectMapNode(null, { focus: false })

  if (activeDrawer.value === 'left')
    activeDrawer.value = null
}

function requestSymbol(node: PuzzleNode) {
  pendingNodeId.value = node.id
  activeTab.value = 'symbols'

  if (isCompact.value)
    activeDrawer.value = 'right'
  else if (isSidebarCollapsed.value)
    isSidebarCollapsed.value = false
}

function placeSelectedSymbol(item: CharacterData) {
  const node = store.activeGrid.find(node => node.id === pendingNodeId.value)

  if (node && !node.character) {
    const action = store.handleNodeDrop(item.char, node)

    if (action) {
      playUiSound(action)

      if (action === 'place')
        triggerNodePlaceVfx(node.id)
    }
  }

  pendingNodeId.value = null
}

function handleScrollSelected() {
  if (isCompact.value)
    activeDrawer.value = null
}

function chooseComposite() {
  playUiSound('select')
  scrollScope.value = 'treatise'
  activeTab.value = 'scrolls'

  if (isCompact.value)
    activeDrawer.value = 'right'
  else
    isSidebarCollapsed.value = false
}

function goToShop() {
  playUiSound('select')
  ui.setScreen('shop')
}

function goToBook() {
  playUiSound('select')
  ui.setScreen('book')
}

function openDictionary(characterId: string) {
  playUiSound('select')
  ui.openDictionary(characterId)
}

onMounted(() => {
  loadingDelay = setTimeout(() => loadingVisible.value = true, 180)
  loadingTimeout = setTimeout(() => loadingSettled.value = true, 12000)
  void preloadGameAssets(ratio => loadRatio.value = ratio).then(() => assetsReady.value = true)

  const pendingTarget = ui.takeScrollTarget()

  if (pendingTarget)
    void store.openCharacterById(pendingTarget)
  else if (!store.activeWord && !store.isLoading)
    void store.initGrid()
})

onBeforeUnmount(() => {
  clearTimeout(loadingDelay)
  clearTimeout(loadingTimeout)
  clearTimeout(revealVfxTimer)
})
</script>

<template>
  <div
    class="scroll-desktop-view h-full w-full overflow-hidden bg-slate-950 text-stone-200 select-none"
    :class="{ 'is-gated': !isRevealed }"
  >
    <!-- Layer 0: Atmospheric Sage Ink & Qi Fog Backdrop -->
    <div class="pointer-events-none absolute inset-0 z-0">
      <ScrollBackground @settled="isFogSettled = true" />
    </div>

    <!-- Layer 1: Full-Bleed Infinite Scroll World Map Canvas -->
    <div class="scroll-workspace absolute inset-0 z-10">
      <ScrollWorldCanvas
        ref="worldCanvas"
        :select-on-click="isCompact"
        :is-compact="isCompact"
        :is-sidebar-collapsed="isSidebarCollapsed"
        :has-left-card="hasLeftCard"
        @request-symbol="requestSymbol"
        @request-composite="chooseComposite"
        @toggle-sidebar="toggleDesktopSidebar"
      />
    </div>

    <!-- Layer 2: Floating Top Header (aligned with Amulet / Shop / Book) -->
    <header class="scroll-heading pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-center">
      <div class="pointer-events-auto">
        <KitSectionHeader
          seal="悟"
          title="Постижение"
          placement="flow"
        />
      </div>
    </header>

    <!-- Compact / Mobile side drawer action pills (left: scroll info, right: symbols & scrolls) -->
    <div
      v-if="isCompact"
      class="scroll-compact-actions pointer-events-none absolute inset-x-0 z-50 flex items-center justify-between gap-2"
    >
      <button
        v-if="hasLeftCard"
        type="button"
        class="scroll-top-pill pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs shadow-lg backdrop-blur-md transition-colors"
        :class="activeDrawer === 'left'
          ? 'border-amber-300/75 bg-[#554321]/95 text-amber-50'
          : 'border-amber-200/25 bg-[#1c251f]/92 text-amber-100 hover:border-amber-200/50'"
        :aria-expanded="activeDrawer === 'left'"
        @click="activeDrawer = activeDrawer === 'left' ? null : 'left'"
      >
        <span v-if="inspectedStudyTarget" lang="zh" class="text-amber-300">{{ inspectedStudyTarget.character.char }}</span>
        <span v-else class="i-mdi-compass-outline text-sm text-amber-300" aria-hidden="true" />
        <span>О свитке</span>
      </button>

      <button
        type="button"
        data-coach="scroll-panel-toggle"
        class="scroll-top-pill pointer-events-auto ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md transition-colors"
        :class="activeDrawer === 'right'
          ? 'border-amber-300/75 bg-[#554321]/95 text-amber-50'
          : 'border-amber-200/25 bg-[#1c251f]/92 text-amber-100 hover:border-amber-200/50'"
        :aria-expanded="activeDrawer === 'right'"
        aria-controls="scroll-study-palette"
        @click="toggleRightDrawer"
      >
        <span class="i-mdi-script-text-outline text-sm text-amber-300" aria-hidden="true" />
        <span>Знаки и свитки</span>
        <span
          v-if="store.uncompletedOwnedScrolls.length > 0"
          class="rounded-full bg-amber-300/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200"
        >
          {{ store.uncompletedOwnedScrolls.length }}
        </span>
      </button>
    </div>

    <!-- Layer 3: Desktop Floating Left Inspection Card (contextual, closable, clears vertical left rail below) -->
    <Transition name="panel-slide-left">
      <div
        v-if="!isCompact && hasLeftCard"
        class="pointer-events-none absolute left-5 top-[calc(var(--hud-safe-top)+1rem)] bottom-[calc(var(--nav-safe-bottom)+18.75rem)] z-20 flex w-[18.5rem] items-start"
      >
        <div class="pointer-events-auto max-h-full w-full">
          <ScrollStudyCard
            v-if="inspectedStudyTarget"
            :character="inspectedStudyTarget.character"
            :scroll="inspectedStudyTarget.scroll"
            :finished="inspectedStudyTarget.finished"
            :can-shuffle="canShuffle"
            closable
            @shuffle="shuffleBoard"
            @close="closeLeftCard"
          />
          <ScrollGlimpseCard
            v-else-if="inspectedGlimpseNode"
            :node="inspectedGlimpseNode"
            @close="closeLeftCard"
            @go-to-shop="goToShop"
            @go-to-book="goToBook"
            @open-dictionary="openDictionary"
          />
        </div>
      </div>
    </Transition>

    <!-- Layer 3: Desktop Floating Right Palette / Collapsed Toggle Pill -->
    <Transition name="panel-slide-right" mode="out-in">
      <div
        v-if="!isCompact && !isSidebarCollapsed"
        key="expanded-sidebar"
        class="pointer-events-auto absolute right-5 top-[calc(var(--hud-safe-top)+0.75rem)] bottom-[calc(var(--nav-safe-bottom)+0.75rem)] z-20 my-auto flex max-h-[42rem] w-[min(22rem,30vw)] flex-col"
      >
        <ScrollSidebar
          id="scroll-study-palette"
          v-model:active-tab="activeTab"
          v-model:scope="scrollScope"
          @symbol-selected="placeSelectedSymbol"
          @scroll-selected="handleScrollSelected"
          @pointerdown-symbol="drag.onPointerDown"
        />
      </div>

      <button
        v-else-if="!isCompact && isSidebarCollapsed"
        key="collapsed-sidebar-pill"
        type="button"
        class="pointer-events-auto absolute right-5 top-[calc(var(--hud-safe-top)+1rem)] z-20 inline-flex items-center gap-2 rounded-full border border-amber-200/20 bg-[#18130e]/84 px-3.5 py-2 text-xs font-medium text-amber-100 shadow-xl backdrop-blur-[7px] transition-colors hover:border-amber-200/50"
        @click="toggleDesktopSidebar"
      >
        <span class="i-mdi-script-text-outline text-sm text-amber-300" aria-hidden="true" />
        <span>Знаки и свитки</span>
        <span
          v-if="store.uncompletedOwnedScrolls.length > 0"
          class="rounded-full bg-amber-300/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200"
        >
          {{ store.uncompletedOwnedScrolls.length }}
        </span>
      </button>
    </Transition>

    <!-- Compact / Mobile Slide-over Drawer (no blur veil over the map) -->
    <Transition name="fade-fast">
      <div
        v-if="isCompact && activeDrawer !== null"
        class="absolute inset-0 z-40 flex pt-[calc(var(--hud-safe-top)+var(--scroll-actions-offset)+var(--scroll-actions-space))] pb-[var(--nav-safe-bottom)] pl-[max(0.625rem,env(safe-area-inset-left,0px))] pr-[max(0.625rem,env(safe-area-inset-right,0px))]"
        :class="[activeDrawer === 'left' ? 'justify-start' : 'justify-end', { 'pointer-events-none opacity-0': drag.isDragging.value }]"
      >
        <button
          type="button"
          :aria-label="activeDrawer === 'left' ? 'Закрыть карточку свитка' : 'Закрыть знаки и свитки'"
          class="absolute inset-0 h-full w-full bg-transparent"
          @click="activeDrawer = null"
        />

        <div
          class="relative z-10 flex h-full max-h-[38rem] min-w-0 flex-col"
          :class="isShortLandscape ? 'w-[min(46vw,21rem)]' : 'w-[min(calc(100%-0.5rem),23rem)]'"
        >
          <template v-if="activeDrawer === 'left'">
            <ScrollStudyCard
              v-if="inspectedStudyTarget"
              :character="inspectedStudyTarget.character"
              :scroll="inspectedStudyTarget.scroll"
              :finished="inspectedStudyTarget.finished"
              :can-shuffle="canShuffle"
              closable
              class="bg-[#18130e]/94! backdrop-blur-none!"
              @shuffle="shuffleBoard"
              @close="activeDrawer = null"
            />
            <ScrollGlimpseCard
              v-else-if="inspectedGlimpseNode"
              :node="inspectedGlimpseNode"
              class="bg-[#18130e]/94! backdrop-blur-none!"
              @close="activeDrawer = null"
              @go-to-shop="goToShop"
              @go-to-book="goToBook"
              @open-dictionary="openDictionary"
            />
          </template>
          <ScrollSidebar
            v-else-if="activeDrawer === 'right'"
            id="scroll-study-palette"
            v-model:active-tab="activeTab"
            v-model:scope="scrollScope"
            closable
            class="bg-[#18130e]/94! backdrop-blur-none!"
            @close="activeDrawer = null"
            @symbol-selected="placeSelectedSymbol"
            @scroll-selected="handleScrollSelected"
            @pointerdown-symbol="drag.onPointerDown"
          />
        </div>
      </div>
    </Transition>

    <!-- Drag Preview & Loading Gate -->
    <KitCharacterDragPreview
      v-if="ui.currentScreen === 'scroll'"
      variant="jade"
      :active="drag.isDragging.value"
      :char="drag.dragItem.value?.char ?? null"
      :pinyin="drag.dragItem.value?.pinyin"
      :x="drag.dragPos.x"
      :y="drag.dragPos.y"
      :rotation="drag.dragRotation.value"
      :tilt-x="drag.dragTiltX.value"
      :tilt-y="drag.dragTiltY.value"
      :scale="drag.dragScale.value"
      :is-over-target="drag.isOverTarget.value"
    />
    <Transition name="gate-fade">
      <GameLoadingScreen v-if="loadingVisible && !isRevealed" :ratio="loadRatio" />
    </Transition>
  </div>
</template>

<style scoped>
.scroll-desktop-view {
  --font-pixel: 'Maple Mono CN', monospace;
  --scroll-actions-offset: 0.5rem;
  --scroll-actions-space: 2.75rem;
  font-family: var(--font-pixel);
}

.scroll-desktop-view :deep(:focus-visible) {
  outline: 2px solid #ffe19a;
  outline-offset: 3px;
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

.fade-fast-enter-active,
.fade-fast-leave-active {
  transition: opacity 0.2s ease;
}

.fade-fast-enter-from,
.fade-fast-leave-to {
  opacity: 0;
}

.panel-slide-left-enter-active,
.panel-slide-left-leave-active,
.panel-slide-right-enter-active,
.panel-slide-right-leave-active {
  transition:
    opacity 0.24s ease,
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.panel-slide-left-enter-from,
.panel-slide-left-leave-to {
  opacity: 0;
  transform: translateX(-16px);
}

.panel-slide-right-enter-from,
.panel-slide-right-leave-to {
  opacity: 0;
  transform: translateX(16px);
}

.scroll-heading {
  padding-top: env(safe-area-inset-top, 0px);
}

.scroll-compact-actions {
  top: calc(var(--hud-safe-top) + var(--scroll-actions-offset));
  padding-left: max(0.75rem, env(safe-area-inset-left, 0px));
  padding-right: max(0.75rem, env(safe-area-inset-right, 0px));
}

@media (max-height: 540px) {
  .scroll-desktop-view {
    --scroll-actions-offset: 0.35rem;
    --scroll-actions-space: 2.25rem;
  }

  .scroll-compact-actions {
    padding-left: max(8px, env(safe-area-inset-left, 0px));
    padding-right: max(8px, env(safe-area-inset-right, 0px));
  }

  .scroll-top-pill {
    padding: 0.25rem 0.65rem;
    font-size: 0.7rem;
  }
}

@media (min-width: 560px) and (max-height: 540px) {
  .scroll-heading {
    display: grid;
    place-items: center;
    min-height: var(--hud-safe-top);
  }
}

@media (max-width: 640px) and (min-height: 541px), (max-width: 559px) {
  .scroll-heading {
    padding-top: 0;
  }

  .scroll-desktop-view {
    --scroll-actions-offset: 2.5rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .fade-fast-enter-active,
  .fade-fast-leave-active,
  .panel-slide-left-enter-active,
  .panel-slide-left-leave-active,
  .panel-slide-right-enter-active,
  .panel-slide-right-leave-active {
    transition: none;
  }
}
</style>
