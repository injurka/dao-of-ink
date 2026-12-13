<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { WorkbenchDrawerSide } from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import type { PuzzleNode } from '~/04.features/research/types'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import KitWorkbenchLayout from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import { useCardDrag } from '~/02.shared/composables/use-card-drag'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { providePixiApp } from '~/03.scene/scroll/lib/use-shared-pixi'
import { useResearchStore } from '~/04.features/research/model/research.store'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'
import ResearchBoard from '~/05.widgets/research-board/ui/research-board.vue'
import { preloadGameAssets } from '../lib/game-assets'
import GameLoadingScreen from './partials/game-loading-screen.vue'
import ScrollSidebar from './partials/scroll-sidebar.vue'
import ScrollStudyCard from './partials/scroll-study-card.vue'
import ScrollBackground from './scroll-background.vue'

const store = useResearchStore()
const ui = useUiStore()
const vfx = useVfx()
const { isCompact, isShortLandscape, isNarrow } = useViewportLayout()
const drag = useCardDrag<CharacterData, PuzzleNode>({
  vfxTone: 'jade',
  baseScale: 0.9,
  resolveTarget: findScrollNode,
  onDragStart: item => (store.selectedTablet = item.char),
  onHoverChange: node => (store.hoveredNodeId = node?.id ?? null),
  onDrop: (item, node) => handleScrollNodeDrop(item, node),
})

const pixiHost = ref<HTMLElement | null>(null)
const { isReady: isPixiReady, error: pixiError } = providePixiApp(pixiHost)
const assetsReady = ref(false)
const loadRatio = ref(0)
const loadingVisible = ref(false)
const loadingSettled = ref(false)
const isRevealed = ref(false)
const activeTab = ref<'symbols' | 'scrolls'>('symbols')
const scrollScope = ref<'mystery' | 'treatise'>('mystery')
const activeDrawer = ref<WorkbenchDrawerSide>(null)
const pendingNodeId = ref<string | null>(null)
let loadingDelay: ReturnType<typeof setTimeout> | undefined
let loadingTimeout: ReturnType<typeof setTimeout> | undefined

const isSceneReady = computed(() => loadingSettled.value || (assetsReady.value && !store.isLoading && (isPixiReady.value || !!pixiError.value)))
const isSplitDrawer = computed(() => isCompact.value && !isNarrow.value && !isShortLandscape.value)
const mainContainerClass = computed(() => {
  if (isShortLandscape.value)
    return 'max-w-[38rem]'

  if (isCompact.value)
    return 'max-w-[32rem]'

  return 'max-w-[40rem]'
})

