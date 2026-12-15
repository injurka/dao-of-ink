<script setup lang="ts">
import type { ScrollMapNodeView } from '~/04.features/research/types'
import { computed } from 'vue'

interface Props {
  node: ScrollMapNodeView
}

const props = defineProps<Props>()

const emit = defineEmits<{
  select: [nodeId: string]
}>()

const subtitle = computed(() => {
  if (props.node.status === 'locked-merchant')
    return 'У Странствующего монаха'

  if (props.node.scroll.studyUnlock)
    return `Глава HSK ${props.node.scroll.studyUnlock.level} · ${props.node.chapterOpenedCount}/${props.node.scroll.studyUnlock.opened}`

  return 'Скрыто в тумане'
})

const progressRatio = computed(() => {
  const unlock = props.node.scroll.studyUnlock

  if (!unlock || unlock.opened <= 0)
    return 0

  return Math.min(1, props.node.chapterOpenedCount / unlock.opened)
})
</script>

<template>
  <button
    type="button"
    class="glimpse-island group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center rounded-full border-0 bg-transparent p-0 text-center outline-none"
    :class="{ 'is-selected': node.isSelected }"
    :style="{
      left: `${node.x}px`,
      top: `${node.y}px`,
      width: `${node.radius * 2}px`,
      height: `${node.radius * 2}px`,
    }"
    :aria-label="`Загадочный свиток в тумане. ${subtitle}`"
    @click="emit('select', node.id)"
  >
    <!-- Smooth, symmetrical sage-mist aura (fades fully to transparent before edge, no blur clipping) -->
    <span class="mist-aura pointer-events-none absolute inset-[-12%] rounded-full" aria-hidden="true" />

    <!-- Delicate symmetrical Daoist seal rings -->
    <svg
      viewBox="0 0 240 240"
      class="mist-svg pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <circle
        cx="120"
        cy="120"
        r="96"
        fill="none"
        stroke="#b9ccb9"
        stroke-width="1"
        stroke-dasharray="2 10"
        opacity="0.22"
      />
      <circle
        cx="120"
        cy="120"
        r="74"
        fill="none"
        stroke="#d4be8e"
        stroke-width="1.35"
        stroke-dasharray="5 8"
        class="glimpse-ring"
      />
    </svg>

    <!-- Mysterious sealed emblem emerging from the mist -->
    <span class="glimpse-core relative z-10 flex size-36 flex-col items-center justify-center rounded-full border border-[#d6c294]/40 bg-[#16221b]/90 shadow-[0_0_38px_rgba(162,198,172,0.16)] transition-all duration-300 group-hover:scale-105 group-hover:border-amber-200/65 group-hover:shadow-[0_0_48px_rgba(226,188,108,0.28)]">
      <span
        v-if="node.status === 'locked-merchant'"
        lang="zh"
        class="text-4xl font-semibold leading-none text-amber-200/85 transition-transform duration-300 group-hover:scale-110"
        aria-hidden="true"
      >秘</span>
      <span
        v-else
        class="i-mdi-yin-yang text-5xl text-[#c9d9cb]/80 transition-transform duration-500 group-hover:rotate-45 group-hover:text-amber-200/90"
        aria-hidden="true"
      />
      <span class="mt-2 text-xs font-medium tracking-[0.14em] text-amber-100/80 uppercase">
        В тумане
      </span>
    </span>

    <!-- Subtle hint caption -->
    <span class="relative z-10 mt-4 flex flex-col items-center gap-1.5 rounded-xl border border-[#d6c294]/25 bg-[#141e18]/92 px-4 py-2 shadow-lg transition-colors group-hover:border-amber-200/45">
      <span class="whitespace-nowrap text-sm font-medium text-[#e8dfc9]">
        {{ node.status === 'locked-merchant' ? 'Тайный свиток' : 'Нераскрытый свиток' }}
      </span>
      <span class="whitespace-nowrap text-xs text-[#b4c5b7]">
        {{ subtitle }}
      </span>
      <span
        v-if="node.scroll.studyUnlock"
        class="h-1 w-28 overflow-hidden rounded-full bg-white/10"
        aria-hidden="true"
      >
        <span
          class="block h-full rounded-full bg-linear-to-r from-emerald-400/70 to-amber-300/85 transition-all duration-300"
          :style="{ width: `${Math.round(progressRatio * 100)}%` }"
        />
      </span>
    </span>
  </button>
</template>

<style scoped>
.glimpse-island {
  cursor: pointer;
}

.mist-aura {
  background: radial-gradient(
    circle at 50% 50%,
    rgba(164, 198, 173, 0.14) 0%,
    rgba(116, 152, 128, 0.08) 34%,
    rgba(72, 102, 84, 0.04) 54%,
    transparent 70%
  );
  animation: mist-breathe 8s ease-in-out infinite;
}

.glimpse-ring {
  opacity: 0.42;
  transform-origin: 120px 120px;
  animation: slow-orbit 54s linear infinite;
}

.glimpse-island:hover .mist-aura,
.glimpse-island.is-selected .mist-aura {
  background: radial-gradient(
    circle at 50% 50%,
    rgba(228, 196, 124, 0.18) 0%,
    rgba(142, 184, 154, 0.1) 38%,
    rgba(72, 102, 84, 0.04) 56%,
    transparent 72%
  );
}

.glimpse-island.is-selected .glimpse-core {
  border-color: rgba(246, 208, 126, 0.78);
  box-shadow:
    0 0 0 4px rgba(235, 192, 102, 0.18),
    0 0 44px rgba(235, 192, 102, 0.28);
}

@keyframes mist-breathe {
  0%,
  100% {
    transform: scale(0.97);
    opacity: 0.8;
  }
  50% {
    transform: scale(1.03);
    opacity: 1;
  }
}

@keyframes slow-orbit {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mist-aura,
  .glimpse-ring {
    animation: none;
  }
}
</style>
