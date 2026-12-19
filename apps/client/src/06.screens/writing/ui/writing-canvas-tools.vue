<script setup lang="ts">
interface Props {
  strokeCount: number
  hasGuide: boolean
}

defineProps<Props>()
const emit = defineEmits<{ undo: [], clear: [] }>()
const showGrid = defineModel<boolean>('grid', { required: true })
const showGuide = defineModel<boolean>('guide', { required: true })
</script>

<template>
  <div
    class="writing-side-rail inline-flex flex-col items-center gap-1 rounded-2xl border border-amber-200/18 bg-[#18130e]/84 p-1.5 shadow-[0_12px_30px_rgba(3,8,20,0.45)] backdrop-blur-md"
    role="toolbar"
    aria-orientation="vertical"
    aria-label="Инструменты холста"
  >
    <button
      type="button"
      class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-stone-200 transition-all hover:border-amber-200/25 hover:bg-white/6 hover:text-amber-100 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
      aria-label="Назад"
      aria-keyshortcuts="Control+Z Meta+Z"
      :disabled="strokeCount === 0"
      @click="emit('undo')"
    >
      <span class="i-mdi-undo text-base" aria-hidden="true" />
    </button>

    <button
      type="button"
      class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-stone-200 transition-all hover:border-rose-400/35 hover:bg-rose-950/40 hover:text-rose-200 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
      aria-label="Стереть"
      aria-keyshortcuts="Escape"
      :disabled="strokeCount === 0"
      @click="emit('clear')"
    >
      <span class="i-mdi-eraser text-base" aria-hidden="true" />
    </button>

    <span class="my-0.5 h-px w-5 bg-white/10" aria-hidden="true" />

    <button
      type="button"
      class="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-all active:scale-95"
      :class="showGrid
        ? 'border-amber-300/35 bg-amber-400/18 text-amber-100'
        : 'border-transparent text-stone-400 hover:bg-white/6 hover:text-stone-200'"
      aria-label="Сетка"
      :aria-pressed="showGrid"
      @click="showGrid = !showGrid"
    >
      <span class="i-mdi-grid text-base" aria-hidden="true" />
    </button>

    <button
      v-if="hasGuide"
      type="button"
      class="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-all active:scale-95"
      :class="showGuide
        ? 'border-amber-300/35 bg-amber-400/18 text-amber-100'
        : 'border-transparent text-stone-400 hover:bg-white/6 hover:text-stone-200'"
      aria-label="Трафарет"
      :aria-pressed="showGuide"
      @click="showGuide = !showGuide"
    >
      <span
        class="text-base"
        :class="showGuide ? 'i-mdi-eye-outline' : 'i-mdi-eye-off-outline'"
        aria-hidden="true"
      />
    </button>
  </div>
</template>
