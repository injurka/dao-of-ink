<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { WorkbenchDrawerSide } from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import { allCharacters } from '@dao-of-ink/data'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import KitWorkbenchLayout from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import { useCardDrag } from '~/02.shared/composables/use-card-drag'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import AlchemyBackground from './alchemy-background.vue'
import AlchemyCrucible from './alchemy-crucible.vue'
import AlchemyGrimoire from './alchemy-grimoire.vue'
import AlchemyShelf from './alchemy-shelf.vue'
import AmuletArchive from './amulet-archive.vue'
import AmuletWorkbench from './amulet-workbench.vue'

const uiStore = useUiStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const alchemy = useAlchemyStore()
const amulet = useAmuletStore()
const { isCompact, isShortLandscape, isNarrow } = useViewportLayout()
const drag = useCardDrag<CharacterData>({
  vfxTone: 'gold',
  resolveTarget: (x, y) => document.elementFromPoint(x, y)?.closest('[data-alchemy-dropzone]'),
  onDrop: item => handleDropOnTable(item.id),
})

const crucible = useTemplateRef('crucible')

const deskMode = ref<'alchemy' | 'amulet'>('alchemy')
const activeDrawer = ref<WorkbenchDrawerSide>(null)
const dockTab = ref<'shelf' | 'grimoire'>('shelf')

const totalCatalogCount = allCharacters.length
const hasArchive = computed(() => amulet.ownedFormulas.length > 0 || inventory.craftedAmulets.length > 0)
const unlockedRecipeCount = computed(() => alchemy.recipes.filter(recipe => recipe.isUnlocked).length)
const showRightTab = computed(() => deskMode.value === 'alchemy' || hasArchive.value)
const isPlannedChain = computed(() => alchemy.isAssemblyPlanOnTable && alchemy.assemblyPlan?.isComposite)
const isSplitDrawer = computed(() => isCompact.value && !isNarrow.value && !isShortLandscape.value)
const isSplitDrawerOpen = computed(() => isSplitDrawer.value && activeDrawer.value !== null)

const mainContainerClass = computed(() => {
  if (isShortLandscape.value)
    return 'max-w-[26rem]'

  if (isCompact.value)
    return 'max-w-[30rem]'

  return 'max-w-[34rem]'
})

watch(drag.isDragging, (isDragging) => {
  if (isDragging && activeDrawer.value === 'left' && !isSplitDrawer.value && !isShortLandscape.value)
    activeDrawer.value = null
})

watch([deskMode, hasArchive], ([mode, available]) => {
  if (mode === 'amulet' && !available) {
    if (activeDrawer.value === 'right')
      activeDrawer.value = null

    if (dockTab.value === 'grimoire')
      dockTab.value = 'shelf'
  }
})

watch(() => onboarding.isAmuletUnlocked, (unlocked) => {
  if (!unlocked && deskMode.value === 'amulet')
    deskMode.value = 'alchemy'
}, { immediate: true })

function handleDropOnTable(characterId: string): boolean {
  return deskMode.value === 'amulet'
    ? amulet.addCharacterToScroll(characterId)
    : alchemy.addToTable(characterId)
}

