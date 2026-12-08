<script setup lang="ts">
interface Props {
  selected: boolean
}

defineProps<Props>()
</script>

<template>
  <button
    type="button"
    :aria-pressed="selected"
    class="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-35"
    :class="selected
      ? 'border-amber-300/30 bg-amber-400/18 text-amber-100'
      : 'border-transparent text-stone-400 enabled:hover:bg-white/5 enabled:hover:text-stone-200'"
  >
    <slot />
  </button>
</template>
