<script setup lang="ts">
import type { TreatiseOverview } from '@dao-of-ink/domain'
import type { TreatiseBranchNav } from '../model'
import { allCharacters, legacyCharacters } from '@dao-of-ink/data'
import { buildTreatiseBranchGraph, summarizeTreatiseSlots } from '@dao-of-ink/domain'
import { useEventListener } from '@vueuse/core'
import KitSelect from '~/01.kit/kit-select/ui/kit-select.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import { getTreatiseBranchPath } from '../model'
import { extraSignsOption, hskLevelOptions } from '../model/hsk-level-options'
import TreatiseBranchCatalog from './partials/treatise-branch-catalog.vue'
import TreatiseBranchGraph from './partials/treatise-branch-graph.vue'
import TreatiseOverviewView from './partials/treatise-overview-view.vue'

interface Props {
  overview: TreatiseOverview
  active: boolean
  guideNature: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (event: 'openNature'): void
  (event: 'openArchive'): void
  (event: 'inspectCharacter', characterId: string): void
  (event: 'goToScrolls', characterId?: string): void
}>()

const uiStore = useUiStore()
const inventory = useInventoryStore()
const writingStore = useWritingStore()

const activeBranchId = ref<string | null>(null)
const selectedNodeId = ref<string | null>(null)
const scope = ref('legacy')
const scopeOptions = [{ value: 'legacy', label: 'Начальный свиток' }, ...hskLevelOptions, extraSignsOption]
const showTree = ref(false)
const legacyIds = new Set(legacyCharacters.map(character => character.id))
const characterById = new Map(allCharacters.map(character => [character.id, character]))

const pathItems = computed(() => getTreatiseBranchPath(props.overview.branches))
const branchById = computed(() => new Map(props.overview.branches.map(branch => [branch.group.id, branch] as const)))
const branchNameById = computed(() => new Map(props.overview.branches.map(branch => [branch.group.id, branch.group.name] as const)))
const scopeIds = computed(() => scope.value === 'legacy'
  ? legacyIds
  : new Set(allCharacters
      .filter(character => scope.value === String(character.hskLevel || 'extra'))
      .map(character => character.id)))
const fullBranch = computed(() => activeBranchId.value ? branchById.value.get(activeBranchId.value) ?? null : null)
const activeBranch = computed(() => {
  const branch = fullBranch.value

  if (!branch)
    return null

  const slots = branch.slots.filter(slot => scopeIds.value.has(slot.character.id)
    && (inventory.isCampaignComplete || slot.isUnlocked))
  const summary = summarizeTreatiseSlots(slots)

  return { ...branch, slots, ...summary, isRestored: slots.length > 0 && summary.unlockedCount === slots.length }
})
const activeGraph = computed(() => props.active && showTree.value && activeBranch.value
  ? buildTreatiseBranchGraph(
      activeBranch.value,
      props.overview,
      allCharacters,
      scopeIds.value,
      inventory.isCampaignComplete,
    )
  : null)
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
watch([activeBranchId, scope], () => {
  selectedNodeId.value = null
}, { flush: 'sync' })

watch(() => props.guideNature, (guided) => {
  if (guided)
    activeBranchId.value = 'TG-nature'
}, { immediate: true })

function openBranch(groupId: string) {
  activeBranchId.value = groupId

  if (groupId === 'TG-nature')
    emit('openNature')
}
function closeBranch() {
  playUiSound('select')
  activeBranchId.value = null
  showTree.value = false
}
function openTree(level: string) {
  scope.value = level === 'all' ? 'legacy' : level
  showTree.value = true
  playUiSound('select')
}
function showCatalog() {
  showTree.value = false
  selectedNodeId.value = null
  playUiSound('select')
}
function selectNode(characterId: string | null) {
  selectedNodeId.value = characterId
}
/** Гость открыт в своей ветви: переключаемся и сразу выделяем его там. */
function goToBranch(groupId: string, characterId: string) {
  if (!scopeIds.value.has(characterId)) {
    const level = characterById.get(characterId)?.hskLevel
    scope.value = scope.value === 'legacy' && legacyIds.has(characterId) ? 'legacy' : String(level || 'extra')
  }

  activeBranchId.value = groupId
  selectedNodeId.value = characterId
}
function goToReview() {
  writingStore.isReviewOpen = false
  writingStore.setMode('srs')
  playUiSound('select')
  uiStore.setScreen('writing')
}
function goToScrolls(characterId?: string) {
  emit('goToScrolls', characterId)
}
function onKeydown(event: KeyboardEvent) {
  if (!props.active || props.guideNature || event.key !== 'Escape' || event.defaultPrevented || !activeBranchId.value || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)
    return

  if (selectedNodeId.value) {
    selectedNodeId.value = null

    return
  }

  if (showTree.value)
    showCatalog()
  else
    closeBranch()
}

useEventListener(window, 'keydown', onKeydown)
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col has-[.treatise-overview]:flex-[0_1_auto]">
    <TreatiseBranchCatalog
      v-if="fullBranch && activeBranchNav"
      v-show="!showTree"
      :branch="fullBranch"
      :nav="activeBranchNav"
      :reveal-all="inventory.isCampaignComplete"
      @back="closeBranch"
      @switch-branch="openBranch"
      @show-tree="openTree"
      @inspect="emit('inspectCharacter', $event)"
    />

    <TreatiseBranchGraph
      v-if="activeGraph && activeBranch && fullBranch && activeBranchNav"
      :graph="activeGraph"
      :branch="activeBranch"
      :full-branch="fullBranch"
      :nav="activeBranchNav"
      :selected-id="selectedNodeId"
      :reveal-all="inventory.isCampaignComplete"
      :branch-name-by-id="branchNameById"
      @back="closeBranch"
      @switch-branch="openBranch"
      @select="selectNode"
      @inspect="emit('inspectCharacter', $event)"
      @go-to-branch="goToBranch"
      @go-to-scrolls="goToScrolls"
      @go-to-writing="goToReview"
    >
      <template #scope>
        <button
          type="button"
          class="rounded-lg border border-amber-300/30 bg-amber-300/10 px-2.5 py-1.5 text-xs text-amber-100 hover:bg-amber-300/20"
          @click="showCatalog"
        >
          Знаки ветви
        </button>

        <KitSelect
          v-model="scope"
          label="Глава древа Трактата"
          :options="scopeOptions"
          class="max-w-56"
        />
        <span class="text-[11px] text-stone-400">
          В разделе {{ inventory.isCampaignComplete ? activeBranch.totalCount : activeBranch.unlockedCount }}
        </span>
      </template>
    </TreatiseBranchGraph>

    <TreatiseOverviewView
      v-if="!fullBranch"
      :overview="overview"
      :path-items="pathItems"
      @select-branch="openBranch"
      @open-archive="emit('openArchive')"
      @go-to-review="goToReview"
      @go-to-scrolls="goToScrolls"
    />
  </div>
</template>
