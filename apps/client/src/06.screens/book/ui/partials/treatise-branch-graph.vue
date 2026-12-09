<script setup lang="ts">
import type { TreatiseBranchGraph, TreatiseBranchProgress, TreatiseGraphNode } from '@dao-of-ink/domain'
import type { TreatiseBranchNav, TreatiseRenderedLink } from '../../model'
import { getTierStep, getTreatiseLineage } from '@dao-of-ink/domain'
import { useMediaQuery, useResizeObserver } from '@vueuse/core'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { createTreatiseGraphGeometry, TREATISE_GRAPH_SIDE_PADDING } from '../../lib/treatise-graph-geometry'
import { startTreeGrowth, TREE_LAYER_GROWTH_STEP_MS, TREE_NODE_GROWTH_STAGGER_MS } from '../../lib/treatise-tree-growth'
import { getTreatiseLoosePagesCaption, hasTreatiseTreePotential } from '../../model'
import TreatiseBranchHeader from './treatise-branch-header.vue'
import TreatiseGraphEdgeLink from './treatise-graph-edge-link.vue'
import TreatiseGraphNodeTile from './treatise-graph-node.vue'
import TreatiseNodeCard from './treatise-node-card.vue'

interface Props {
  graph: TreatiseBranchGraph
  branch: TreatiseBranchProgress
  fullBranch: TreatiseBranchProgress
  nav: TreatiseBranchNav
  selectedId: string | null
  /** Названия ветвей по id — для перехода к «своей» ветви гостя. */
  branchNameById: ReadonlyMap<string, string>
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (event: 'back'): void
  (event: 'switchBranch', groupId: string): void
  (event: 'select', characterId: string | null): void
  (event: 'inspect', characterId: string): void
  (event: 'goToBranch', groupId: string, characterId: string): void
  (event: 'goToScrolls'): void
  (event: 'goToAlchemy'): void
  (event: 'goToWriting'): void
}>()

const scroller = useTemplateRef<HTMLElement>('scroller')
const canvas = useTemplateRef<HTMLElement>('canvas')
const fullscreenDialog = useTemplateRef<HTMLDialogElement>('fullscreenDialog')
const fullscreenStage = useTemplateRef<HTMLElement>('fullscreenStage')
const expandButton = useTemplateRef<HTMLButtonElement>('expandButton')
const { isNarrow } = useViewportLayout()
const compact = useMediaQuery('(max-width: 767px)')
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

const gradientId = `treatise-link-${useId()}`
const MIN_UNIT = 54
const UNIT_REM = 4
const GUTTER_REM = 7
const MAX_ANIMATED_ELEMENTS = 100
const hoveredId = ref<string | null>(null)
const availableWidth = ref(0)
const availableHeight = ref(0)
const remSize = ref(16)
const graphScroll = shallowRef<HTMLElement | null>(null)
const expanded = ref(false)
const fitToScreen = ref(false)
let inlineScrollLeft = 0
/** Пока древо растёт, здесь лежит функция, которая останавливает рост. */
const growth = shallowRef<{ stop: () => void } | null>(null)

