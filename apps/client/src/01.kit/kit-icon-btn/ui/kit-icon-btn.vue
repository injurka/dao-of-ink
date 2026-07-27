<script setup lang="ts">
interface Props {
  icon?: string
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl'
}

withDefaults(defineProps<Props>(), {
  icon: '',
  disabled: false,
  size: 'md',
})

const sizeClasses = {
  sm: 'w-8 h-8 text-lg',
  md: 'w-12 h-12 text-2xl',
  lg: 'w-16 h-16 text-3xl',
  xl: 'w-20 h-20 text-4xl',
}
</script>

<template>
  <button
    class="kit-icon-btn relative flex items-center justify-center transition-all duration-200 shrink-0 border-none bg-transparent outline-none p-0"
    :class="[
      sizeClasses[size],
      disabled
        ? 'opacity-50 cursor-not-allowed grayscale'
        : 'hover:scale-105 hover:brightness-110 active:scale-95 cursor-pointer drop-shadow-lg hover:drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]',
    ]"
    :disabled="disabled"
  >
    <!-- Background Texture Layer -->
    <div
      class="absolute inset-0 z-0 bg-[url('/textures/ui/btn-icon-normal.png')] bg-contain bg-center bg-no-repeat pointer-events-none"
    />

    <!-- Optional Highlight / Glow on Hover -->
    <div
      v-if="!disabled"
      class="absolute inset-0 z-0 opacity-0 hover:opacity-100 transition-opacity duration-300 rounded-lg pointer-events-none"
      style="box-shadow: inset 0 0 15px rgba(251, 191, 36, 0.4);"
    />

    <!-- Icon Layer -->
    <div
      v-if="icon"
      class="relative z-10 text-amber-50 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
      :class="icon"
    />

    <!-- Custom slot content if not using icon prop -->
    <div v-else class="relative z-10 w-full h-full flex items-center justify-center">
      <slot />
    </div>
  </button>
</template>