watch(isSceneReady, (ready) => {
  if (ready)
    isRevealed.value = true
}, { immediate: true })
watch(activeDrawer, (drawer) => {
  if (!drawer)
    pendingNodeId.value = null
})
watch(() => store.activeGrid, () => {
  pendingNodeId.value = null
  drag.cancel()
})
watch(drag.isDragging, (dragging) => {
  if (dragging && isCompact.value && !isShortLandscape.value && !isSplitDrawer.value)
    activeDrawer.value = null
})
watch(() => store.isFinished, (finished) => {
  if (!finished || ui.currentScreen !== 'scroll' || !store.activeTargetChar)
    return

  const center = getElementCenter('.research-board-circle') ?? getElementCenter('.scroll-workspace')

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

    const nodeCenter = getElementCenter(`[data-node-id="${node.id}"]`)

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

function findScrollNode(x: number, y: number): PuzzleNode | undefined {
  const element = document.elementFromPoint(x, y)?.closest('[data-node-id]')
  const node = store.activeGrid.find(item => item.id === element?.getAttribute('data-node-id'))

  return node?.type === 'empty' && !store.isFinished ? node : undefined
}
function triggerNodePlaceVfx(nodeId: string) {
  const center = getElementCenter(`[data-node-id="${nodeId}"]`)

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
function togglePanel() {
  activeDrawer.value = activeDrawer.value === 'right' ? null : 'right'
}
function requestSymbol(node: PuzzleNode) {
  pendingNodeId.value = node.id
  activeTab.value = 'symbols'

  if (isCompact.value && !isShortLandscape.value)
    activeDrawer.value = 'right'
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

  if (isCompact.value && node)
    activeDrawer.value = null
}
function handleScrollSelected() {
  if (isCompact.value)
    activeDrawer.value = null
}
function chooseComposite() {
  playUiSound('select')
  scrollScope.value = 'treatise'
  activeTab.value = 'scrolls'

  if (isCompact.value && !isShortLandscape.value)
    activeDrawer.value = 'right'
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
})
</script>

<template>
  <KitWorkbenchLayout
    v-model:active-drawer="activeDrawer"
    :compact="isCompact"
    :docked-right="isShortLandscape"
    :split-drawer="isSplitDrawer"
    :main-class="mainContainerClass"
    wide-sides
    :drawer-backdrop-label="activeDrawer === 'left' ? 'Закрыть изучаемый свиток' : 'Закрыть знаки и свитки'"
    class="scroll-desktop-view bg-slate-950 text-stone-200 select-none"
    :class="{ 'is-gated': !isRevealed }"
  >
    <template #backdrop>
      <div ref="pixiHost" class="global-pixi-host" />
      <div class="pointer-events-none absolute inset-0">
        <ScrollBackground />
      </div>
    </template>

    <template #header>
      <div class="flex flex-col items-center">
        <KitSectionHeader
          seal="悟"
          title="Постижение"
          placement="flow"
        />
        <p
          v-if="store.activeTargetChar && !store.isFinished"
          class="scroll-header-subtitle scroll-header-status m-0 mt-0.5 min-h-7 max-w-240 text-center text-xs font-medium leading-relaxed text-[#ffebc2]/90 drop-shadow-[0_1px_4px_rgba(20,8,2,0.9)]"
        >
          {{ store.activeGrid.some(node => node.requiredCharacter)
            ? 'Соедините центральный знак с его частями потоками Ци'
            : 'Соедините все доступные ключи потоками Ци' }}
        </p>
      </div>
    </template>

    <template #actions>
      <button
        v-if="isCompact && !isShortLandscape && store.activeTargetChar"
        type="button"
        class="scroll-top-pill inline-flex items-center gap-1.5 rounded-full border border-amber-200/20 bg-[#211b14]/90 px-3 py-1.5 text-xs text-amber-100 shadow-lg backdrop-blur transition-colors hover:border-amber-200/45 aria-expanded:border-amber-300/65"
        :aria-expanded="activeDrawer === 'left'"
        @click="activeDrawer = activeDrawer === 'left' ? null : 'left'"
      >
        <span lang="zh" class="text-amber-300">{{ store.activeTargetChar.char }}</span>
        <span>О свитке</span>
      </button>
      <button
        v-if="isCompact && !isShortLandscape"
        type="button"
        data-coach="scroll-panel-toggle"
        class="scroll-top-pill inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur transition-colors"
        :class="activeDrawer === 'right'
          ? 'border-amber-300/65 bg-amber-400/22 text-amber-50'
          : 'border-amber-200/20 bg-[#211b14]/90 text-amber-100 hover:border-amber-200/45'"
        :aria-expanded="activeDrawer === 'right'"
        aria-controls="scroll-study-palette"
        @click="togglePanel"
      >
        <span class="i-mdi-script-text-outline text-sm text-amber-300" aria-hidden="true" />
        <span>Знаки и свитки</span>
      </button>
    </template>

    <template #left>
      <ScrollStudyCard
        v-if="store.activeTargetChar"
        :character="store.activeTargetChar"
        :scroll="store.activeScroll"
        :finished="store.isFinished"
      />
    </template>

    <div class="scroll-workspace relative z-10 flex h-full w-full min-h-0 flex-col items-center justify-center">
      <p v-if="store.isLoading" role="status" class="text-amber-200">
        Разворачиваем свиток…
      </p>
      <p v-if="store.error" role="alert" class="px-4 text-red-300">
        {{ store.error }}
      </p>
      <p
        v-if="!store.isFinished && store.activeScroll?.studyUnlock"
        class="m-0 shrink-0 rounded-lg bg-[#241b12]/90 px-2.5 py-1 text-center text-xs text-amber-100 transition-opacity duration-200"
        role="status"
      >
        {{ store.activeScroll.title }} · Разных знаков в общей цепочке {{ store.connectedDistinctCount }}/{{ store.activeScroll.studyUnlock.minDistinctTablets }}
      </p>
      <p
        v-else-if="!store.isFinished && store.activeTargetChar && (isCompact || !store.activeScroll?.hintText)"
        class="m-0 shrink-0 rounded-lg bg-[#241b12]/85 px-2.5 py-1 text-center text-[11px] text-amber-100/85 transition-opacity duration-200"
      >
        {{ store.activeScroll?.hintText ?? `Соедините ключи с центром «${store.activeTargetChar.char}» знаками той же ветви или с общим элементом` }}
      </p>
      <ResearchBoard :select-on-click="isCompact" @request-symbol="requestSymbol" @request-composite="chooseComposite">
        <template #above-board>
          <Transition name="mastery-badge">
            <div
              v-if="store.isFinished && store.activeTargetChar"
              role="status"
              aria-live="polite"
              class="flex shrink-0 flex-wrap items-center justify-center gap-2"
            >
              <div class="mastery-pill inline-flex items-center gap-1.5 rounded-full border border-emerald-300/40 bg-[#18261e]/92 px-3 py-0.5 text-xs shadow-[0_0_20px_rgba(92,184,132,0.24)] backdrop-blur-sm">
                <span class="i-mdi-check-decagram text-sm text-emerald-300" aria-hidden="true" />
                <span class="font-semibold tracking-[0.06em] text-emerald-100 uppercase">
                  {{ store.activeScroll ? 'Свиток постигнут' : 'Знак собран' }}
                </span>
                <span
                  v-if="store.lastCompletionWasFirstTime"
                  class="rounded-full bg-amber-300/18 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
                >
                  +3 Дао
                </span>
                <span class="text-stone-400" aria-hidden="true">·</span>
                <span lang="zh" class="text-sm font-bold leading-none text-amber-100">
                  {{ store.activeTargetChar.char }}
                </span>
                <span lang="zh-Latn-pinyin" class="text-[11px] text-amber-200/85">
                  {{ formatPinyin(store.activeTargetChar.pinyin) }}
                </span>
              </div>

              <DictionaryLink
                :character-id="store.activeTargetChar.id"
                class="border-emerald-200/30 bg-[#18261e]/88 text-emerald-100 hover:border-amber-200/45 hover:bg-emerald-300/15 hover:text-amber-100"
              />
            </div>
          </Transition>
        </template>
      </ResearchBoard>
    </div>

    <template #right>
      <ScrollSidebar
        id="scroll-study-palette"
        v-model:active-tab="activeTab"
        v-model:scope="scrollScope"
        @symbol-selected="placeSelectedSymbol"
        @scroll-selected="handleScrollSelected"
        @pointerdown-symbol="drag.onPointerDown"
      />
    </template>

    <template #overlays>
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
    </template>
  </KitWorkbenchLayout>
</template>

<style scoped>
.scroll-desktop-view {
  --font-pixel: 'Maple Mono CN', monospace;
  font-family: var(--font-pixel);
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

.mastery-badge-enter-active,
.mastery-badge-leave-active {
  transition:
    opacity 0.24s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.mastery-badge-enter-from {
  opacity: 0;
  transform: scale(0.95);
}

.mastery-badge-leave-to {
  opacity: 0;
  transform: scale(0.97);
}

@media (max-height: 540px) {
  .scroll-header-status {
    display: none;
  }

  .scroll-top-pill {
    padding: 0.25rem 0.65rem;
    font-size: 0.7rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mastery-badge-enter-active,
  .mastery-badge-leave-active {
    transition: none;
  }
}
</style>
