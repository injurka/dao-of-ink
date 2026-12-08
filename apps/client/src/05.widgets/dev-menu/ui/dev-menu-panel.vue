<script setup lang="ts">
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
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
const alchemy = useAlchemyStore()
const amulet = useAmuletStore()
const shop = useShopStore()
const writing = useWritingStore()

const tools = useGameStateTools({
  inventory,
  isGameplayBusy: () => research.isEvaluating || alchemy.isCrafting || amulet.isSealing || shop.isBusy || writing.isRecognizing,
  resetSession: () => {
    research.resetSession()
    alchemy.resetSession()
    amulet.resetSession()
    shop.resetSession()
    writing.resetSession()
    onboarding.syncScreenForState()
  },
})

const activeMeta = computed(() => devToolsStore.activeSectionMeta)
const isCompactWidth = computed(() => Boolean(activeMeta.value?.nonBlocking))
const panelTitle = computed(() => activeMeta.value?.title ?? 'Dev')
const panelDescription = computed(() => activeMeta.value?.description ?? 'Выберите раздел для управления игрой или отладки текущего экрана.')

watch(() => tools.state.busy, busy => devToolsStore.setBusy(busy), { flush: 'sync' })
onMounted(() => void tools.initialize())
</script>

<template>
  <section
    id="dev-menu-panel"
    role="dialog"
    :aria-modal="devToolsStore.isModalMode"
    aria-labelledby="dev-menu-title"
    aria-describedby="dev-menu-description"
    class="dev-menu-panel absolute inset-x-3 bottom-3 top-16 z-[101] mx-auto flex flex-col overflow-hidden rounded-2xl border border-amber-100/15 bg-[#171512]/98 text-stone-100 shadow-[0_24px_80px_rgba(0,0,0,0.6)] backdrop-blur-xl transition-[width] duration-200 sm:inset-x-auto sm:right-4 sm:bottom-4"
    :class="isCompactWidth ? 'w-[min(420px,calc(100vw-1.5rem))] sm:w-[min(420px,calc(100vw-2rem))]' : 'w-[min(680px,calc(100vw-1.5rem))] sm:w-[min(680px,calc(100vw-2rem))]'"
  >
    <header class="dev-menu-header border-b border-white/8 bg-gradient-to-br from-[#2b241b] via-[#1d1914] to-[#171512] px-5 pb-4 pt-5 sm:px-6">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <div class="dev-menu-badge mb-2 flex flex-wrap items-center gap-1.5">
            <button
              v-if="devToolsStore.activeSection !== null"
              type="button"
              class="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-200 transition hover:border-amber-200/35 hover:bg-amber-200/10 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-45"
              :disabled="devToolsStore.isBusy"
              @click="devToolsStore.backToHub()"
            >
              <span class="i-mdi-arrow-left text-xs" aria-hidden="true" />
              Разделы
            </button>

            <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-200/20 bg-amber-200/8 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200">
              <span class="text-xs" :class="activeMeta?.icon ?? 'i-mdi-tune-variant'" aria-hidden="true" />
              Dev
            </span>

            <span
              v-if="activeMeta?.screenLabel"
              class="rounded-full border border-sky-300/25 bg-sky-300/10 px-2.5 py-1 text-[10px] font-semibold text-sky-200"
            >
              {{ activeMeta.screenLabel }}
            </span>
          </div>

          <h2 id="dev-menu-title" class="text-xl font-semibold tracking-tight text-stone-50 sm:text-2xl">
            {{ panelTitle }}
          </h2>
          <p id="dev-menu-description" class="mt-1 max-w-lg text-xs leading-relaxed text-stone-400 sm:text-sm">
            {{ panelDescription }}
          </p>
        </div>
        <button
          type="button"
          data-dev-menu-close
          aria-label="Закрыть меню разработчика"
          class="-mr-1 -mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-stone-300 transition hover:border-amber-200/30 hover:bg-amber-200/10 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 aria-disabled:opacity-45"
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
  .dev-menu-panel {
    top: 2.5rem;
    bottom: 0.5rem;
  }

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
