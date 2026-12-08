<script setup lang="ts">
defineProps<{
  active: boolean
  label: string
  icon: string
  hanzi?: string
}>()
</script>

<template>
  <button
    type="button"
    class="game-nav-item group relative inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60"
    :class="active
      ? 'border-amber-300/45 bg-gradient-to-b from-amber-400/22 to-amber-800/18 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.16),inset_0_1px_0_rgba(255,232,184,0.22)]'
      : 'border-transparent bg-transparent text-stone-400 hover:border-amber-200/12 hover:bg-white/[0.04] hover:text-amber-100/90'"
    :aria-current="active ? 'page' : undefined"
    :aria-label="label"
  >
    <span
      class="game-nav-icon text-base transition-transform duration-200"
      :class="[icon, active ? 'text-amber-300 scale-105' : 'text-stone-400 group-hover:text-amber-200/90']"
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
    gap: 6px;
    padding: 5px 10px;
    font-size: 11px;
    border-radius: 10px;
  }

  .game-nav-icon {
    font-size: 0.9rem;
  }

  .game-nav-hanzi {
    display: none !important;
  }
}

@media (max-width: 460px) {
  .game-nav-item {
    gap: 0.25rem;
    padding: 0.55rem clamp(0.3rem, 1.6vw, 0.5rem);
    font-size: 0.64rem;
  }

  .game-nav-icon {
    font-size: 0.875rem;
  }
}

@media (max-width: 380px) {
  .game-nav-item {
    flex-direction: column;
    gap: 0.1rem;
    padding: 0.32rem 0.45rem;
  }
}
</style>
