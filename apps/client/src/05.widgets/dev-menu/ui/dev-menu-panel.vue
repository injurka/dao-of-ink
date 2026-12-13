<script setup lang="ts">
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { DEV_SECTIONS, useDevToolsStore } from '~/04.features/dev-tools/model/dev-tools.store'
import { useGameStateTools } from '~/04.features/dev-tools/model/use-game-state-tools'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import DevMenuHub from './dev-menu-hub.vue'
import DevMenuState from './dev-menu-state.vue'
import DevMenuWritingDebug from './dev-menu-writing-debug.vue'

const emit = defineEmits<{
  (event: 'close'): void
}>()

const devToolsStore = useDevToolsStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const research = useResearchStore()
const amulet = useAmuletStore()
const shop = useShopStore()
const writing = useWritingStore()

const tools = useGameStateTools({
  inventory,
  isGameplayBusy: () => research.isEvaluating || amulet.isSealing || shop.isBusy || writing.isRecognizing,
  resetSession: () => {
    research.resetSession()
    amulet.resetSession()
    shop.resetSession()
    writing.resetSession()
    onboarding.syncScreenForState()
  },
})

const activeMeta = computed(() => devToolsStore.activeSectionMeta)
const isCompactWidth = computed(() => Boolean(activeMeta.value?.nonBlocking))
const panelTitle = computed(() => activeMeta.value?.title ?? 'Инструменты разработчика')

watch(() => tools.state.busy, busy => devToolsStore.setBusy(busy), { flush: 'sync' })
onMounted(() => void tools.initialize())
</script>

<template>
  <section
    id="dev-menu-panel"
    role="dialog"
    :aria-modal="devToolsStore.isModalMode"
    aria-labelledby="dev-menu-title"
    :aria-describedby="activeMeta ? 'dev-menu-description' : undefined"
    class="dev-menu-panel absolute right-3 top-3 z-[101] flex max-h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-2xl border border-amber-100/15 bg-[#171512]/98 text-stone-100 shadow-[0_24px_80px_rgba(0,0,0,0.6)] backdrop-blur-xl transition-[width] duration-200 sm:right-4 sm:top-4 sm:max-h-[calc(100%-2rem)] sm:w-[calc(100%-2rem)]"
    :class="[
      isCompactWidth ? 'max-w-[420px]' : 'max-w-[680px]',
      { 'bottom-3 sm:bottom-4': activeMeta },
    ]"
  >
    <header class="dev-menu-header shrink-0 border-b border-white/8 bg-gradient-to-br from-[#2b241b] to-[#171512] px-4 py-3 sm:px-5">
      <div class="flex items-start gap-3">
        <button
          v-if="activeMeta"
          type="button"
          aria-label="К разделам"
          class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-stone-300 transition hover:border-amber-200/30 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-45"
          :disabled="devToolsStore.isBusy"
          @click="devToolsStore.backToHub()"
        >
          <span class="i-mdi-arrow-left text-lg" aria-hidden="true" />
        </button>
        <span v-else class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-200/10 text-amber-200">
          <span class="i-mdi-tune-variant text-lg" aria-hidden="true" />
        </span>

        <div class="min-w-0 flex-1 self-center">
          <h2 id="dev-menu-title" class="text-base font-semibold leading-tight text-stone-50 sm:text-lg">
            {{ panelTitle }}
          </h2>
          <p v-if="activeMeta" id="dev-menu-description" class="mt-1 text-xs leading-relaxed text-stone-400">
            {{ activeMeta.description }}
          </p>
        </div>

        <button
          type="button"
          data-dev-menu-close
          aria-label="Закрыть меню разработчика"
          class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-stone-300 transition hover:border-amber-200/30 hover:bg-amber-200/10 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 aria-disabled:opacity-45"
          :aria-disabled="devToolsStore.isBusy"
          @click="emit('close')"
        >
          <span class="i-mdi-close text-lg" aria-hidden="true" />
        </button>
      </div>
    </header>

    <DevMenuHub
      v-if="devToolsStore.activeSection === null"
      :sections="DEV_SECTIONS"
      :tools="tools"
      @select="devToolsStore.selectSection($event)"
    />
    <DevMenuState v-else-if="devToolsStore.activeSection === 'state'" :tools="tools" />
    <DevMenuWritingDebug v-else-if="devToolsStore.activeSection === 'writing-debug'" />
  </section>
</template>

<style scoped>
.dev-menu-panel {
  animation: panel-enter 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

@keyframes panel-enter {
  from {
    opacity: 0;
    transform: translate3d(12px, 0, 0) scale(0.99);
  }

  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@media (max-height: 540px) {
  .dev-menu-header {
    padding-block: 0.6rem;
  }

  #dev-menu-title {
    font-size: 1.15rem;
  }

  #dev-menu-description {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dev-menu-panel {
    animation: none;
  }
}
</style>
