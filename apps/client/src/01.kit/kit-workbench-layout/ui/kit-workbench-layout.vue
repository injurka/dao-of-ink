<script setup lang="ts">
export type WorkbenchDrawerSide = 'left' | 'right' | null

interface Props {
  compact: boolean
  activeDrawer?: WorkbenchDrawerSide
  dockedRight?: boolean
  splitDrawer?: boolean
  mainClass?: string
  sideClass?: string
  wideSides?: boolean
  drawerBackdropLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  activeDrawer: null,
  dockedRight: false,
  splitDrawer: false,
  mainClass: '',
  sideClass: '',
  wideSides: false,
  drawerBackdropLabel: 'Закрыть панель',
})

const emit = defineEmits<{
  'update:activeDrawer': [value: WorkbenchDrawerSide]
}>()

const slots = useSlots()

const isDockedMode = computed(() => props.compact && props.dockedRight)
const isSplitDrawerActive = computed(() => props.compact && !props.dockedRight && props.splitDrawer && props.activeDrawer !== null)
const isOverlayDrawerActive = computed(() => props.compact && !props.dockedRight && !props.splitDrawer && props.activeDrawer !== null)

watch([() => props.compact, () => props.dockedRight], ([isCompact, isDocked]) => {
  if ((!isCompact || isDocked) && props.activeDrawer)
    emit('update:activeDrawer', null)
})

function closeDrawer() {
  emit('update:activeDrawer', null)
}
</script>

