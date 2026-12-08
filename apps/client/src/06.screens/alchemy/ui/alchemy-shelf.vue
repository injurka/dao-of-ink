<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

const emit = defineEmits<{
  (event: 'pointerdownTablet', pointerEvent: PointerEvent, item: CharacterData): void
}>()

const uiStore = useUiStore()
const inventory = useInventoryStore()
const alchemy = useAlchemyStore()

const searchQuery = ref('')
const tierFilter = ref<'all' | 'primitives' | 'composites'>('all')

const totalCatalogCount = allCharacters.length

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()

  return inventory.entries.filter((item) => {
    if (tierFilter.value === 'primitives' && item.tier !== 0)
      return false

    if (tierFilter.value === 'composites' && item.tier === 0)
      return false

    if (!q)
      return true

    return (
      item.char.includes(q)
      || item.pinyin.toLowerCase().includes(q)
      || formatPinyin(item.pinyin).toLowerCase().includes(q)
      || item.translation.toLowerCase().includes(q)
    )
  })
})

function tierDotClass(tier: number): string {
  if (tier === 1)
    return 'bg-emerald-400'

  if (tier === 2)
    return 'bg-sky-400'

  if (tier >= 3)
    return 'bg-purple-400'

  return 'bg-amber-400/80'
}

function handleQuickPlace(item: CharacterData) {
  const added = alchemy.addToTable(item.id)
  playUiSound(added ? 'place' : 'remove')
}
</script>