const nodeById = computed(() => new Map(props.graph.nodes.map(node => [node.character.id, node] as const)))
const treeNodes = computed(() => props.graph.nodes.filter(node => !node.isIsolated))
const freeNodes = computed(() => props.graph.nodes.filter(node => node.isIsolated))
const selectedNode = computed(() => props.selectedId ? nodeById.value.get(props.selectedId) ?? null : null)
const showMobileCard = computed(() => compact.value && selectedNode.value !== null)
const focusId = computed(() => hoveredId.value ?? props.selectedId)
const lineage = computed(() => focusId.value ? getTreatiseLineage(props.graph, focusId.value) : null)
const layerIndexByTier = computed(() => new Map(props.graph.layers.map((layer, index) => [layer.tier, index] as const)))
const isTreeGrowing = computed(() => props.graph.layers.length > 0)
/** Древо растёт: связи прорисовываются, знаки проявляются по ярусам. */
const isEntering = computed(() => growth.value !== null)
const hasTreePotential = computed(() => hasTreatiseTreePotential(props.graph))
const loosePages = computed(() => getTreatiseLoosePagesCaption(props.graph))
/** Ключ смены картины: другая ветвь или новая раскрытая связь — древо растёт заново. */
const enterKey = computed(() => `${props.graph.group.id}:${props.graph.nodes.length}:${props.graph.edges.length}`)
const litById = computed(() => {
  const result = new Map<string, boolean>()

  if (!lineage.value || !focusId.value)
    return result

  for (const id of nodeById.value.keys()) {
    result.set(id, id === focusId.value || lineage.value.ancestorIds.has(id) || lineage.value.descendantIds.has(id))
  }

  return result
})
const litLinkIds = computed(() => {
  const result = new Set<string>()

  if (!lineage.value || !focusId.value)
    return result

  const below = new Set([focusId.value, ...lineage.value.ancestorIds])
  const above = new Set([focusId.value, ...lineage.value.descendantIds])

  for (const edge of props.graph.edges) {
    const onSameSide = (below.has(edge.fromId) && below.has(edge.toId)) || (above.has(edge.fromId) && above.has(edge.toId))

    if (onSameSide)
      result.add(edge.id)
  }

  return result
})
const gutter = computed(() => isNarrow.value ? 0 : remSize.value * GUTTER_REM)
const unit = computed(() => {
  const base = remSize.value * UNIT_REM

  if (availableWidth.value <= 0 || props.graph.width <= 0)
    return base

  // Древо ужимается, чтобы уместиться без прокрутки, но не мельче MIN_UNIT.
  const fit = (availableWidth.value - gutter.value) / (props.graph.width + TREATISE_GRAPH_SIDE_PADDING * 2)

  return Math.max(MIN_UNIT, Math.min(base, fit))
})
const geometry = computed(() => createTreatiseGraphGeometry(props.graph, unit.value, gutter.value))
const links = computed<TreatiseRenderedLink[]>(() => props.graph.edges.flatMap((edge) => {
  const path = geometry.value.linkPathById.get(edge.id)

  if (!path)
    return []

  const from = nodeById.value.get(edge.fromId)
  const to = nodeById.value.get(edge.toId)
  const toLayer = to ? layerIndexByTier.value.get(to.character.tier) ?? 0 : 0
  const hasLineage = lineage.value !== null

  return [{
    edge,
    path,
    // Связь прорисовывается снизу вверх: сначала нижние ярусы.
    delay: (toLayer + 1) * TREE_LAYER_GROWTH_STEP_MS,
    lit: litLinkIds.value.has(edge.id),
    dashed: from ? !from.slot.isUnlocked : false,
    dim: hasLineage && !litLinkIds.value.has(edge.id),
  }]
}))
const canvasStyle = computed(() => {
  const { width, height } = geometry.value
  const zoom = expanded.value && fitToScreen.value && availableHeight.value > 0
    ? Math.min(1, (availableWidth.value - remSize.value) / width, (availableHeight.value - 1.25 * remSize.value) / height)
    : 1

  return { width: `${width}px`, height: `${height}px`, zoom: Math.max(0.01, zoom) }
})

watch(() => props.selectedId, (id) => {
  if (!id)
    hoveredId.value = null
})
// Древо растёт при открытии ветви и при каждой новой раскрытой связи.
watch([enterKey, reducedMotion], growTree, { immediate: true, flush: 'post' })

function growTree(): void {
  growth.value?.stop()

  if (reducedMotion.value || props.graph.nodes.length + props.graph.edges.length > MAX_ANIMATED_ELEMENTS) {
    growth.value = null

    return
  }

  growth.value = {
    stop: startTreeGrowth(() => {
      growth.value = null
    }),
  }
}

