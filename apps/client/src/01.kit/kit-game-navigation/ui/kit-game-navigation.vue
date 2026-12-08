<template>
  <div class="game-navigation pointer-events-auto relative inline-flex items-center gap-1 rounded-2xl border border-amber-200/20 bg-[#17120d]/92 p-1.5 shadow-[0_14px_38px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,226,170,0.12)] backdrop-blur-xl">
    <!-- Subtle traditional gold corner accents -->
    <span class="pointer-events-none absolute left-2 top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-amber-300/25" aria-hidden="true" />
    <span class="pointer-events-none absolute right-2 top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-amber-300/25" aria-hidden="true" />
    <div class="flex items-center gap-1 px-1.5">
      <slot />
    </div>
  </div>
</template>

<style scoped>
@media (max-height: 540px) {
  .game-navigation {
    padding: 3px;
    border-radius: 14px;
  }
}
</style>
