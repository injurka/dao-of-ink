<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  subtitle?: string
  seal?: string
  placement?: 'overlay' | 'flow'
}>(), {
  placement: 'overlay',
})
</script>

<template>
  <header
    class="section-header z-20 flex flex-col items-center px-3 pt-2.5 pointer-events-none select-none sm:px-8 sm:pt-3.5"
    :class="placement === 'flow' ? 'relative shrink-0' : 'absolute inset-x-0 top-0'"
  >
    <div class="flex items-center gap-2.5">
      <span
        class="section-header-ornament hidden h-px w-8 bg-gradient-to-r from-transparent to-amber-200/80 sm:block"
        aria-hidden="true"
      />
      <span
        v-if="seal"
        aria-hidden="true"
        class="section-header-seal flex h-5 w-5 shrink-0 items-center justify-center rounded border border-amber-300/40 bg-[#b93324] text-[10px] font-bold leading-none text-amber-100 shadow"
      >
        {{ seal }}
      </span>
      <h1 class="section-header-title m-0 text-center text-lg font-bold tracking-[0.14em] text-[#fff3d6] drop-shadow-[0_2px_6px_rgba(24,10,2,0.85)] sm:text-2xl">
        {{ title }}
      </h1>
      <span
        class="section-header-ornament hidden h-px w-8 bg-gradient-to-l from-transparent to-amber-200/80 sm:block"
        aria-hidden="true"
      />
    </div>
    <p
      v-if="subtitle"
      class="section-header-subtitle m-0 mt-0.5 max-w-240 text-center text-xs font-medium leading-relaxed text-[#ffebc2]/90 drop-shadow-[0_1px_4px_rgba(20,8,2,0.9)]"
    >
      {{ subtitle }}
    </p>
  </header>
</template>

<style scoped>
@media (max-width: 640px) and (min-height: 541px) {
  .section-header {
    padding-top: var(--hud-safe-top);
  }
}

@media (max-width: 560px) {
  .section-header-subtitle {
    display: none;
  }
}

@media (max-height: 540px) {
  .section-header {
    padding: 0.3rem 0.25rem 0.15rem;
  }

  .section-header-ornament {
    display: none;
  }

  .section-header-seal {
    width: 1rem;
    height: 1rem;
    font-size: 9px;
  }

  .section-header-title {
    font-size: 0.95rem;
    line-height: 1.25;
    letter-spacing: 0.1em;
  }

  .section-header-subtitle {
    display: none;
  }
}

@media (max-width: 559px) and (max-height: 540px) {
  .section-header {
    padding-top: var(--hud-safe-top);
  }
}
</style>
