<script setup lang="ts">
import type { GameStateTools } from '~/04.features/dev-tools/model/use-game-state-tools'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import DevMenuCatalog from './dev-menu-catalog.vue'
import DevMenuOverview from './dev-menu-overview.vue'
import DevMenuPresets from './dev-menu-presets.vue'

defineProps<{ tools: GameStateTools }>()

const tabs = [
  { id: 'overview', label: 'Обзор' },
  { id: 'catalog', label: 'Каталог' },
  { id: 'presets', label: 'Пресеты' },
] as const

const activeTab = ref<typeof tabs[number]['id']>('overview')
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="border-b border-white/8 bg-black/15 px-5 pb-3 pt-3 sm:px-6">
      <div class="dev-menu-stats grid grid-cols-3 gap-2 sm:gap-3" aria-label="Сводка состояния игры">
        <div class="rounded-xl border border-white/8 bg-black/20 px-3 py-2">
          <div class="text-[10px] uppercase tracking-wider text-stone-500">
            Знаки
          </div>
          <div class="mt-0.5 text-sm font-semibold text-stone-100">
            {{ tools.stats.unlockedCount }} <span class="font-normal text-stone-500">/ {{ tools.stats.catalogCount }}</span>
          </div>
        </div>
        <div class="rounded-xl border border-white/8 bg-black/20 px-3 py-2">
          <div class="text-[10px] uppercase tracking-wider text-stone-500">
            В запасе
          </div>
          <div class="mt-0.5 text-sm font-semibold text-stone-100">
            {{ tools.stats.stockedCount }}
          </div>
        </div>
        <div class="rounded-xl border border-white/8 bg-black/20 px-3 py-2">
          <div class="text-[10px] uppercase tracking-wider text-stone-500">
            Экземпляры
          </div>
          <div class="mt-0.5 text-sm font-semibold text-stone-100">
            {{ tools.stats.totalCopies }}
          </div>
        </div>
      </div>

      <div class="dev-menu-tabs mt-3 flex rounded-xl border border-white/8 bg-black/25 p-1" role="group" aria-label="Разделы инструментов">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="min-w-0 flex-1 rounded-lg px-1.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 sm:px-3 sm:text-sm"
          :class="activeTab === tab.id ? 'bg-amber-200/12 text-amber-100 shadow-sm' : 'text-stone-400 hover:text-stone-100'"
          :aria-pressed="activeTab === tab.id"
          @click="activeTab = tab.id"
        >
          <span v-if="tab.id === 'overview'" class="i-mdi-view-dashboard-outline mr-1 hidden align-[-2px] sm:inline-block" aria-hidden="true" />
          <span v-else-if="tab.id === 'catalog'" class="i-mdi-format-list-bulleted-square mr-1 hidden align-[-2px] sm:inline-block" aria-hidden="true" />
          <span v-else class="i-mdi-content-save-outline mr-1 hidden align-[-2px] sm:inline-block" aria-hidden="true" />
          {{ tab.label }}
        </button>
      </div>
    </div>

    <DevMenuPresets v-if="activeTab === 'presets'" :tools="tools" />
    <KitScrollbar v-else variant="ink" class="min-h-0 flex-1">
      <div class="px-4 py-4 sm:px-6 sm:py-5">
        <DevMenuOverview v-if="activeTab === 'overview'" :tools="tools" />
        <DevMenuCatalog v-else :tools="tools" />
      </div>
    </KitScrollbar>

    <footer v-if="tools.state.busy || tools.state.notice || !tools.isReady" class="flex min-h-11 items-center gap-2 border-t border-white/8 bg-black/15 px-5 py-2.5 text-xs sm:px-6">
      <span v-if="tools.state.busy" class="i-mdi-loading animate-spin text-amber-300" aria-hidden="true" />
      <span v-else-if="tools.state.notice?.kind === 'success'" class="i-mdi-check-circle-outline text-emerald-300" aria-hidden="true" />
      <span v-else-if="tools.state.notice?.kind === 'error'" class="i-mdi-alert-circle-outline text-rose-300" aria-hidden="true" />
      <span v-else class="i-mdi-loading animate-spin text-amber-300" aria-hidden="true" />
      <p v-if="tools.state.busy" class="text-stone-300" role="status">
        Сохраняем изменения…
      </p>
      <p v-else-if="!tools.isReady && !tools.state.notice" class="text-stone-400" role="status">
        Загружаем состояние слота…
      </p>
      <p
        v-else-if="tools.state.notice"
        class="min-w-0 truncate"
        :class="tools.state.notice.kind === 'error' ? 'text-rose-200' : 'text-emerald-200'"
        :role="tools.state.notice.kind === 'error' ? 'alert' : 'status'"
      >
        {{ tools.state.notice.text }}
      </p>
    </footer>
  </div>
</template>

<style scoped>
@media (max-height: 540px) {
  .dev-menu-stats {
    display: none;
  }

  .dev-menu-tabs {
    margin-top: 0;
  }
}
</style>
