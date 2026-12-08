<script setup lang="ts">
export type WorkbenchDrawerSide = 'left' | 'right' | null

const props = withDefaults(defineProps<{
  compact: boolean
  activeDrawer?: WorkbenchDrawerSide
  mainClass?: string
  sideClass?: string
  drawerBackdropLabel?: string
}>(), {
  activeDrawer: null,
  mainClass: '',
  sideClass: '',
  drawerBackdropLabel: 'Закрыть панель',
})

const emit = defineEmits<{
  'update:activeDrawer': [value: WorkbenchDrawerSide]
}>()

const slots = useSlots()

watch(() => props.compact, (isCompact) => {
  if (!isCompact && props.activeDrawer)
    emit('update:activeDrawer', null)
})

function closeDrawer() {
  emit('update:activeDrawer', null)
}
</script>

<template>
  <div class="workbench-shell relative flex h-full w-full flex-col overflow-hidden">
    <!-- Atmospheric Background Layer -->
    <slot name="backdrop" />

    <!-- Top Bar in Normal Flow (never collides with workspace) -->
    <div class="workbench-topbar relative z-20 shrink-0" :class="{ 'is-compact': compact }">
      <div
        v-if="slots.actions"
        class="workbench-actions"
      >
        <slot name="actions" />
      </div>

      <div class="workbench-header">
        <slot name="header" />
      </div>
    </div>

    <!-- Main Workspace Row (centered between header and bottom ScreenNavigation) -->
    <div
      class="workbench-stage relative z-10 mx-auto min-h-0 w-full flex-1 px-[clamp(0.75rem,2.6vw,2.75rem)] pb-[var(--nav-safe-bottom)] pt-[clamp(0.45rem,1.4dvh,1rem)]"
      :class="compact
        ? 'flex items-center justify-center'
        : 'grid max-w-[94rem] grid-cols-[minmax(16.5rem,20.5rem)_minmax(0,1fr)_minmax(16.5rem,20.5rem)] items-center gap-[clamp(1.5rem,3.4vw,3.5rem)]'"
    >
      <!-- Desktop Left Panel -->
      <div
        v-if="!compact && slots.left"
        class="col-start-1 flex h-[min(100%,42rem)] min-h-0 w-full"
        :class="sideClass"
      >
        <slot name="left" />
      </div>

      <!-- Center Workbench (always dead-center horizontally & vertically) -->
      <div
        class="workbench-center flex min-h-0 min-w-0 items-center justify-center"
        :class="[
          compact ? 'h-full w-full' : 'col-start-2 h-[min(100%,42rem)] w-full justify-self-center',
          mainClass,
        ]"
      >
        <slot />
      </div>

      <!-- Desktop Right Panel -->
      <div
        v-if="!compact && slots.right"
        class="col-start-3 flex h-[min(100%,42rem)] min-h-0 w-full"
        :class="sideClass"
      >
        <slot name="right" />
      </div>
    </div>

    <!-- Compact Overlay Drawer (full-height safe area, never trapped in edge insets) -->
    <Transition
      enter-active-class="transition-opacity duration-180 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-140 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-if="compact && activeDrawer"
        class="absolute inset-0 z-40 flex p-2.5 pb-[var(--nav-safe-bottom)]"
        :class="activeDrawer === 'left' ? 'justify-start' : 'justify-end'"
      >
        <button
          type="button"
          :aria-label="drawerBackdropLabel"
          class="absolute inset-0 h-full w-full bg-black/60 backdrop-blur-[2px]"
          @click="closeDrawer"
        />

        <div
          class="relative z-10 flex h-full max-h-[38rem] w-[min(calc(100%-0.5rem),22.5rem)] min-w-0 flex-col"
          :class="sideClass"
        >
          <slot v-if="activeDrawer === 'left'" name="left" />
          <slot v-else-if="activeDrawer === 'right'" name="right" />
        </div>
      </div>
    </Transition>

    <!-- Screen-level Overlays (toasts, dev debug panels, etc.) -->
    <slot name="overlays" />
  </div>
</template>

<style scoped>
.workbench-topbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: start;
  gap: 0.5rem;
  padding-inline: max(0.75rem, env(safe-area-inset-left, 0px)) max(0.75rem, env(safe-area-inset-right, 0px));
  padding-top: env(safe-area-inset-top, 0px);
}

.workbench-actions {
  grid-column: 1;
  justify-self: start;
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-width: 0;
  padding-top: 0.5rem;
}

.workbench-topbar.is-compact .workbench-actions {
  padding-top: 3.125rem;
}

.workbench-header {
  grid-column: 2;
  justify-self: center;
  min-width: 0;
}

@media (max-width: 640px) {
  .workbench-topbar {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.25rem;
    padding-top: env(safe-area-inset-top, 0px);
  }

  .workbench-header {
    order: 1;
  }

  .workbench-actions,
  .workbench-topbar.is-compact .workbench-actions {
    order: 2;
    justify-content: center;
    padding-top: 0;
  }
}

@media (max-height: 540px) {
  .workbench-topbar.is-compact .workbench-actions {
    padding-top: 2.125rem;
  }
}
</style>
