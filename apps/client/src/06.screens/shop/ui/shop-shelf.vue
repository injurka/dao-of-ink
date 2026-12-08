<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'

const emit = defineEmits<{
  (event: 'pointerdownTablet', pointerEvent: PointerEvent, item: CharacterData): void
  (event: 'picked'): void
}>()

const uiStore = useUiStore()
const inventory = useInventoryStore()
const shop = useShopStore()

const tierFilter = ref<'all' | 'primitives' | 'composites'>('all')

const filters = [
  { id: 'all', label: 'Все' },
  { id: 'primitives', label: 'Ключи' },
  { id: 'composites', label: 'Сложные' },
] as const

const canOfferNow = computed(() => shop.activeSection === 'counter' && Boolean(shop.currentVisitor) && !shop.isBusy)

const filteredItems = computed(() => {
  return inventory.entries.filter((item) => {
    if (tierFilter.value === 'primitives' && item.tier !== 0)
      return false

    if (tierFilter.value === 'composites' && item.tier === 0)
      return false

    return true
  })
})

function handleClickTablet(item: CharacterData) {
  if (!canOfferNow.value)
    return

  const placed = shop.placeOnCounter(item.id)
  playUiSound(placed ? 'place' : 'remove')

  if (placed)
    emit('picked')
}
</script>

<template>
  <aside
    aria-label="Мои предметы — полка талисманов"
    class="game-side-panel"
  >
    <header class="shop-shelf-header game-side-panel-header">
      <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
        Мои предметы
      </h2>
      <div class="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-white/8 bg-black/25 p-1" role="group" aria-label="Категории талисманов">
        <button
          v-for="filter in filters"
          :key="filter.id"
          type="button"
          class="min-h-8 rounded-lg px-1 py-1 text-[11px] font-medium transition-colors"
          :class="tierFilter === filter.id ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          :aria-pressed="tierFilter === filter.id"
          @click="tierFilter = filter.id"
        >
          {{ filter.label }}
        </button>
      </div>
    </header>

    <KitScrollbar variant="ink" class="min-h-0 flex-1">
      <div v-if="!inventory.isLoaded" class="p-5 text-center text-xs text-amber-200/80">
        Открываем полки…
      </div>

      <div v-else-if="filteredItems.length > 0" class="grid grid-cols-2 gap-2 p-3">
        <button
          v-for="item in filteredItems"
          :key="item.id"
          type="button"
          :disabled="item.available <= 0 || !canOfferNow"
          :title="`${item.char} (${formatPinyin(item.pinyin)}) — ${item.translation}`"
          :aria-label="`${item.char} · ${item.translation} · В запасе ${item.available}`"
          :aria-pressed="shop.counterTabletId === item.id"
          class="group relative grid min-h-12 min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5 rounded-xl border p-1.5 pr-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-55"
          :class="[
            shop.counterTabletId === item.id
              ? 'border-amber-400/55 bg-amber-400/12'
              : 'border-white/10 bg-white/[0.03] enabled:hover:border-amber-300/40 enabled:hover:bg-amber-300/8',
          ]"
          @click="handleClickTablet(item)"
          @pointerdown="item.available > 0 && canOfferNow && emit('pointerdownTablet', $event, item)"
        >
          <span class="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-amber-200/20 bg-[#2b2117] text-lg leading-none text-amber-100" aria-hidden="true">
            {{ item.char }}
            <span v-if="item.tier > 0" class="absolute right-0.5 top-0.5 h-1 w-1 rounded-full bg-amber-300/80" />
          </span>
          <span class="min-w-0" aria-hidden="true">
            <span class="block truncate text-[11px] text-stone-200">{{ formatPinyin(item.pinyin) }}</span>
            <span class="block font-mono text-[10px] text-emerald-300">×{{ item.available }}</span>
          </span>
        </button>
      </div>

      <div v-else class="flex flex-col items-center gap-2 p-4 text-center text-[11px] text-stone-400">
        <span class="i-mdi-brush-variant text-xl text-amber-300/75" aria-hidden="true" />
        <p class="m-0 leading-snug">
          {{ inventory.entries.length === 0 ? 'Полки пусты — напишите знаки в каллиграфии.' : 'В этой категории пока нет знаков.' }}
        </p>
      </div>
    </KitScrollbar>

    <!-- Bottom Quick Workshop Shortcuts -->
    <div class="rack-footer flex shrink-0 items-center justify-between gap-1.5 border-t border-white/8 bg-black/20 px-3 py-2">
      <button
        type="button"
        class="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/4 px-2 py-1 text-[10px] font-medium text-stone-300 transition hover:border-amber-300/35 hover:text-amber-100"
        @click="uiStore.setScreen('game')"
      >
        <span class="i-mdi-flask-round-bottom text-xs text-amber-300" aria-hidden="true" />
        <span>Алхимия</span>
      </button>
      <button
        type="button"
        class="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/4 px-2 py-1 text-[10px] font-medium text-stone-300 transition hover:border-amber-300/35 hover:text-amber-100"
        @click="uiStore.setScreen('writing')"
      >
        <span class="i-mdi-brush text-xs text-amber-300" aria-hidden="true" />
        <span>Каллиграфия</span>
      </button>
    </div>
  </aside>
</template>

<style scoped>
@media (max-height: 540px) {
  .shop-shelf-header {
    padding-block: 0.5rem;
  }

  .rack-footer {
    display: none;
  }
}
</style>