function handleResize(entries: readonly ResizeObserverEntry[]): void {
  const entry = entries[0]

  availableWidth.value = entry?.contentRect.width ?? 0
  availableHeight.value = entry?.contentRect.height ?? 0
  remSize.value = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
}
async function expandGraph() {
  const dialog = fullscreenDialog.value

  if (!dialog || dialog.open)
    return

  inlineScrollLeft = graphScroll.value?.scrollLeft ?? 0
  dialog.showModal()
  expanded.value = true
  await nextTick()
  graphScroll.value?.scrollTo({ left: inlineScrollLeft })
}
async function collapseGraph() {
  fullscreenDialog.value?.close()
  expanded.value = false
  fitToScreen.value = false
  await nextTick()
  graphScroll.value?.scrollTo({ left: inlineScrollLeft })
  expandButton.value?.focus({ preventScroll: true })
}
/** Знак проявляется после того, как до его яруса доросла связь. */
function enterDelay(node: TreatiseGraphNode): number {
  const layer = layerIndexByTier.value.get(node.character.tier) ?? 0

  return layer * TREE_LAYER_GROWTH_STEP_MS + node.order * TREE_NODE_GROWTH_STAGGER_MS
}
function nodeStyle(node: TreatiseGraphNode) {
  const box = geometry.value.nodeBoxById.get(node.character.id)

  return box
    ? { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` }
    : { display: 'none' }
}
/** Подпись яруса стоит в колонке слева от древа, на высоте его знаков. */
function bandLabelStyle(tier: number) {
  const band = geometry.value.layerBands.find(item => item.tier === tier)

  return band ? { top: `${band.centerY - band.top}px` } : {}
}
function selectNode(characterId: string | null) {
  if (characterId !== props.selectedId)
    playUiSound('select')

  emit('select', characterId)
}
function switchBranch(groupId: string | null) {
  if (!groupId)
    return

  playUiSound('select')
  emit('switchBranch', groupId)
}
/** Стрелки ходят по древу: влево/вправо — по ярусу, вверх/вниз — к ближайшему знаку соседнего яруса. */
function onKeydown(event: KeyboardEvent) {
  const target = event.target

  if (!(target instanceof HTMLElement) || !canvas.value)
    return

  const id = target.dataset.nodeId
  const node = id ? nodeById.value.get(id) : undefined

  if (!id || !node || node.isIsolated)
    return

  const layerIndex = props.graph.layers.findIndex(layer => layer.tier === node.character.tier)
  const layer = props.graph.layers[layerIndex]
  let nextId: string | null = null

  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const step = event.key === 'ArrowLeft' ? -1 : 1
    nextId = layer?.nodes[layer.nodes.indexOf(node) + step]?.character.id ?? null
  }
  else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    const step = event.key === 'ArrowUp' ? 1 : -1
    const nextLayer = props.graph.layers[layerIndex + step]

    if (nextLayer) {
      // По горизонтали узлы идут в ячейках: ближний по x и есть сосед по взгляду.
      nextId = [...nextLayer.nodes].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x))[0]?.character.id ?? null
    }
  }
  else {
    return
  }

  event.preventDefault()

  if (nextId) {
    const next = canvas.value.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(nextId)}"]`)

    next?.focus()
    next?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}
function handleGoToBranch(groupId: string, characterId: string) {
  playUiSound('select')
  emit('goToBranch', groupId, characterId)
}

useResizeObserver(scroller, handleResize)

onBeforeUnmount(() => growth.value?.stop())
</script>

