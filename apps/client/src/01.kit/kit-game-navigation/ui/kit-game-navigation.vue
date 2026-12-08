<template>
  <div class="game-navigation pointer-events-auto relative inline-flex max-w-[calc(100vw-0.75rem)] items-center gap-1 rounded-2xl border border-amber-200/20 bg-[#17120d]/92 p-1.5 shadow-[0_14px_38px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,226,170,0.12)] backdrop-blur-xl">
    <!-- Subtle traditional gold corner accents -->
    <span class="game-navigation-accent pointer-events-none absolute left-2 top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-amber-300/25" aria-hidden="true" />
    <span class="game-navigation-accent pointer-events-none absolute right-2 top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-amber-300/25" aria-hidden="true" />
    <div class="game-navigation-track flex items-center gap-1 px-1.5">
      <slot />
    </div>
  </div>
</template>

<style scoped>
@media (max-height: 540px) {
  .game-navigation {
    padding: 2px;
    border-radius: 13px;
  }
}

@media (max-width: 480px) {
  .game-navigation {
    width: calc(100vw - 0.75rem);
    padding: 0.25rem;
  }

  .game-navigation-accent {
    display: none;
  }

  .game-navigation-track {
    width: 100%;
    gap: 0.125rem;
    padding-inline: 0.125rem;
  }
}
</style>
