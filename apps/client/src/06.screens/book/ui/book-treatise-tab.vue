<script setup lang="ts">
import type { TreatiseOverview } from '@dao-of-ink/domain'
import type { TreatiseBranchNav } from '../model'
import { allCharacters } from '@dao-of-ink/data'
import { buildTreatiseBranchGraph } from '@dao-of-ink/domain'
import { useEventListener } from '@vueuse/core'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import { getTreatiseBranchPath } from '../model'
import TreatiseBranchGraph from './partials/treatise-branch-graph.vue'
import TreatiseOverviewView from './partials/treatise-overview-view.vue'

interface Props {
  overview: TreatiseOverview
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (event: 'inspectCharacter', characterId: string): void
  (event: 'goToScrolls'): void
}>()

const uiStore = useUiStore()
const writingStore = useWritingStore()

const activeBranchId = ref<string | null>(null)
const selectedNodeId = ref<string | null>(null)

const pathItems = computed(() => getTreatiseBranchPath(props.overview.branches))
const graphsById = computed(() => new Map(props.overview.branches.map(branch =>
  [branch.group.id, buildTreatiseBranchGraph(branch, props.overview, allCharacters)] as const)))
const branchById = computed(() => new Map(props.overview.branches.map(branch => [branch.group.id, branch] as const)))
const branchNameById = computed(() => new Map(props.overview.branches.map(branch => [branch.group.id, branch.group.name] as const)))
const activeBranch = computed(() => activeBranchId.value ? branchById.value.get(activeBranchId.value) ?? null : null)
const activeGraph = computed(() => activeBranchId.value ? graphsById.value.get(activeBranchId.value) ?? null : null)
const activeBranchNav = computed<TreatiseBranchNav | null>(() => {
  if (!activeBranchId.value)
    return null

  const branches = props.overview.branches
  const index = branches.findIndex(branch => branch.group.id === activeBranchId.value)

  if (index === -1)
    return null

  const prev = branches[index - 1] ?? null
  const next = branches[index + 1] ?? null

  return {
    index,
    total: branches.length,
    prevId: prev?.group.id ?? null,
    prevName: prev?.group.name ?? null,
    nextId: next?.group.id ?? null,
    nextName: next?.group.name ?? null,
  }
})

watch(pathItems, (items) => {
  if (activeBranchId.value && !items.some(item => item.branch.group.id === activeBranchId.value))
    activeBranchId.value = null
})

watch(activeBranchId, () => {
  selectedNodeId.value = null
}, { flush: 'sync' })

function openBranch(groupId: string) {
  activeBranchId.value = groupId
}

function closeBranch() {
  playUiSound('select')
  activeBranchId.value = null
}

function selectNode(characterId: string | null) {
  selectedNodeId.value = characterId
}

/** Гость открыт в своей ветви: переключаемся и сразу выделяем его там. */
function goToBranch(groupId: string, characterId: string) {
  activeBranchId.value = groupId
  selectedNodeId.value = characterId
}

function goToReview() {
  writingStore.setMode('srs')
  playUiSound('select')
  uiStore.setScreen('writing')
}

function goToAlchemy() {
  playUiSound('select')
  uiStore.setScreen('game')
}

function goToScrolls() {
  emit('goToScrolls')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !activeBranchId.value)
    return

  if (selectedNodeId.value) {
    selectedNodeId.value = null

    return
  }

  closeBranch()
}

useEventListener(window, 'keydown', onKeydown)
</script>

<template>
  <TreatiseBranchGraph
    v-if="activeGraph && activeBranch && activeBranchNav"
    :graph="activeGraph"
    :branch="activeBranch"
    :nav="activeBranchNav"
    :selected-id="selectedNodeId"
    :branch-name-by-id="branchNameById"
    @back="closeBranch"
    @switch-branch="openBranch"
    @select="selectNode"
    @inspect="emit('inspectCharacter', $event)"
    @go-to-branch="goToBranch"
    @go-to-scrolls="goToScrolls"
    @go-to-alchemy="goToAlchemy"
    @go-to-writing="goToReview"
  />

  <TreatiseOverviewView
    v-else
    :overview="overview"
    :path-items="pathItems"
    @select-branch="openBranch"
    @go-to-review="goToReview"
    @go-to-scrolls="goToScrolls"
  />
</template>
