<script setup lang="ts">
import { getRevealScrollDelta } from '../lib/reveal-scroll'

defineProps<{
  label: string
}>()
defineExpose({ reveal })

const viewport = useTemplateRef<HTMLElement>('viewport')

function reveal(element: HTMLElement | null) {
  const scroller = viewport.value

  if (!element || !scroller?.contains(element))
    return

  const rect = element.getBoundingClientRect()
  const top = scroller.getBoundingClientRect().top + scroller.clientTop
  const bottom = top + scroller.clientHeight

  // Keep the game scene stationary, even if a parent has overflow: hidden.
  scroller.scrollTop += getRevealScrollDelta(rect, { top, bottom })
}
</script>

<template>
  <div
    ref="viewport"
    class="kit-panel-scroll"
    role="region"
    :aria-label="label"
    tabindex="0"
  >
    <slot />
  </div>
</template>

<style scoped>
.kit-panel-scroll {
  position: relative;
  flex: 0 1 auto;
  min-height: 0;
  min-width: 0;
  overflow: hidden auto;
  overscroll-behavior: contain;
  touch-action: pan-y pinch-zoom;
  overflow-wrap: anywhere;
  scrollbar-width: thin;
  scrollbar-color: #9a6b3e #d8be91;
  padding: 3px;
  margin-inline: -3px;
}

.kit-panel-scroll:focus-visible {
  outline: 2px solid #9a6b3e;
  outline-offset: -2px;
}
</style>