<template>
  <div
    class="workbench-shell relative flex h-full w-full flex-col overflow-hidden"
    :class="{ 'is-wide-sides': wideSides, 'is-docked': isDockedMode }"
  >
    <!-- Atmospheric Background Layer -->
    <slot name="backdrop" />

    <!-- Subtle Split-Mode Backdrop (dims background without blurring or blocking the active workspace) -->
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-150 ease-in"
      leave-to-class="opacity-0"
    >
      <button
        v-if="isSplitDrawerActive"
        type="button"
        :aria-label="drawerBackdropLabel"
        class="absolute inset-0 z-[5] h-full w-full bg-black/35"
        @click="closeDrawer"
      />
    </Transition>

    <!-- Top Bar in Normal Flow (never collides with workspace) -->
    <div
      class="workbench-topbar pointer-events-none relative z-20 shrink-0"
      :class="{ 'is-compact': compact && !isDockedMode, 'is-docked': isDockedMode }"
    >
      <div
        v-if="slots.actions && !isDockedMode"
        class="workbench-actions pointer-events-auto"
      >
        <slot name="actions" />
      </div>

      <div class="workbench-header pointer-events-auto">
        <slot name="header" />
      </div>
    </div>

    <!-- Main Workspace Row (centered between header and bottom ScreenNavigation) -->
    <div
      class="workbench-stage relative z-10 mx-auto min-h-0 w-full flex-1 pb-[var(--nav-safe-bottom)] pt-[clamp(0.45rem,1.4dvh,1rem)]"
      :class="[
        isDockedMode
          ? 'is-docked-stage grid items-center'
          : compact
            ? 'is-compact-stage flex items-center justify-center'
            : wideSides
              ? 'grid max-w-[98rem] grid-cols-[minmax(18rem,24.5rem)_minmax(0,1fr)_minmax(18rem,24.5rem)] items-center gap-[clamp(1.25rem,3vw,3rem)]'
              : 'grid max-w-[94rem] grid-cols-[minmax(16.5rem,20.5rem)_minmax(0,1fr)_minmax(16.5rem,20.5rem)] items-center gap-[clamp(1.5rem,3.4vw,3.5rem)]',
        isSplitDrawerActive ? 'pointer-events-none' : '',
        isSplitDrawerActive && activeDrawer === 'left' ? 'is-split-left' : '',
        isSplitDrawerActive && activeDrawer === 'right' ? 'is-split-right' : '',
      ]"
    >
      <!-- Desktop Left Panel -->
      <div
        v-if="!compact && slots.left"
        class="col-start-1 flex h-[min(100%,42rem)] min-h-0 w-full"
        :class="sideClass"
      >
        <slot name="left" />
      </div>

      <!-- Docked Left Utility Slot (mobile landscape, hugs centered canvas) -->
      <div
        v-if="isDockedMode && slots['docked-left']"
        class="col-start-1 flex h-full min-h-0 w-full items-center justify-end"
      >
        <slot name="docked-left" />
      </div>

      <!-- Center Workbench -->
      <div
        class="workbench-center flex min-h-0 min-w-0 items-center justify-center"
        :class="[
          isDockedMode
            ? 'col-start-2 h-full w-full justify-self-center'
            : compact
              ? 'h-full w-full'
              : 'col-start-2 h-[min(100%,42rem)] w-full justify-self-center',
          mainClass,
        ]"
      >
        <slot />
      </div>

      <!-- Docked Right Panel (mobile landscape, anchored to right track while center stays dead-center) -->
      <div
        v-if="isDockedMode && (slots['docked-right'] || slots.right)"
        class="workbench-docked-right col-start-3 flex h-full min-h-0 w-full justify-self-end"
        :class="sideClass"
      >
        <slot name="docked-right">
          <slot name="right" />
        </slot>
      </div>

      <!-- Desktop Right Panel -->
      <div
        v-if="!compact && slots.right"
        class="col-start-3 flex h-[min(100%,42rem)] min-h-0 w-full"
        :class="sideClass"
      >
        <slot name="right" />
      </div>

      <!-- Split Compact Drawer (left) -->
      <Transition
        enter-active-class="workbench-split-drawer-enter"
        enter-from-class="opacity-0 -translate-x-5"
        leave-active-class="workbench-split-drawer-leave"
        leave-to-class="opacity-0 -translate-x-5"
      >
        <div
          v-if="isSplitDrawerActive && activeDrawer === 'left'"
          class="workbench-split-drawer is-left pointer-events-auto absolute z-30 flex min-w-0 flex-col"
          :class="sideClass"
        >
          <slot name="left" />
        </div>
      </Transition>

      <!-- Split Compact Drawer (right) -->
      <Transition
        enter-active-class="workbench-split-drawer-enter"
        enter-from-class="opacity-0 translate-x-5"
        leave-active-class="workbench-split-drawer-leave"
        leave-to-class="opacity-0 translate-x-5"
      >
        <div
          v-if="isSplitDrawerActive && activeDrawer === 'right'"
          class="workbench-split-drawer is-right pointer-events-auto absolute z-30 flex min-w-0 flex-col"
          :class="sideClass"
        >
          <slot name="right" />
        </div>
      </Transition>
    </div>

    <!-- Compact Overlay Drawer (narrow viewports or non-split screens; always clears global HUD & nav) -->
    <Transition
      enter-active-class="transition-opacity duration-180 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-140 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOverlayDrawerActive"
        class="absolute inset-0 z-40 flex pt-[var(--hud-safe-top)] pb-[var(--nav-safe-bottom)] pl-[max(0.625rem,env(safe-area-inset-left,0px))] pr-[max(0.625rem,env(safe-area-inset-right,0px))]"
        :class="activeDrawer === 'left' ? 'justify-start' : 'justify-end'"
      >
        <button
          type="button"
          :aria-label="drawerBackdropLabel"
          class="absolute inset-0 h-full w-full bg-black/60 backdrop-blur-[2px]"
          @click="closeDrawer"
        />

        <div
          class="relative z-10 flex h-full max-h-[38rem] min-w-0 flex-col"
          :class="[wideSides ? 'w-[min(calc(100%-0.5rem),25rem)]' : 'w-[min(calc(100%-0.5rem),22.5rem)]', sideClass]"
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
.workbench-shell {
  --stage-edge-left: max(clamp(0.75rem, 2.6vw, 2.75rem), env(safe-area-inset-left, 0px));
  --stage-edge-right: max(clamp(0.75rem, 2.6vw, 2.75rem), env(safe-area-inset-right, 0px));
  --drawer-edge-left: max(0.75rem, env(safe-area-inset-left, 0px));
  --drawer-edge-right: max(0.75rem, env(safe-area-inset-right, 0px));
  --split-drawer-width: min(44vw, 21.5rem);
  --docked-stage-height: calc(100dvh - var(--hud-safe-top) - var(--nav-safe-bottom) - 0.85rem);
  --docked-center-size: min(var(--docked-stage-height), 23.5rem);
  --docked-side-min: 15.25rem;
  --docked-side-max: 20.5rem;
}

