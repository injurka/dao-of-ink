<script setup lang="ts">
interface Props {
  /** SVG-путь связи снизу вверх. */
  path: string
  /** id градиента, объявленного в родительском <defs>. */
  gradientId: string
  lit?: boolean
  /** Составляющая не открыта — линия пунктирная. */
  dashed?: boolean
  variant?: boolean
  /** Родословная подсвечена, а эта связь вне её. */
  dim?: boolean
  /** Древо растёт: связь прорисовывается снизу вверх. */
  entering?: boolean
  /** Задержка прорисовки при росте древа, мс. */
  delay?: number
}

const props = withDefaults(defineProps<Props>(), {
  lit: false,
  dashed: false,
  dim: false,
  entering: false,
  delay: 0,
})
</script>

<template>
  <path
    :d="path"
    pathLength="1"
    fill="none"
    :stroke="`url(#${props.gradientId})`"
    stroke-width="1.6"
    stroke-linecap="round"
    class="treatise-link"
    :class="{
      'treatise-link--entering': props.entering,
      'treatise-link--lit': props.lit,
      'treatise-link--dashed': props.dashed,
      'treatise-link--variant': props.variant,
      'treatise-link--dim': props.dim,
    }"
    :style="props.lit ? undefined : { animationDelay: `${props.delay}ms` }"
  />
</template>

<style scoped>
.treatise-link {
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  opacity: 0.9;
  transition:
    opacity 0.2s ease,
    stroke-width 0.2s ease;
}

/* Рост древа: линия прорисовывается снизу вверх один раз. */
.treatise-link--entering {
  stroke-dashoffset: 1;
  animation: treatise-link-draw 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.treatise-link--dashed {
  stroke-dasharray: 0.028 0.022;
  stroke-dashoffset: 0;
  opacity: 0.55;
  animation: none;
}

.treatise-link--dashed.treatise-link--entering {
  animation: treatise-link-fade 0.6s ease-out backwards;
}

/* Родословная: связь наливается золотом, и по ней бежит свет. */
.treatise-link--lit {
  stroke: #fde68a;
  stroke-width: 2.4;
  stroke-dasharray: 0.16 0.04;
  opacity: 1;
  filter: drop-shadow(0 0 4px rgba(253, 230, 138, 0.55));
  animation: treatise-link-flow 0.9s linear infinite;
}

.treatise-link--variant {
  stroke: #67e8d0;
  stroke-dasharray: 0.1 0.07;
  stroke-width: 2;
  stroke-dashoffset: 0;
  opacity: 1;
  animation: none;
  filter: none;
}

.treatise-link--dim {
  opacity: 0.16;
}

@keyframes treatise-link-draw {
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes treatise-link-fade {
  from {
    opacity: 0;
  }
}

@keyframes treatise-link-flow {
  to {
    stroke-dashoffset: -0.2;
  }
}

@media (prefers-reduced-motion: reduce) {
  .treatise-link {
    stroke-dashoffset: 0;
    animation: none;
  }
}
</style>
