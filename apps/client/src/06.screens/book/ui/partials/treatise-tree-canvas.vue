<script setup lang="ts">
import type { TreatiseFamilyGraph } from '@dao-of-ink/domain'
import { splitTreatiseFamily } from '@dao-of-ink/domain'
import { useMediaQuery } from '@vueuse/core'
import { createTreatiseGraphGeometry } from '../../lib/treatise-graph-geometry'
import { startTreeGrowth } from '../../lib/treatise-tree-growth'
import { useTreatiseCamera } from '../../model/use-treatise-camera'
import TreatiseTreeSection from './treatise-tree-section.vue'

const props = defineProps<{
  graph: TreatiseFamilyGraph
  selectedId: string | null
  revealAll: boolean
  expanded: boolean
  groupSize: number
}>()
const emit = defineEmits<{ select: [id: string], expand: [] }>()
const current = defineModel<number>('current', { required: true })
defineExpose({ goTo })

const scroller = useTemplateRef<HTMLElement>('scroller')
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

const growth = shallowRef<{ stop: () => void } | null>(null)
const hovered = ref<string | null>(null)
const located = ref<{ index: number, id: string } | null>(null)

const sections = computed(() => splitTreatiseFamily(props.graph, props.groupSize))
const sheets = computed(() => sections.value.map(section => createTreatiseGraphGeometry(section, 72, 0)))

const camera = useTreatiseCamera(scroller, sheets, current)

const { style: canvasStyle, scale, visible } = camera

const focusId = computed(() => hovered.value ?? (located.value?.index === current.value ? located.value.id : null))
const recipe = computed(() => {
  const id = focusId.value ?? props.selectedId
  const target = id && props.graph.nodes.find(n => n.character.id === id)

  if (!target || (!props.revealAll && !target.slot.isUnlocked) || !target.character.components.length)
    return null

  const parts = target.character.components.map((key) => {
    const part = props.graph.nodes.find(n => n.character.id === key)

    return part && (props.revealAll || part.slot.isUnlocked) ? part.character.char : '？'
  })

  return `${parts.join(' + ')} → ${target.character.char}`
})

watch(() => props.graph, () => {
  hovered.value = null
  located.value = null
  growth.value?.stop()
  growth.value = null
})

function goTo(index: number, id?: string) {
  hovered.value = null
  located.value = id ? { index, id } : null
  camera.goTo(index)
}
function selectNode(id: string, index: number) {
  if (props.selectedId === id)
    camera.focus(id, index)
  else
    emit('select', id)
}
function onKeydown(event: KeyboardEvent) {
  if (['=', '+', '-', '0'].includes(event.key)) {
    event.preventDefault()

    if (event.key === '0')
      camera.fit()
    else camera.zoom(event.key === '-' ? 0.8 : 1.25)

    return
  }

  const target = event.target

  if (!(target instanceof HTMLElement))
    return

  const canvas = target.closest<HTMLElement>('[data-tree-section]')

  if (!canvas)
    return

  const index = Number(canvas.dataset.treeSection)
  const graph = sections.value[index]!
  const id = target.dataset.nodeId
  const node = graph.nodes.find(n => n.character.id === id)

  if (!id || !node || node.isIsolated)
    return

  const layerIndex = graph.layers.findIndex(layer => layer.tier === node.row)
  const layer = graph.layers[layerIndex]
  let nextId: string | null = null

  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const step = event.key === 'ArrowLeft' ? -1 : 1
    nextId = layer?.nodes[layer.nodes.indexOf(node) + step]?.character.id ?? null
  }
  else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    const step = event.key === 'ArrowUp' ? 1 : -1
    const nextLayer = graph.layers[layerIndex + step]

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
    const next = canvas.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(nextId)}"]`)

    next?.focus({ preventScroll: true })
    camera.focus(nextId, index)
  }
}

onMounted(() => {
  if (!reducedMotion.value)
    growth.value = { stop: startTreeGrowth(() => { growth.value = null }) }
})
onBeforeUnmount(() => growth.value?.stop())
</script>

