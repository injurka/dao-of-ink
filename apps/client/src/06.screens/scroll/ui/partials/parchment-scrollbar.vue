<script setup lang="ts">
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'

const emit = defineEmits<{
  (e: 'ready', element: HTMLElement | null): void
  (e: 'scroll', event: Event): void
}>()

function onReady(element: HTMLElement | null) {
  emit('ready', element)
}

function onScroll(event: Event) {
  emit('scroll', event)
}
</script>

<template>
  <KitScrollbar
    class="parchment-scrollbar"
    variant="parchment"
    @ready="onReady"
    @scroll="onScroll"
  >
    <slot />
  </KitScrollbar>
</template>