function toggleDrawer(side: Exclude<WorkbenchDrawerSide, null>) {
  activeDrawer.value = activeDrawer.value === side ? null : side
}
function setDockTab(tab: 'shelf' | 'grimoire') {
  if (dockTab.value === tab)
    return

  dockTab.value = tab
  playUiSound('select')
}
function handleDockedClear() {
  crucible.value?.clear()
}
function handleDockedRepeat() {
  void crucible.value?.repeat()
}
function handleDockedFuse() {
  void crucible.value?.fuse()
}
function handleCrucibleFused() {
  if (isShortLandscape.value && activeDrawer.value)
    activeDrawer.value = null
}
function setDeskMode(nextMode: 'alchemy' | 'amulet') {
  if (deskMode.value === nextMode)
    return

  deskMode.value = nextMode
  playUiSound('select')
}
function handleKeydown(event: KeyboardEvent) {
  if (uiStore.currentScreen !== 'game' || event.defaultPrevented)
    return

  const target = event.target

  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)
    return

  if (event.key === 'Escape' && activeDrawer.value) {
    event.preventDefault()
    activeDrawer.value = null

    return
  }

  if (deskMode.value === 'amulet') {
    if (event.key === 'Enter' && !event.repeat && amulet.validation.valid && !(target instanceof HTMLButtonElement)) {
      event.preventDefault()
      void amulet.sealAmulet().then(crafted => playUiSound(crafted ? 'place' : 'remove'))

      return
    }

    if (event.key === 'Escape' && !event.repeat && amulet.slots.length > 0) {
      event.preventDefault()
      amulet.clearScroll()
      playUiSound('remove')
    }

    return
  }

  if (event.key === 'Enter' && !event.repeat && alchemy.tableSlots.length >= 2 && !(target instanceof HTMLButtonElement)) {
    event.preventDefault()
    void crucible.value?.fuse()

    return
  }

  if (event.key === 'Escape' && !event.repeat && alchemy.tableSlots.length > 0) {
    event.preventDefault()
    alchemy.clearTable()
    playUiSound('remove')

    return
  }

  if (!event.ctrlKey && !event.metaKey && !event.altKey) {
    if (event.key === '1')
      alchemy.setMode('experiment')
    else if (event.key === '2')
      alchemy.setMode('assembly')
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <KitWorkbenchLayout
    v-model:active-drawer="activeDrawer"
    :compact="isCompact"
    :docked-right="isShortLandscape"
    :split-drawer="isSplitDrawer"
    :main-class="mainContainerClass"
    class="alchemy-desktop bg-[#100d0a] text-stone-100"
  >
    <template #backdrop>
      <AlchemyBackground />
    </template>

    <template #header>
      <div class="flex flex-col items-center gap-1.5">
        <KitSectionHeader
          v-if="!isShortLandscape || !onboarding.isAmuletUnlocked"
          :seal="deskMode === 'amulet' ? '符' : '炼'"
          :title="deskMode === 'amulet' ? 'Амулеты' : 'Алхимия'"
          :subtitle="deskMode === 'amulet'
            ? 'Выстраивайте иероглифы в предложения по формулам грамматики и запечатывайте амулеты'
            : 'Скрещивайте деревянные таблички в круге Дао и открывайте новые иероглифы'"
          placement="flow"
        />

        <div
          v-if="onboarding.isAmuletUnlocked"
          class="inline-flex rounded-full border border-amber-200/20 bg-[#211b14]/92 p-0.5 shadow-lg backdrop-blur"
          role="group"
          aria-label="Бумага на столе мастера"
        >
          <button
            type="button"
            class="alchemy-toggle inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors"
            :class="deskMode === 'alchemy' ? 'bg-amber-400/24 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
            @click="setDeskMode('alchemy')"
          >
            <span class="i-mdi-flask-round-bottom text-sm text-amber-300" aria-hidden="true" />
            <span>Алхимия</span>
          </button>
          <button
            type="button"
            class="alchemy-toggle inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors"
            :class="deskMode === 'amulet' ? 'bg-rose-500/30 text-amber-50' : 'text-stone-400 hover:text-stone-200'"
            @click="setDeskMode('amulet')"
          >
            <span class="i-mdi-script-text-outline text-sm text-rose-300" aria-hidden="true" />
            <span>Амулеты</span>
            <span
              v-if="inventory.craftedAmulets.length > 0"
              class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500/40 px-1 font-mono text-[10px] leading-none text-amber-50"
            >
              {{ inventory.craftedAmulets.length }}
            </span>
          </button>
        </div>
      </div>
    </template>

    <template #actions>
      <template v-if="isCompact && !isShortLandscape">
        <button
          type="button"
          data-coach="alchemy-shelf-toggle"
          class="alchemy-toggle inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur transition-colors"
          :class="activeDrawer === 'left'
            ? 'border-amber-300/65 bg-amber-400/22 text-amber-50'
            : 'border-amber-200/20 bg-[#211b14]/90 text-amber-100 hover:border-amber-200/45'"
          aria-controls="alchemy-shelf-panel"
          :aria-expanded="activeDrawer === 'left'"
          @click="toggleDrawer('left')"
        >
          <span class="i-mdi-view-grid-outline text-sm text-amber-300" aria-hidden="true" />
          <span>Полка</span>
        </button>
        <button
          v-if="deskMode === 'alchemy' || hasArchive"
          type="button"
          class="alchemy-toggle inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur transition-colors"
          :class="activeDrawer === 'right'
            ? 'border-amber-300/65 bg-amber-400/22 text-amber-50'
            : 'border-amber-200/20 bg-[#211b14]/90 text-amber-100 hover:border-amber-200/45'"
          aria-controls="alchemy-grimoire-panel"
          :aria-expanded="activeDrawer === 'right'"
          @click="toggleDrawer('right')"
        >
          <span class="i-mdi-book-open-page-variant-outline text-sm text-amber-300" aria-hidden="true" />
          <span>{{ deskMode === 'amulet' ? 'Амулеты' : 'Рецепты' }}</span>
        </button>
      </template>
    </template>

    <template #left>
      <AlchemyShelf
        id="alchemy-shelf-panel"
        :desk-mode="deskMode"
        @pointerdown-tablet="drag.onPointerDown"
      />
    </template>

    <AmuletWorkbench
      v-if="deskMode === 'amulet'"
      :is-dragging="drag.isDragging.value"
      :is-over-dropzone="drag.isOverTarget.value"
    />
    <AlchemyCrucible
      v-else
      ref="crucible"
      :is-dragging="drag.isDragging.value"
      :is-over-dropzone="drag.isOverTarget.value"
      :docked="isShortLandscape"
      :is-drawer-open="isSplitDrawerOpen"
      @fused="handleCrucibleFused"
    />

    <template #docked-right>
      <div class="game-side-panel">
        <div class="flex shrink-0 items-center gap-1 border-b border-white/8 bg-black/28 p-1.5" role="tablist" aria-label="Панель алхимии">
          <button
            type="button"
            role="tab"
            :aria-selected="dockTab === 'shelf'"
            class="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors"
            :class="dockTab === 'shelf'
              ? 'bg-amber-400/20 text-amber-100 shadow-[inset_0_1px_0_rgba(255,232,180,0.2)]'
              : 'text-stone-400 hover:text-stone-200'"
            @click="setDockTab('shelf')"
          >
            <span class="i-mdi-view-grid-outline text-sm text-amber-300" aria-hidden="true" />
            <span>Полка</span>
            <span class="inline-flex h-4 items-center justify-center rounded-full bg-black/35 px-1.5 font-mono text-[9px] leading-none text-amber-200/90">
              {{ inventory.unlockedCharacters.length }}/{{ totalCatalogCount }}
            </span>
          </button>

          <button
            v-if="showRightTab"
            type="button"
            role="tab"
            :aria-selected="dockTab === 'grimoire'"
            class="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors"
            :class="dockTab === 'grimoire'
              ? 'bg-amber-400/20 text-amber-100 shadow-[inset_0_1px_0_rgba(255,232,180,0.2)]'
              : 'text-stone-400 hover:text-stone-200'"
            @click="setDockTab('grimoire')"
          >
            <span class="i-mdi-book-open-page-variant-outline text-sm text-amber-300" aria-hidden="true" />
            <span>{{ deskMode === 'amulet' ? 'Амулеты' : 'Рецепты' }}</span>
            <span
              v-if="deskMode === 'alchemy'"
              class="inline-flex h-4 items-center justify-center rounded-full bg-black/35 px-1.5 font-mono text-[9px] leading-none text-stone-300"
            >
              {{ unlockedRecipeCount }}/{{ alchemy.recipes.length }}
            </span>
          </button>
        </div>

        <AlchemyShelf
          v-if="dockTab === 'shelf'"
          id="alchemy-shelf-panel"
          :desk-mode="deskMode"
          embedded
          @pointerdown-tablet="drag.onPointerDown"
        />
        <AmuletArchive
          v-else-if="deskMode === 'amulet'"
          id="alchemy-grimoire-panel"
          embedded
        />
        <AlchemyGrimoire
          v-else
          id="alchemy-grimoire-panel"
          embedded
        />

        <!-- Docked Action Footer (right thumb zone — keeps center Dao circle full-size & centered) -->
        <div
          v-if="deskMode === 'alchemy'"
          class="flex shrink-0 items-center gap-1.5 border-t border-white/8 bg-black/32 px-2 py-1.5"
        >
          <button
            type="button"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#1c1712]/90 text-stone-200 transition hover:border-rose-400/40 hover:bg-rose-950/35 hover:text-rose-200 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
            :disabled="alchemy.tableSlots.length === 0 || alchemy.isCrafting"
            aria-label="Очистить"
            title="Очистить стол"
            @click="handleDockedClear"
          >
            <span class="i-mdi-broom text-sm" aria-hidden="true" />
          </button>

          <button
            v-if="alchemy.lastCraftedIngredients.length >= 2 && alchemy.tableSlots.length === 0"
            type="button"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#1c1712]/90 text-amber-200/90 transition hover:border-amber-300/40 hover:bg-[#2a2016] active:scale-95"
            :disabled="alchemy.isCrafting"
            aria-label="Повторить"
            title="Повторить последний крафт"
            @click="handleDockedRepeat"
          >
            <span class="i-mdi-replay text-sm" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-coach="alchemy-fuse"
            class="inline-flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/55 bg-gradient-to-b from-amber-500/30 to-amber-700/24 px-3 text-xs font-semibold text-amber-100 shadow-[0_0_18px_rgba(245,158,11,0.2)] transition-all hover:border-amber-300/85 hover:from-amber-500/40 hover:to-amber-600/32 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
            :disabled="alchemy.tableSlots.length < 2 || alchemy.isCrafting"
            :aria-label="isPlannedChain && !alchemy.isCrafting ? 'Соединить за один ритуал' : undefined"
            @click="handleDockedFuse"
          >
            <span
              class="text-sm"
              :class="alchemy.isCrafting ? 'i-mdi-loading animate-spin' : 'i-mdi-creation'"
              aria-hidden="true"
            />
            <span v-if="alchemy.isCrafting">Слияние…</span>
            <span v-else>Соединить</span>
          </button>
        </div>
      </div>
    </template>

    <template v-if="showRightTab" #right>
      <AmuletArchive
        v-if="deskMode === 'amulet'"
        id="alchemy-grimoire-panel"
      />
      <AlchemyGrimoire
        v-else
        id="alchemy-grimoire-panel"
        @recipe-loaded="activeDrawer = null"
      />
    </template>
  </KitWorkbenchLayout>

  <KitCharacterDragPreview
    variant="wood"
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
</template>

<style scoped>
@media (max-height: 540px) {
  .alchemy-toggle {
    padding: 0.25rem 0.65rem;
    font-size: 0.7rem;
  }
}
</style>
