<script setup lang="ts">
import type { WorkbenchDrawerSide } from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import KitWorkbenchLayout from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import { useAlchemyDrag } from '../lib/use-alchemy-drag'
import AlchemyBackground from './alchemy-background.vue'
import AlchemyCrucible from './alchemy-crucible.vue'
import AlchemyGrimoire from './alchemy-grimoire.vue'
import AlchemyShelf from './alchemy-shelf.vue'

const uiStore = useUiStore()
const alchemy = useAlchemyStore()
const { isCompact, isShortLandscape } = useViewportLayout()
const drag = useAlchemyDrag({
  onDropOnTable: item => alchemy.addToTable(item.id),
})

const activeDrawer = ref<WorkbenchDrawerSide>(null)

const mainContainerClass = computed(() => {
  if (isShortLandscape.value)
    return 'max-w-[40rem]'

  if (isCompact.value)
    return 'max-w-[30rem]'

  return 'max-w-[34rem]'
})

watch(drag.isDragging, (isDragging) => {
  if (isDragging && activeDrawer.value === 'left')
    activeDrawer.value = null
})

function toggleDrawer(side: Exclude<WorkbenchDrawerSide, null>) {
  activeDrawer.value = activeDrawer.value === side ? null : side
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

  if (event.key === 'Enter' && !event.repeat && alchemy.tableSlots.length >= 2 && !(target instanceof HTMLButtonElement)) {
    event.preventDefault()
    void alchemy.fuse().then(outcome => playUiSound(outcome.status === 'crafted' ? 'place' : 'remove'))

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
    else if (event.key === '3')
      alchemy.setMode('composition')
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))

onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <KitWorkbenchLayout
    v-model:active-drawer="activeDrawer"
    :compact="isCompact"
    :main-class="mainContainerClass"
    class="alchemy-desktop bg-[#100d0a] text-stone-100"
  >
    <template #backdrop>
      <AlchemyBackground />
    </template>

    <template #header>
      <KitSectionHeader
        seal="炼"
        title="Алхимия"
        subtitle="Скрещивайте деревянные таблички в круге Дао и открывайте новые иероглифы"
        placement="flow"
      />
    </template>

    <template #actions>
      <template v-if="isCompact">
        <button
          type="button"
          class="alchemy-toggle inline-flex items-center gap-1.5 rounded-full border border-amber-200/20 bg-[#211b14]/90 px-3 py-1.5 text-xs font-medium text-amber-100 shadow-lg backdrop-blur transition-colors hover:border-amber-200/45"
          aria-controls="alchemy-shelf-panel"
          :aria-expanded="activeDrawer === 'left'"
          @click="toggleDrawer('left')"
        >
          <span class="i-mdi-view-grid-outline text-sm text-amber-300" aria-hidden="true" />
          <span>Полка</span>
        </button>
        <button
          type="button"
          class="alchemy-toggle inline-flex items-center gap-1.5 rounded-full border border-amber-200/20 bg-[#211b14]/90 px-3 py-1.5 text-xs font-medium text-amber-100 shadow-lg backdrop-blur transition-colors hover:border-amber-200/45"
          aria-controls="alchemy-grimoire-panel"
          :aria-expanded="activeDrawer === 'right'"
          @click="toggleDrawer('right')"
        >
          <span class="i-mdi-book-open-page-variant-outline text-sm text-amber-300" aria-hidden="true" />
          <span>Рецепты</span>
        </button>
      </template>
    </template>

    <template #left>
      <AlchemyShelf id="alchemy-shelf-panel" @pointerdown-tablet="drag.onPointerDown" />
    </template>

    <AlchemyCrucible
      :is-dragging="drag.isDragging.value"
      :is-over-dropzone="drag.isOverDropzone.value"
    />

    <template #right>
      <AlchemyGrimoire id="alchemy-grimoire-panel" @recipe-loaded="activeDrawer = null" />
    </template>
  </KitWorkbenchLayout>

  <!-- Floating Physics Wooden Tablet Preview during Drag -->
  <Teleport to="body">
    <div
      v-if="drag.isDragging.value && drag.dragItem.value"
      class="pointer-events-none fixed z-[110] flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-xl border-2 border-amber-400/90 bg-gradient-to-b from-[#3f2a19] to-[#26180d] text-[#f9ecd2] shadow-[0_14px_34px_rgba(0,0,0,0.65),0_0_20px_rgba(245,158,11,0.35)]"
      :style="{
        left: `${drag.dragPos.x}px`,
        top: `${drag.dragPos.y}px`,
        transform: `rotate(${drag.dragRotation.value}deg) scale(${drag.isOverDropzone.value ? 1.08 : 0.96})`,
      }"
    >
      <span class="text-3xl leading-none">{{ drag.dragItem.value.char }}</span>
      <span class="mt-0.5 text-[9px] text-amber-300">{{ formatPinyin(drag.dragItem.value.pinyin) }}</span>
    </div>
  </Teleport>
</template>

<style scoped>
@media (max-height: 540px) {
  .alchemy-toggle {
    padding: 0.25rem 0.65rem;
    font-size: 0.7rem;
  }
}
</style>
