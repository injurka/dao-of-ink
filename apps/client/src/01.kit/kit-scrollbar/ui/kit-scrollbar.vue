<script setup lang="ts">
import SimpleBar from 'simplebar'
import 'simplebar/dist/simplebar.css'

const props = withDefaults(defineProps<{
  variant?: 'parchment' | 'ink'
}>(), {
  variant: 'parchment',
})
const emit = defineEmits<{
  (event: 'ready', element: HTMLElement | null): void
  (event: 'scroll', eventObject: Event): void
}>()

const root = ref<HTMLElement | null>(null)
let simplebar: SimpleBar | undefined
let scrollElement: HTMLElement | null = null

function onScroll(event: Event) {
  emit('scroll', event)
}

onMounted(() => {
  if (!root.value)
    return

  simplebar = new SimpleBar(root.value, { autoHide: false, scrollbarMinSize: 56 })
  scrollElement = simplebar.getScrollElement()
  scrollElement?.addEventListener('scroll', onScroll, { passive: true })
  emit('ready', scrollElement)
})
onBeforeUnmount(() => {
  scrollElement?.removeEventListener('scroll', onScroll)
  simplebar?.unMount()
  emit('ready', null)
})
</script>

<template>
  <div ref="root" class="kit-scrollbar" :class="`kit-scrollbar--${props.variant}`">
    <div class="kit-scrollbar-content">
      <slot />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.kit-scrollbar {
  position: relative;
  min-width: 0;
  min-height: 0;

  :deep(.simplebar-content-wrapper) {
    overscroll-behavior: contain;
    touch-action: pan-x pan-y pinch-zoom;
    overflow-anchor: none;
  }

  :deep(.simplebar-track.simplebar-vertical) {
    width: 14px;
    top: 3px;
    bottom: 8px;
    border-radius: 999px;

    &::before {
      content: '';
      position: absolute;
      inset: 0 6px;
      border-radius: inherit;
      pointer-events: none;
    }
  }

  :deep(.simplebar-track.simplebar-horizontal) {
    height: 14px;
    left: 8px;
    right: 8px;
    border-radius: 999px;

    &::before {
      content: '';
      position: absolute;
      inset: 6px 0;
      border-radius: inherit;
      pointer-events: none;
    }
  }

  :deep(.simplebar-track .simplebar-scrollbar::before) {
    border-radius: 999px;
    opacity: 1;
    transition:
      background-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  :deep(.simplebar-track.simplebar-vertical .simplebar-scrollbar::before) {
    top: 2px;
    bottom: 2px;
    left: 4px;
    right: 4px;
  }

  :deep(.simplebar-track.simplebar-horizontal .simplebar-scrollbar::before) {
    top: 4px;
    bottom: 4px;
    left: 2px;
    right: 2px;
  }

  &--parchment {
    :deep(.simplebar-track::before) {
      background: #69422126;
    }

    :deep(.simplebar-track .simplebar-scrollbar::before) {
      background: #80512e;
      box-shadow: inset 0 0 0 1px #efd9b033;
    }

    :deep(.simplebar-track:hover .simplebar-scrollbar::before) {
      background: #694221;
      box-shadow:
        inset 0 0 0 1px #efd9b04d,
        0 0 4px #48250f26;
    }

    &.simplebar-dragging :deep(.simplebar-track .simplebar-scrollbar::before) {
      background: #48250f;
    }
  }

  &--ink {
    :deep(.simplebar-track::before) {
      background: #d0a66318;
    }

    :deep(.simplebar-track .simplebar-scrollbar::before) {
      background: #a68150;
      box-shadow:
        inset 0 0 0 1px #f5d49340,
        0 1px 4px #00000050;
    }

    :deep(.simplebar-track:hover .simplebar-scrollbar::before) {
      background: #e0b76e;
      box-shadow:
        inset 0 0 0 1px #ffedbd80,
        0 0 8px #c8954a40;
    }

    &.simplebar-dragging :deep(.simplebar-track .simplebar-scrollbar::before) {
      background: #f0ca7e;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .kit-scrollbar :deep(.simplebar-track .simplebar-scrollbar::before) {
    transition: none;
  }
}
</style>
