<script setup lang="ts">
interface Props {
  ringAccentColor?: string
}

withDefaults(defineProps<Props>(), {
  ringAccentColor: '#9a7445',
})
</script>

<template>
  <div class="parchment-frame relative aspect-square rounded-full border-2">
    <div class="parchment-surface relative h-full w-full overflow-hidden rounded-full border">
      <svg viewBox="0 0 100 100" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          :stroke="ringAccentColor"
          stroke-width="0.6"
          stroke-dasharray="2.5 2"
          opacity="0.6"
          class="parchment-ring"
        />
        <slot name="geometry" />
      </svg>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.parchment-frame {
  background: var(--parchment-frame, radial-gradient(circle at 50% 45%, #372518 0%, #22160e 72%, #150e09 100%));
}

.parchment-surface {
  background: var(--parchment-surface, radial-gradient(circle at 48% 44%, #f5ebd4 0%, #e5d2ae 68%, #cfb589 100%));
  border-color: var(--parchment-edge, rgb(69 26 3 / 0.5));
  box-shadow: inset 0 0 32px var(--parchment-shadow, rgb(72 37 15 / 0.34));
}

.parchment-ring {
  transform-origin: 50px 50px;
  animation: parchment-rotate 42s linear infinite;
}

@keyframes parchment-rotate {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .parchment-ring {
    animation: none;
  }
}
</style>
