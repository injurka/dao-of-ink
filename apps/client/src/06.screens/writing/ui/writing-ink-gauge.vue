<script setup lang="ts">
const props = defineProps<{
  ink: number
  capacity: number
  unlimited?: boolean
}>()

const gain = ref(0)
const pulse = ref(0)
const level = computed(() => `${props.unlimited ? 100 : 100 * props.ink / props.capacity}%`)

watch(() => props.ink, (ink, previous) => {
  gain.value = Math.max(0, ink - previous)

  if (gain.value)
    pulse.value++
})
</script>

<template>
  <div
    class="flex shrink-0 flex-col items-center gap-1.5"
    role="meter"
    aria-label="Запас туши"
    :aria-valuenow="unlimited ? capacity : ink"
    :aria-valuemax="capacity"
    :aria-valuetext="unlimited ? 'Без расхода' : `${ink} из ${capacity}`"
  >
    <span
      v-if="gain"
      :key="pulse"
      class="ink-gain pointer-events-none absolute bottom-full z-1 whitespace-nowrap font-mono text-xs font-bold text-cyan-100"
      aria-hidden="true"
    >
      +{{ gain }}
    </span>
    <div
      class="ink-gauge relative h-28 w-10 overflow-hidden border border-sky-300/45 bg-[#081b30]/82 shadow-lg sm:h-36 sm:w-14"
      aria-hidden="true"
    >
      <div class="ink-reservoir">
        <div class="ink-liquid" :style="{ height: level }">
          <div v-if="ink || unlimited" class="ink-current" />
          <div v-if="gain" :key="pulse" class="ink-flash" />
        </div>
      </div>
      <span class="ink-ticks absolute inset-y-2.5 right-1.5 w-2 sm:w-2.5" />
      <span class="ink-major-ticks absolute inset-y-2.5 right-1.5 w-3.5 sm:w-4" />
    </div>
    <span class="whitespace-nowrap font-mono text-[11px] text-sky-100 sm:text-sm">{{ unlimited ? '∞' : `${ink}/${capacity}` }}</span>
  </div>
</template>

<style scoped>
.ink-gauge {
  --gauge-radius: 0.5rem;

  border-radius: var(--gauge-radius);
  box-shadow:
    inset 0 0 0 2px #08182790,
    0 4px 14px #040e2355;
}

.ink-reservoir {
  position: absolute;
  inset: 2px;
  overflow: hidden;
  border-radius: calc(var(--gauge-radius) - 3px);
}

.ink-liquid {
  position: absolute;
  inset: auto 0 0;
  max-height: 100%;
  overflow: hidden;
  background: linear-gradient(170deg, #21cbff, #098cf0 38%, #1339a9);
  transition: height 600ms cubic-bezier(0.18, 0.75, 0.25, 1);
}

.ink-liquid::before {
  position: absolute;
  z-index: 1;
  inset: 0 0 auto;
  height: 2px;
  background: #d3fbff;
  box-shadow: 0 0 7px 2px #77f0ff;
  content: '';
}

.ink-ticks {
  background: repeating-linear-gradient(to bottom, #e1faff75 0 1px, transparent 1px 12.5%);
}

.ink-major-ticks {
  background:
    linear-gradient(#e1faffcc, #e1faffcc) top / 100% 1px no-repeat,
    linear-gradient(#e1faffcc, #e1faffcc) center / 100% 1px no-repeat,
    linear-gradient(#e1faffcc, #e1faffcc) bottom / 100% 1px no-repeat;
}

.ink-current,
.ink-flash {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.ink-current {
  background:
    radial-gradient(circle at 22% 55%, #c4faffaa 0 1px, transparent 2px),
    radial-gradient(circle at 52% 85%, #c4faff99 0 1px, transparent 2px);
  background-size: 140% 72px;
  animation: ink-current 4.5s linear infinite;
}

.ink-flash {
  background: #d2faff;
  animation: ink-flash 720ms ease-out both;
}

.ink-gain {
  text-shadow: 0 0 8px #08bdff;
  animation: ink-gain 850ms ease-out both;
}

@keyframes ink-current {
  to {
    background-position: 0 -72px;
  }
}

@keyframes ink-flash {
  from {
    opacity: 0.35;
  }
  to {
    opacity: 0;
  }
}

@keyframes ink-gain {
  0% {
    transform: translateY(5px);
    opacity: 0;
  }
  20%,
  55% {
    opacity: 1;
  }
  100% {
    transform: translateY(-13px);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ink-liquid {
    transition: none;
  }
  .ink-current,
  .ink-flash,
  .ink-gain {
    animation: none;
  }
  .ink-flash,
  .ink-gain {
    display: none;
  }
}
</style>