<template>
  <section
    class="flex min-h-0 flex-1 flex-col overflow-hidden"
    :aria-label="`Ветвь «${branch.group.name}»`"
  >
    <TreatiseBranchHeader
      :branch="fullBranch"
      :nav="nav"
      :detail-open="showMobileCard"
      @back="emit('back')"
      @close-detail="selectNode(null)"
      @switch-branch="switchBranch"
    >
      <slot name="scope" />
    </TreatiseBranchHeader>

    <!-- Мобильный подэкран карточки выбранного знака -->
    <KitScrollbar
      v-if="showMobileCard"
      variant="ink"
      class="min-h-0 flex-1"
    >
      <div class="p-3">
        <TreatiseNodeCard
          :node="selectedNode"
          :graph="graph"
          :branch="branch"
          :branch-name-by-id="branchNameById"
          @select="emit('select', $event)"
          @inspect="emit('inspect', $event)"
          @go-to-branch="handleGoToBranch"
          @go-to-scrolls="emit('goToScrolls')"
          @go-to-alchemy="emit('goToAlchemy')"
          @go-to-writing="emit('goToWriting')"
        />
      </div>
    </KitScrollbar>

    <!-- Основное пространство ветви: древо + (на десктопе) карточка справа -->
    <KitScrollbar
      v-show="!showMobileCard"
      variant="ink"
      class="min-h-0 flex-1"
    >
      <div class="grid grid-cols-1 gap-3.5 p-3 sm:p-4 md:grid-cols-[minmax(0,1fr)_17.5rem] md:items-start">
        <div class="min-w-0">
          <!-- Компактная сводка ветви на узком экране -->
          <div class="mb-2.5 flex flex-wrap items-center justify-between gap-2 md:hidden">
            <p class="m-0 text-xs leading-relaxed text-stone-400">
              {{ branch.group.description }}
            </p>
          </div>

          <div class="relative">
            <button
              v-if="isTreeGrowing"
              ref="expandButton"
              type="button"
              class="absolute right-2 top-2 z-10 grid size-9 place-items-center rounded-lg border border-amber-200/30 bg-[#251b11] text-lg text-amber-100 hover:bg-[#392a1b] focus-visible:outline-2 focus-visible:outline-amber-200"
              aria-label="Развернуть древо на весь экран"
              title="Развернуть древо на весь экран"
              @click="expandGraph"
            >
              <span class="i-mdi-fullscreen" aria-hidden="true" />
            </button>
            <Teleport :to="fullscreenStage ?? undefined" :disabled="!expanded || !fullscreenStage">
              <div
                ref="scroller"
                class="rounded-xl border border-white/8 bg-[radial-gradient(ellipse_at_bottom,rgba(180,115,45,0.13),transparent_68%)]"
                :class="expanded && 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden'"
              >
                <KitScrollbar
                  v-if="isTreeGrowing"
                  variant="ink"
                  class="w-full"
                  :class="{
                    'min-h-0 flex-1': expanded,
                    'treatise-graph-scroll--fit': expanded && fitToScreen,
                  }"
                  @ready="graphScroll = $event"
                >
                  <div class="min-w-fit px-2 py-2.5">
                    <div
                      ref="canvas"
                      class="relative mx-auto"
                      role="group"
                      :aria-label="`Древо развития ветви «${branch.group.name}». Стрелки перемещают по знакам.`"
                      :style="canvasStyle"
                      @keydown="onKeydown"
                    >
                      <!-- Ярусы: линия горизонта и подпись ступени в колонке слева -->
                      <div
                        v-for="band in geometry.layerBands"
                        :key="band.tier"
                        class="pointer-events-none absolute inset-x-0 border-t border-dashed border-white/6"
                        :style="{ top: `${band.top}px`, height: `${band.height}px` }"
                        aria-hidden="true"
                      >
                        <div
                          v-if="!isNarrow"
                          class="absolute left-2 w-[6.25rem] -translate-y-1/2 text-right"
                          :style="bandLabelStyle(band.tier)"
                        >
                          <div class="text-[11px] font-semibold text-amber-200/75">
                            {{ getTierStep(band.tier).name }}
                          </div>
                          <div class="text-[10px] text-stone-500">
                            Ступень {{ band.tier }}
                          </div>
                        </div>
                      </div>

                      <!-- Связи -->
                      <svg
                        class="pointer-events-none absolute inset-0"
                        :width="geometry.width"
                        :height="geometry.height"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient
                            :id="gradientId"
                            x1="0"
                            y1="1"
                            x2="0"
                            y2="0"
                          >
                            <stop
                              offset="0"
                              stop-color="#b4792d"
                              stop-opacity="0.5"
                            />
                            <stop
                              offset="1"
                              stop-color="#fcd34d"
                              stop-opacity="0.95"
                            />
                          </linearGradient>
                        </defs>

                        <TreatiseGraphEdgeLink
                          v-for="link in links"
                          :key="link.edge.id"
                          :path="link.path"
                          :gradient-id="gradientId"
                          :lit="link.lit"
                          :dashed="link.dashed"
                          :dim="link.dim"
                          :entering="isEntering"
                          :delay="link.delay"
                        />
                      </svg>

                      <!-- Знаки -->
                      <div
                        v-for="node in treeNodes"
                        :key="node.character.id"
                        class="absolute"
                        :style="nodeStyle(node)"
                        @pointerenter="hoveredId = node.character.id"
                        @pointerleave="hoveredId = null"
                        @focusin="hoveredId = node.character.id"
                        @focusout="hoveredId = null"
                      >
                        <TreatiseGraphNodeTile
                          :node="node"
                          :selected="node.character.id === selectedId"
                          :lit="litById.get(node.character.id) ?? null"
                          :entering="isEntering"
                          :enter-delay="enterDelay(node)"
                          @click="selectNode(node.character.id)"
                        />
                      </div>
                    </div>
                  </div>
                </KitScrollbar>

                <!-- Связей ещё нет -->
                <div
                  v-else-if="hasTreePotential"
                  class="flex flex-col items-center gap-2 px-6 py-8 text-center"
                >
                  <span
                    class="i-mdi-sprout-outline text-2xl text-amber-300/60"
                    aria-hidden="true"
                  />
                  <p class="m-0 text-xs font-semibold text-amber-100/90">
                    Древо ещё не проросло
                  </p>
                  <p class="m-0 max-w-xs text-[11px] leading-relaxed text-stone-400">
                    Связи появляются, когда открыт составной знак. Составьте знак из двух на столе алхимии или расшифруйте свиток.
                  </p>
                  <div class="mt-1 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/25"
                      @click="emit('goToAlchemy')"
                    >
                      <span
                        class="i-mdi-flask-round-bottom text-sm text-amber-300"
                        aria-hidden="true"
                      />
                      Алхимия
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-medium text-stone-200 transition-colors hover:border-amber-200/40"
                      @click="emit('goToScrolls')"
                    >
                      <span
                        class="i-mdi-script-text-outline text-sm text-amber-300"
                        aria-hidden="true"
                      />
                      Свитки
                    </button>
                  </div>
                </div>

                <!-- В ветви одни первоэлементы: древу расти не из чего -->
                <div
                  v-else
                  class="flex flex-col items-center gap-2 px-6 py-8 text-center"
                >
                  <span
                    class="i-mdi-leaf-off text-2xl text-stone-500"
                    aria-hidden="true"
                  />
                  <p class="m-0 text-xs font-semibold text-amber-100/90">
                    В этой ветви пока не из чего растить древо
                  </p>
                  <p class="m-0 max-w-xs text-[11px] leading-relaxed text-stone-400">
                    Все её страницы — первоэлементы: в Трактате ещё нет знаков, составленных из них.
                  </p>
                </div>
              </div>
            </Teleport>
          </div>

          <!-- Страницы без связей -->
          <div
            v-if="loosePages"
            class="mt-3"
          >
            <p class="m-0 mb-1.5 text-[11px] leading-relaxed text-stone-400">
              <span class="font-semibold text-stone-300">{{ loosePages.title }}</span> · {{ freeNodes.length }}
              <span class="text-stone-500">— {{ loosePages.note }}</span>
            </p>
            <div class="flex flex-wrap gap-1.5">
              <TreatiseGraphNodeTile
                v-for="node in freeNodes"
                :key="node.character.id"
                layout="chip"
                :node="node"
                :selected="node.character.id === selectedId"
                :lit="litById.get(node.character.id) ?? null"
                @click="selectNode(node.character.id)"
              />
            </div>
          </div>

          <p
            class="m-0 mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-stone-400"
            aria-label="Условные обозначения"
          >
            <span class="inline-flex items-center gap-1.5">
              <span
                class="h-2 w-2 rounded-full bg-amber-300"
                aria-hidden="true"
              /> повтор
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span
                class="h-2 w-2 rounded-full bg-emerald-400"
                aria-hidden="true"
              /> освоен
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span
                class="grid h-3.5 w-3.5 place-items-center rounded-sm border border-amber-100/55 bg-[#b93324] text-[8px] text-amber-100"
                aria-hidden="true"
              ><span class="i-mdi-scroll" /></span> свиток
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span
                class="inline-block h-3 w-3 rounded border border-dashed border-amber-300/55"
                aria-hidden="true"
              /> гость
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span
                class="font-mono text-stone-500"
                aria-hidden="true"
              >？</span> скрыт
            </span>
          </p>
        </div>

        <TreatiseNodeCard
          v-if="!compact"
          :node="selectedNode"
          :graph="graph"
          :branch="branch"
          :branch-name-by-id="branchNameById"
          closable
          @select="emit('select', $event)"
          @close="selectNode(null)"
          @inspect="emit('inspect', $event)"
          @go-to-branch="handleGoToBranch"
          @go-to-scrolls="emit('goToScrolls')"
          @go-to-alchemy="emit('goToAlchemy')"
          @go-to-writing="emit('goToWriting')"
        />
      </div>
    </KitScrollbar>

    <dialog
      ref="fullscreenDialog"
      class="treatise-graph-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none flex-col overflow-hidden bg-[#18130e] p-0 text-amber-100"
      :aria-label="`Древо связей «${branch.group.name}»`"
      @cancel.prevent="collapseGraph"
      @keydown.escape.stop
    >
      <header class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-200/15 px-3 py-2 sm:px-4">
        <h3 class="m-0 min-w-0 flex-1 text-sm font-semibold sm:text-base">
          {{ branch.group.name }}
        </h3>
        <button
          type="button"
          class="rounded-lg border border-amber-200/25 px-2.5 py-1.5 text-xs hover:bg-amber-300/15 aria-pressed:bg-amber-300/20 focus-visible:outline-2 focus-visible:outline-amber-200"
          :aria-pressed="fitToScreen"
          @click="fitToScreen = !fitToScreen"
        >
          Уместить целиком
        </button>
        <button
          type="button"
          autofocus
          class="grid size-9 place-items-center rounded-lg border border-amber-200/25 text-lg hover:bg-amber-300/15 focus-visible:outline-2 focus-visible:outline-amber-200"
          aria-label="Свернуть древо"
          title="Свернуть древо"
          @click="collapseGraph"
        >
          <span class="i-mdi-fullscreen-exit" aria-hidden="true" />
        </button>
      </header>
      <div ref="fullscreenStage" class="flex min-h-0 min-w-0 flex-1 p-2 sm:p-3" />
    </dialog>
  </section>
</template>

<style scoped>
.treatise-graph-dialog[open] {
  display: flex;
}

.treatise-graph-scroll--fit :deep(.simplebar-content) {
  display: flex;
  min-height: 100%;
  flex-direction: column;
}

.treatise-graph-scroll--fit :deep(.kit-scrollbar-content) {
  margin-block: auto;
}

.treatise-graph-dialog,
.treatise-graph-dialog :deep(*) {
  cursor: auto !important;
}

.treatise-graph-dialog :deep(button) {
  cursor: pointer !important;
}
</style>
