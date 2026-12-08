<script setup lang="ts">
import type { CharacterFilter, GameStateTools } from '~/04.features/dev-tools/model/use-game-state-tools'
import DevMenuCharacterRow from './dev-menu-character-row.vue'

const props = defineProps<{ tools: GameStateTools }>()
const tools = props.tools

const filters: Array<{ value: CharacterFilter, label: string }> = [
  { value: 'all', label: 'Все' },
  { value: 'unlocked', label: 'Открытые' },
  { value: 'in-stock', label: 'С запасом' },
]

function updateQuery(event: Event) {
  const target = event.target

  if (target instanceof HTMLInputElement)
    tools.setQuery(target.value.trim())
}
</script>

<template>
  <div class="flex min-h-full flex-col">
    <div class="mb-3 flex items-end justify-between gap-3">
      <div>
        <h3 class="text-sm font-semibold text-stone-100">
          Каталог знаков
        </h3>
        <p class="mt-1 text-xs text-stone-500">
          {{ tools.filteredCharacters.length }} результатов
        </p>
      </div>
      <span class="rounded-full border border-white/8 bg-white/4 px-2.5 py-1 text-[10px] font-medium text-stone-400">
        {{ tools.stats.unlockedCount }} открыто
      </span>
    </div>

    <label class="relative block">
      <span class="i-mdi-magnify pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-stone-500" aria-hidden="true" />
      <input
        :value="tools.state.query"
        type="search"
        autocomplete="off"
        placeholder="Иероглиф, ID, перевод или пиньинь"
        aria-label="Поиск по каталогу"
        class="w-full rounded-xl border border-white/10 bg-black/25 py-3 pl-10 pr-10 text-sm text-stone-100 outline-none transition placeholder:text-stone-600 focus:border-amber-200/45 focus:ring-2 focus:ring-amber-200/10"
        @input="updateQuery"
      >
      <button
        v-if="tools.state.query"
        type="button"
        class="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-stone-500 transition hover:bg-white/8 hover:text-stone-100 focus-visible:outline-2 focus-visible:outline-amber-300"
        aria-label="Очистить поиск"
        @click="tools.setQuery('')"
      >
        <span class="i-mdi-close text-base" aria-hidden="true" />
      </button>
    </label>

    <div class="mt-3 flex flex-wrap gap-2" aria-label="Фильтры каталога">
      <button
        v-for="filter in filters"
        :key="filter.value"
        type="button"
        class="rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        :class="tools.state.filter === filter.value ? 'border-amber-200/35 bg-amber-200/12 text-amber-100' : 'border-white/8 bg-white/[0.025] text-stone-400 hover:border-white/15 hover:text-stone-200'"
        :aria-pressed="tools.state.filter === filter.value"
        @click="tools.setFilter(filter.value)"
      >
        {{ filter.label }}
      </button>
    </div>

    <div class="mt-3 flex items-center justify-between border-b border-white/8 px-1 pb-2 text-[10px] font-semibold uppercase tracking-wider text-stone-600">
      <span>Знак и наличие</span>
      <span class="pr-1">Открыт · Кол-во</span>
    </div>

    <div v-if="!tools.isReady" class="flex flex-1 flex-col items-center justify-center py-12 text-center">
      <span class="i-mdi-loading animate-spin text-2xl text-amber-300" aria-hidden="true" />
      <p class="mt-3 text-sm text-stone-400">
        Загружаем каталог…
      </p>
    </div>
    <div v-else-if="!tools.filteredCharacters.length" class="flex flex-1 flex-col items-center justify-center py-12 text-center">
      <span class="i-mdi-text-search text-3xl text-stone-600" aria-hidden="true" />
      <p class="mt-3 text-sm font-medium text-stone-300">
        Ничего не найдено
      </p>
      <p class="mt-1 text-xs text-stone-500">
        Измените запрос или выберите другой фильтр.
      </p>
    </div>
    <div v-else class="mt-2 min-h-0">
      <div class="flex flex-col gap-1.5">
        <DevMenuCharacterRow
          v-for="character in tools.visibleCharacters"
          :key="character.id"
          :tools="tools"
          :character="character"
        />
      </div>
      <button
        v-if="tools.hasMore"
        type="button"
        class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-4 py-2.5 text-xs font-semibold text-stone-300 transition hover:border-amber-200/25 hover:bg-amber-200/6 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-amber-300"
        @click="tools.showMore()"
      >
        <span class="i-mdi-chevron-down text-base" aria-hidden="true" />
        Показать ещё
      </button>
    </div>
  </div>
</template>
