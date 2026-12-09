<script setup lang="ts">
import type { ScreenName } from '~/02.shared/stores/ui.store'
import type { DevSectionDefinition, DevSectionId } from '~/04.features/dev-tools/model/dev-tools.store'
import type { GameStateTools } from '~/04.features/dev-tools/model/use-game-state-tools'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { useUiStore } from '~/02.shared/stores/ui.store'

const props = defineProps<{
  sections: readonly DevSectionDefinition[]
  tools: GameStateTools
}>()

const emit = defineEmits<{
  (event: 'select', id: DevSectionId): void
}>()

const uiStore = useUiStore()

const screenTitles: Record<ScreenName, string> = {
  shop: 'Лавка',
  amulet: 'Амулеты',
  writing: 'Каллиграфия',
  scroll: 'Свитки',
  book: 'Книга Дао',
}

const currentScreenLabel = computed(() => screenTitles[uiStore.currentScreen])

const orderedSections = computed(() => {
  return [...props.sections].sort((a, b) => {
    const aCurrent = a.screen === uiStore.currentScreen ? 1 : 0
    const bCurrent = b.screen === uiStore.currentScreen ? 1 : 0

    return bCurrent - aCurrent
  })
})

function isCurrentScreenSection(section: DevSectionDefinition): boolean {
  return section.screen === uiStore.currentScreen
}
</script>

<template>
  <KitScrollbar variant="ink" class="min-h-0 flex-1">
    <div class="flex flex-col gap-3 px-4 py-4 sm:px-6 sm:py-5">
      <div class="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/20 px-3.5 py-2.5 text-xs">
        <span class="text-stone-400">Текущая страница</span>
        <span class="inline-flex items-center gap-1.5 font-semibold text-amber-100">
          <span class="h-1.5 w-1.5 rounded-full bg-amber-300" aria-hidden="true" />
          {{ currentScreenLabel }}
        </span>
      </div>

      <div class="flex flex-col gap-2.5" role="list" aria-label="Доступные Dev-разделы">
        <button
          v-for="section in orderedSections"
          :key="section.id"
          type="button"
          role="listitem"
          class="group flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          :class="isCurrentScreenSection(section)
            ? 'border-sky-300/30 bg-sky-300/[0.06] hover:border-sky-300/50 hover:bg-sky-300/[0.1]'
            : 'border-white/10 bg-white/[0.035] hover:border-amber-200/35 hover:bg-white/[0.06]'"
          @click="emit('select', section.id)"
        >
          <span
            class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors"
            :class="section.accent === 'sky'
              ? 'border-sky-300/25 bg-sky-300/12 text-sky-200'
              : 'border-amber-200/25 bg-amber-200/10 text-amber-200'"
          >
            <span class="text-xl" :class="section.icon" aria-hidden="true" />
          </span>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-sm font-semibold text-stone-50">
                {{ section.title }}
              </span>
              <span
                v-if="isCurrentScreenSection(section)"
                class="rounded-full border border-emerald-300/35 bg-emerald-400/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-200"
              >
                На этой странице
              </span>
              <span
                v-else-if="section.screenLabel"
                class="rounded-full border border-white/12 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-stone-400"
              >
                Экран «{{ section.screenLabel }}»
              </span>
            </div>

            <p class="mt-1 text-xs leading-relaxed text-stone-400">
              {{ section.subtitle }}
            </p>

            <div v-if="section.id === 'state'" class="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-stone-300">
              <span class="rounded-lg border border-white/8 bg-black/25 px-2 py-0.5">
                Знаки: {{ tools.stats.unlockedCount }}/{{ tools.stats.catalogCount }}
              </span>
              <span class="rounded-lg border border-white/8 bg-black/25 px-2 py-0.5">
                В запасе: {{ tools.stats.stockedCount }}
              </span>
              <span class="rounded-lg border border-white/8 bg-black/25 px-2 py-0.5">
                Монеты: {{ tools.stats.coins }}
              </span>
            </div>
          </div>

          <span
            class="i-mdi-chevron-right mt-2 shrink-0 text-xl text-stone-500 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-200"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  </KitScrollbar>
</template>