<template>
  <aside
    aria-label="Полка деревянных табличек и инвентарь"
    class="game-side-panel"
  >
    <!-- Header -->
    <div class="shelf-header game-side-panel-header">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
            Полка табличек
          </h2>
          <p class="shelf-subtitle m-0 mt-0.5 text-[11px] text-stone-400">
            Тяните в круг или кликайте
          </p>
        </div>
        <span class="rounded-full border border-amber-300/25 bg-amber-300/10 px-2.5 py-0.5 font-mono text-[11px] text-amber-200">
          {{ inventory.unlockedCharacters.length }} / {{ totalCatalogCount }}
        </span>
      </div>

      <!-- Search Input -->
      <div class="shelf-search relative mt-2.5">
        <span class="i-mdi-magnify pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-stone-500" aria-hidden="true" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Поиск знака, пиньинь..."
          aria-label="Поиск табличек на полке"
          class="w-full rounded-xl border border-white/10 bg-black/30 py-1.5 pl-8 pr-7 text-xs text-stone-100 outline-none transition placeholder:text-stone-500 focus:border-amber-300/45"
        >
        <button
          v-if="searchQuery"
          type="button"
          class="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-100"
          aria-label="Очистить поиск"
          @click="searchQuery = ''"
        >
          <span class="i-mdi-close text-xs" aria-hidden="true" />
        </button>
      </div>

      <!-- Tier Filters -->
      <div class="shelf-filters mt-2 flex gap-1 rounded-xl border border-white/8 bg-black/25 p-1" role="group" aria-label="Фильтр табличек по уровню">
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors"
          :class="tierFilter === 'all' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="tierFilter = 'all'"
        >
          Все
        </button>
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors"
          :class="tierFilter === 'primitives' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="tierFilter = 'primitives'"
        >
          Ключи
        </button>
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors"
          :class="tierFilter === 'composites' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="tierFilter = 'composites'"
        >
          Сложные
        </button>
      </div>
    </div>

    <!-- Tablets Grid -->
    <KitScrollbar variant="ink" class="min-h-0 flex-1">
      <div v-if="!inventory.isLoaded" class="p-6 text-center text-xs text-amber-200/80">
        Загружаем лавку…
      </div>

      <div v-else-if="filteredItems.length > 0" class="shelf-grid grid grid-cols-2 gap-2 p-3">
        <button
          v-for="item in filteredItems"
          :key="item.id"
          type="button"
          :disabled="item.available <= 0 || alchemy.isCrafting"
          :title="`${item.char} (${formatPinyin(item.pinyin)}) — ${item.translation}`"
          class="wooden-tablet group relative flex flex-col items-center rounded-xl border px-2 py-2.5 text-center transition-all disabled:pointer-events-none disabled:opacity-35"
          :class="item.available > 0
            ? 'border-amber-700/45 bg-gradient-to-b from-[#332417] to-[#23180f] hover:-translate-y-0.5 hover:border-amber-400/60 hover:shadow-[0_6px_18px_rgba(245,158,11,0.16)] active:scale-95'
            : 'border-white/8 bg-black/25'"
          @click="handleQuickPlace(item)"
          @pointerdown="item.available > 0 && !alchemy.isCrafting && emit('pointerdownTablet', $event, item)"
        >
          <!-- Tier dot + stock badge -->
          <span
            class="absolute left-2 top-2 h-1.5 w-1.5 rounded-full"
            :class="tierDotClass(item.tier)"
            aria-hidden="true"
          />
          <span class="absolute right-1.5 top-1.5 rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
            ×{{ item.available }}
          </span>

          <span class="tablet-glyph mt-1 text-3xl leading-none text-[#f6e8cc] drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] transition-transform group-hover:scale-105">
            {{ item.char }}
          </span>
          <span class="tablet-pinyin mt-1 text-[11px] font-medium text-amber-300/90">
            {{ formatPinyin(item.pinyin) }}
          </span>
          <span class="tablet-translation mt-0.5 w-full truncate text-[10px] text-stone-300/80">
            {{ item.translation }}
          </span>
        </button>
      </div>

      <div v-else class="flex flex-col items-center gap-3 p-6 text-center">
        <span class="i-mdi-brush-variant text-3xl text-amber-300/60" aria-hidden="true" />
        <p class="m-0 text-xs leading-relaxed text-stone-400">
          {{ inventory.entries.length === 0 ? 'На полках пусто. Напишите базовые ключи в каллиграфии.' : 'По этому фильтру табличек не найдено.' }}
        </p>
        <button
          v-if="inventory.entries.length === 0"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/12 px-3.5 py-2 text-xs font-medium text-amber-100 hover:bg-amber-400/20"
          @click="uiStore.setScreen('writing')"
        >
          <span class="i-mdi-brush text-sm" aria-hidden="true" />
          К каллиграфии
        </button>
      </div>
    </KitScrollbar>

    <!-- Footer Link to Calligraphy -->
    <div class="shelf-footer flex items-center justify-between border-t border-white/8 bg-black/25 px-3.5 py-2 text-[11px] text-stone-400">
      <span>Нужно больше ключей?</span>
      <button
        type="button"
        class="inline-flex items-center gap-1 font-medium text-amber-300 hover:text-amber-200"
        @click="uiStore.setScreen('writing')"
      >
        <span>Каллиграфия</span>
        <span class="i-mdi-arrow-right text-xs" aria-hidden="true" />
      </button>
    </div>
  </aside>
</template>

<style scoped>
@media (max-height: 540px) {
  .shelf-header {
    padding: 8px 10px;
  }

  .shelf-subtitle,
  .shelf-footer {
    display: none;
  }

  .shelf-search {
    margin-top: 6px;
  }

  .shelf-search input {
    padding-top: 4px;
    padding-bottom: 4px;
    font-size: 11px;
  }

  .shelf-filters {
    margin-top: 6px;
    padding: 2px;
  }

  .shelf-grid {
    gap: 6px;
    padding: 8px;
  }

  .wooden-tablet {
    padding: 6px 4px;
  }

  .tablet-glyph {
    margin-top: 0;
    font-size: 1.45rem;
  }

  .tablet-pinyin {
    margin-top: 2px;
    font-size: 10px;
  }

  .tablet-translation {
    display: none;
  }
}
</style>
