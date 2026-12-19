<script setup lang="ts">
interface Props {
  active: boolean
  label: string
  icon: string
  hanzi?: string
  badge?: number | string | null
  badgeTone?: 'amber' | 'vermilion' | 'sky'
  recommended?: boolean
  disabled?: boolean
}

defineProps<Props>()
</script>

<template>
  <button
    type="button"
    :disabled="disabled"
    class="game-nav-item group relative inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 disabled:pointer-events-none disabled:opacity-35"
    :class="active
      ? 'border-amber-300/45 bg-gradient-to-b from-amber-400/22 to-amber-800/18 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.16),inset_0_1px_0_rgba(255,232,184,0.22)]'
      : 'border-transparent bg-transparent text-stone-400 hover:border-amber-200/12 hover:bg-white/[0.04] hover:text-amber-100/90'"
    :aria-current="active ? 'page' : undefined"
    :aria-label="label"
  >
    <span
      class="game-nav-icon text-base transition-transform duration-200"
      :class="[disabled && !active ? 'i-mdi-lock-outline text-stone-500' : icon, active ? 'text-amber-300 scale-105' : 'text-stone-400 group-hover:text-amber-200/90']"
      aria-hidden="true"
    />
    <span class="game-nav-label whitespace-nowrap">{{ label }}</span>
    <span
      v-if="hanzi"
      class="game-nav-hanzi hidden text-[10px] font-normal sm:inline"
      :class="active ? 'text-amber-200/75' : 'text-stone-500 group-hover:text-stone-400'"
      aria-hidden="true"
    >
      {{ hanzi }}
    </span>

    <!-- Subtle phase/activity badge -->
    <span
      v-if="badge !== undefined && badge !== null && badge !== '' && badge !== 0"
      :data-text-badge="typeof badge === 'string' || undefined"
      class="game-nav-badge inline-flex min-w-[1.15rem] items-center justify-center rounded-full border px-1 py-0.25 font-mono text-[10px] font-bold leading-none transition-transform"
      :class="[
        badgeTone === 'vermilion'
          ? 'border-rose-400/55 bg-[#c9402e]/90 text-amber-50'
          : badgeTone === 'sky'
            ? 'border-sky-300/45 bg-sky-500/25 text-sky-100'
            : 'border-amber-300/45 bg-amber-400/22 text-amber-100',
        recommended && !active ? 'shadow-[0_0_10px_rgba(245,158,11,0.45)]' : '',
      ]"
    >
      {{ badge }}
    </span>

    <!-- Vermilion seal indicator for active screen -->
    <span
      v-if="active"
      class="pointer-events-none absolute -bottom-[3px] left-1/2 h-1 w-5 -translate-x-1/2 rounded-full bg-[#c9402e] shadow-[0_0_8px_rgba(201,64,46,0.8)]"
      aria-hidden="true"
    />
  </button>
</template>

<style scoped>
@media (max-height: 540px) {
  .game-nav-item {
    gap: 5px;
    padding: 4px 9px;
    min-height: 34px;
    font-size: 10.5px;
    border-radius: 10px;
  }

  .game-nav-icon {
    font-size: 0.744rem;
  }

  .game-nav-hanzi {
    display: none !important;
  }
}

@media (max-width: 480px) {
  .game-nav-item {
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
    justify-content: center;
    gap: 0.125rem;
    padding: 0.35rem 0.2rem;
    font-size: 0.65rem;
    min-height: 40px;
    line-height: 1.1;
  }

  .game-nav-icon {
    font-size: 0.808rem;
  }

  .game-nav-item:has([data-text-badge]) .game-nav-icon {
    display: none;
  }

  .game-nav-badge[data-text-badge] {
    position: static;
    order: -1;
    min-height: 0.9rem;
    font-size: 0.58rem;
  }

  .game-nav-label {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .game-nav-hanzi {
    display: none !important;
  }

  .game-nav-badge {
    position: absolute;
    top: 0.15rem;
    right: 0.2rem;
    min-width: 0.95rem;
    padding: 0 0.2rem;
    font-size: 7.65px;
  }
}
</style>