.workbench-shell.is-wide-sides {
  --split-drawer-width: min(46vw, 24rem);
  --docked-side-min: 16rem;
  --docked-side-max: 21.5rem;
}

.workbench-topbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: start;
  gap: 0.5rem;
  padding-inline: var(--drawer-edge-left) var(--drawer-edge-right);
  padding-top: env(safe-area-inset-top, 0px);
}

.workbench-topbar.is-docked {
  min-height: var(--hud-safe-top);
  align-items: center;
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

.workbench-actions:empty {
  display: none;
}

.workbench-topbar.is-compact .workbench-actions {
  padding-top: calc(var(--hud-safe-top) - env(safe-area-inset-top, 0px));
}

.workbench-header {
  grid-column: 2;
  justify-self: center;
  min-width: 0;
}

.workbench-stage {
  padding-left: var(--stage-edge-left);
  padding-right: var(--stage-edge-right);
}

.workbench-stage.is-docked-stage {
  grid-template-columns: minmax(0, 1fr) minmax(0, var(--docked-center-size)) minmax(var(--docked-side-min), 1fr);
  gap: clamp(0.5rem, 1.5vw, 1rem);
  padding-left: var(--drawer-edge-left);
  padding-right: var(--drawer-edge-right);
  padding-top: 0.2rem;
  padding-bottom: calc(var(--nav-safe-bottom) + 0.55rem);
}

.workbench-docked-right {
  max-width: var(--docked-side-max);
}

.workbench-stage.is-compact-stage {
  transition:
    padding-left 240ms cubic-bezier(0.22, 1, 0.36, 1),
    padding-right 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.workbench-stage.is-split-left {
  padding-left: calc(var(--split-drawer-width) + var(--drawer-edge-left) + 0.75rem);
}

.workbench-stage.is-split-right {
  padding-right: calc(var(--split-drawer-width) + var(--drawer-edge-right) + 0.75rem);
}

.workbench-split-drawer {
  top: clamp(0.35rem, 1dvh, 0.75rem);
  bottom: var(--nav-safe-bottom);
  width: var(--split-drawer-width);
  max-height: 38rem;
}

.workbench-split-drawer.is-left {
  left: var(--drawer-edge-left);
}

.workbench-split-drawer.is-right {
  right: var(--drawer-edge-right);
}

.workbench-split-drawer-enter {
  transition:
    opacity 200ms ease-out,
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.workbench-split-drawer-leave {
  transition:
    opacity 150ms ease-in,
    transform 180ms ease-in;
}

@media (max-width: 640px) and (min-height: 541px), (max-width: 559px) {
  .workbench-topbar {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.25rem;
    padding-top: 0;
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
  .workbench-shell {
    --drawer-edge-left: max(8px, env(safe-area-inset-left, 0px));
    --drawer-edge-right: max(8px, env(safe-area-inset-right, 0px));
    --split-drawer-width: min(45vw, 20.5rem);
  }

  .workbench-topbar {
    min-height: var(--hud-safe-top);
    align-items: center;
  }

  .workbench-stage {
    padding-top: 0.3rem;
    padding-bottom: calc(var(--nav-safe-bottom) + 0.55rem);
  }

  .workbench-stage.is-docked-stage {
    padding-top: 0.15rem;
    padding-bottom: calc(var(--nav-safe-bottom) + 0.55rem);
  }

  .workbench-split-drawer {
    top: 0.35rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .workbench-stage.is-compact-stage,
  .workbench-split-drawer-enter,
  .workbench-split-drawer-leave {
    transition: none;
  }
}
</style>