<template>
  <div class="tree-canvas relative overflow-hidden rounded-xl border border-amber-100/15 bg-[#1d160f]" :class="expanded ? 'h-[calc(100dvh-11rem)] min-h-60' : 'h-[clamp(16rem,42dvh,28rem)]'">
    <div
      ref="scroller"
      class="tree-viewport absolute inset-0 touch-none overflow-clip"
      role="group"
      tabindex="0"
      :aria-label="`Древо развития ветви «${graph.group.name}». Стрелки перемещают по знакам.`"
      @keydown="onKeydown"
      @wheel="camera.wheel"
      @pointerdown="camera.down"
      @pointermove="camera.drag"
      @pointerup="camera.end"
      @pointercancel="camera.end"
      @lostpointercapture="camera.end"
      @click.capture="camera.click"
      @dblclick.self="camera.fit"
    >
      <div class="absolute left-0 top-0 origin-top-left" :style="canvasStyle">
        <TreatiseTreeSection
          v-for="sheet in visible"
          :key="sheet.index"
          :data-tree-section="sheet.index"
          :style="{ top: `${sheet.top}px`, left: `${sheet.left}px` }"
          :graph="sections[sheet.index]!"
          :geometry="sheets[sheet.index]!"
          :selected-id="located?.index === sheet.index ? located.id : selectedId"
          :focus-id="focusId"
          :reveal-all="revealAll"
          :entering="!!growth"
          @hover="hovered = $event"
          @select="selectNode($event, sheet.index)"
        />
      </div>
    </div>
    <div v-if="recipe" class="tree-recipe pointer-events-none absolute left-3 top-2 max-w-[calc(100%-12rem)] truncate text-lg leading-9 text-amber-100" lang="zh-Hans">
      {{ recipe }}
    </div>
    <div class="tree-tools absolute right-2 top-2 flex items-center rounded-lg border border-amber-100/20 bg-[#22180f]/95 p-0.5 shadow-lg">
      <button
        type="button"
        class="tool"
        aria-label="Уменьшить"
        @click="camera.zoom(0.8)"
      >
        <span class="i-mdi-minus" />
      </button>
      <button
        type="button"
        class="tool px-1 font-mono !text-xs"
        aria-label="Уместить целиком"
        title="Уместить целиком"
        @click="camera.fit"
      >
        {{ Math.round(scale * 100) }}%
      </button>
      <button
        type="button"
        class="tool"
        aria-label="Увеличить"
        @click="camera.zoom(1.25)"
      >
        <span class="i-mdi-plus" />
      </button>
      <button
        type="button"
        class="tool"
        aria-label="В центр"
        title="В центр"
        @click="selectedId ? camera.focus(selectedId) : camera.fit()"
      >
        <span class="i-mdi-target" />
      </button>
      <button
        type="button"
        class="tool"
        :aria-label="expanded ? 'Свернуть древо' : 'Развернуть древо на весь экран'"
        @click="emit('expand')"
      >
        <span :class="expanded ? 'i-mdi-fullscreen-exit' : 'i-mdi-fullscreen'" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.tree-viewport {
  top: 46px;
  background:
    radial-gradient(ellipse at center, #82512a30, transparent 74%),
    radial-gradient(#f7c58115 1px, transparent 1px) center / 20px 20px;
}
.tool {
  display: grid;
  place-items: center;
  min-width: 32px;
  min-height: 32px;
  border-radius: 6px;
  font-size: 17px;
  color: #ffe2aa;
}
.tool:hover {
  background: #624322;
}
@media (max-height: 540px) {
  .tree-recipe {
    display: none;
  }
  .tree-canvas {
    height: max(116px, 100cqh - 40px);
  }
  .tree-viewport {
    top: 0;
    right: 84px;
  }
  .tree-tools {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    top: 50%;
    transform: translateY(-50%);
  }
  .tool:nth-child(2) {
    grid-row: 2;
    grid-column: 1 / -1;
  }
}
</style>
