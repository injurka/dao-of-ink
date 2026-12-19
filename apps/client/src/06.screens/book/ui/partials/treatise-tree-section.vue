<script setup lang="ts">
import type { TreatiseBranchGraph, TreatiseGraphNode } from '@dao-of-ink/domain'
import type { TreatiseGraphGeometry } from '../../lib/treatise-graph-geometry'
import type { TreatiseRenderedLink } from '../../model'
import { getTreatiseLineage } from '@dao-of-ink/domain'
import { TREE_LAYER_GROWTH_STEP_MS, TREE_NODE_GROWTH_STAGGER_MS } from '../../lib/treatise-tree-growth'
import TreatiseGraphEdgeLink from './treatise-graph-edge-link.vue'
import TreatiseGraphNodeTile from './treatise-graph-node.vue'

const props = defineProps<{
  graph: TreatiseBranchGraph
  geometry: TreatiseGraphGeometry
  selectedId: string | null
  focusId: string | null
  entering: boolean
  revealAll: boolean
}>()
const emit = defineEmits<{ select: [id: string], hover: [id: string | null] }>()
const gradientId = `treatise-link-${useId()}`
const treeNodes = computed(() => props.graph.nodes)
const nodeById = computed(() => new Map(treeNodes.value.map(node => [node.character.id, node] as const)))
const focusId = computed(() => props.focusId && nodeById.value.has(props.focusId) ? props.focusId : null)
const lineage = computed(() => focusId.value ? getTreatiseLineage(props.graph, focusId.value) : null)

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
const links = computed<TreatiseRenderedLink[]>(() => props.graph.edges.flatMap((edge) => {
  const path = props.geometry.linkPathById.get(edge.id)

  if (!path)
    return []

  const from = nodeById.value.get(edge.fromId)
  const to = nodeById.value.get(edge.toId)
  const toLayer = to ? to.row ?? 0 : 0
  const hasLineage = lineage.value !== null

  return [{
    edge,
    path,
    // Связь прорисовывается снизу вверх: сначала нижние ярусы.
    delay: (toLayer + 1) * TREE_LAYER_GROWTH_STEP_MS,
    lit: litLinkIds.value.has(edge.id),
    dashed: !from?.slot.isUnlocked || !to?.slot.isUnlocked,
    dim: hasLineage && !litLinkIds.value.has(edge.id),
  }]
}))

function enterDelay(node: TreatiseGraphNode): number {
  const layer = node.row ?? 0

  return layer * TREE_LAYER_GROWTH_STEP_MS + node.order * TREE_NODE_GROWTH_STAGGER_MS
}
function nodeStyle(node: TreatiseGraphNode) {
  const box = props.geometry.nodeBoxById.get(node.character.id)

  return box
    ? { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` }
    : { display: 'none' }
}
</script>

<template>
  <div class="absolute" :style="{ width: `${geometry.width}px`, height: `${geometry.height}px` }">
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
          gradientUnits="userSpaceOnUse"
          x1="0%"
          y1="100%"
          x2="0%"
          y2="0%"
        >
          <stop
            offset="0"
            stop-color="#b4792d"
            stop-opacity="0.85"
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
        :variant="link.edge.variant"
        :data-edge="link.edge.id"
        :data-link="link.edge.variant ? 'variant' : 'part'"
        :dim="link.dim"
        :entering="entering"
        :delay="link.delay"
      />
    </svg>

    <!-- Знаки -->
    <div
      v-for="node in treeNodes"
      :key="node.character.id"
      class="absolute"
      :style="nodeStyle(node)"
      @pointerenter="emit('hover', node.character.id)"
      @pointerleave="emit('hover', null)"
      @focusin="emit('hover', node.character.id)"
      @focusout="emit('hover', null)"
    >
      <TreatiseGraphNodeTile
        :node="node"
        :reveal-all="revealAll"
        :selected="node.character.id === selectedId"
        :lit="litById.get(node.character.id) ?? null"
        :entering="entering"
        :enter-delay="enterDelay(node)"
        @click="emit('select', node.character.id)"
      />
    </div>
  </div>
</template>
