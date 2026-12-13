<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { useKitCursor } from '../composables/use-kit-cursor'

defineProps<{ inDialog?: boolean }>()

const isTouchDevice = useMediaQuery('(hover: none), (pointer: coarse)')
const { x, y, isPointerDown, isDragging } = useKitCursor()
</script>

<template>
  <Teleport v-if="!isTouchDevice" to="body" :disabled="inDialog">
    <!-- Custom Ink Cursor (Dot + Focus Ring on Click) -->
    <div
      class="fixed inset-0 pointer-events-none z-[200] overflow-hidden transition-opacity duration-200"
      :class="[inDialog ? 'kit-cursor-dialog' : 'kit-cursor-global', isDragging ? 'opacity-0' : 'opacity-100']"
      aria-hidden="true"
    >
      <!-- Focus Ring: appears around the dot only while clicking -->
      <Transition
        enter-active-class="transition-all duration-150 ease-out"
        enter-from-class="scale-50 opacity-0"
        enter-to-class="scale-100 opacity-100"
        leave-active-class="transition-all duration-100 ease-in"
        leave-from-class="scale-100 opacity-100"
        leave-to-class="scale-125 opacity-0"
      >
        <div
          v-if="isPointerDown"
          class="fixed w-4 h-4 -ml-2 -mt-2 rounded-full pointer-events-none border border-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.45)] bg-amber-500/15"
          :style="{
            left: `${x}px`,
            top: `${y}px`,
          }"
        />
      </Transition>

      <!-- Inner Glowing Dot -->
      <div
        class="fixed w-2 h-2 -ml-1 -mt-1 rounded-full bg-amber-300 shadow-[0_0_8px_#f59e0b] pointer-events-none transition-transform duration-75"
        :class="isPointerDown ? 'scale-125 bg-amber-200' : 'scale-100'"
        :style="{
          left: `${x}px`,
          top: `${y}px`,
        }"
      />
    </div>
  </Teleport>
</template>

<style>
body:has(dialog:modal .kit-cursor-dialog) .kit-cursor-global,
.normal-cursor .kit-cursor-dialog {
  display: none;
}
</style>
