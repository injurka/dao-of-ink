<script setup lang="ts">
import type { WritingOutcome } from '~/04.features/writing/model/writing.store'
import { allCharacters, strokeData } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

interface CompendiumEntry {
  id: string
  char: string
  pinyin: string
  translation: string
  tier: number
  strokeCount: number
  quantity: number
}

const props = defineProps<{
  selectedId: string | null
  currentStrokeCount: number
  lastOutcome: WritingOutcome | null
}>()

const emit = defineEmits<{
  (event: 'select', id: string | null): void
}>()

const inventoryStore = useInventoryStore()

const activeFilter = ref<'all' | 'matching' | 'tier0'>('all')

const catalogMap = new Map(allCharacters.map(c => [c.id, c]))

const entries = computed<CompendiumEntry[]>(() => {
  return strokeData.map((stroke) => {
    const info = catalogMap.get(stroke.id)

    return {
      id: stroke.id,
      char: stroke.char,
      pinyin: info ? formatPinyin(info.pinyin) : '',
      translation: info?.translation ?? '',
      tier: info?.tier ?? 0,
      strokeCount: stroke.medians.length,
      quantity: inventoryStore.quantity(stroke.id),
    }
  })
})

const matchingStrokeCount = computed(() => {
  if (props.currentStrokeCount === 0)
    return 0

  return entries.value.filter(entry => entry.strokeCount === props.currentStrokeCount).length
})

const filteredEntries = computed(() => {
  if (activeFilter.value === 'tier0')
    return entries.value.filter(entry => entry.tier === 0)

  if (activeFilter.value === 'matching' && props.currentStrokeCount > 0)
    return entries.value.filter(entry => entry.strokeCount === props.currentStrokeCount)

  return entries.value
})

function toggleSelection(id: string) {
  emit('select', props.selectedId === id ? null : id)
}
</script>

<template>
  <aside
    aria-label="Справочник иероглифов для каллиграфии"
    data-writing-compendium
    class="game-side-panel"
  >
    <!-- Header -->
    <div class="compendium-header game-side-panel-header">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
            Прописи знаков
          </h2>
          <p class="compendium-subtitle m-0 mt-0.5 text-[11px] text-stone-400">
            Доступно для письма: {{ entries.length }} иероглифов
          </p>
        </div>

        <span
          v-if="currentStrokeCount > 0"
          class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium"
          :class="matchingStrokeCount > 0
            ? 'border-amber-400/35 bg-amber-400/10 text-amber-200'
            : 'border-rose-400/35 bg-rose-500/10 text-rose-200'"
        >
          <span
            class="text-xs"
            :class="matchingStrokeCount > 0 ? 'i-mdi-check-circle-outline' : 'i-mdi-alert-circle-outline'"
            aria-hidden="true"
          />
          {{ matchingStrokeCount > 0 ? `Подходят: ${matchingStrokeCount}` : `Нет знаков (${currentStrokeCount})` }}
        </span>
      </div>

      <!-- Filter Pills -->
      <div class="mt-3 flex gap-1 rounded-xl border border-white/8 bg-black/25 p-1" role="group" aria-label="Фильтр прописей">
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors"
          :class="activeFilter === 'all' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="activeFilter = 'all'"
        >
          Все ({{ entries.length }})
        </button>
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors"
          :class="activeFilter === 'tier0' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="activeFilter = 'tier0'"
        >
          Ключи
        </button>
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors disabled:opacity-35"
          :disabled="currentStrokeCount === 0"
          :class="activeFilter === 'matching' && currentStrokeCount > 0 ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="activeFilter = 'matching'"
        >
          {{ currentStrokeCount > 0 ? `${currentStrokeCount} черт` : 'По чертам' }}
        </button>
      </div>
    </div>

    <!-- Character List -->
    <KitScrollbar variant="ink" class="min-h-0 flex-1">
      <div class="grid grid-cols-2 gap-2 p-3">
        <button
          v-for="entry in filteredEntries"
          :key="entry.id"
          :data-compendium-char="entry.char"
          type="button"
          class="group flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all"
          :class="[
            lastOutcome && lastOutcome.status !== 'not-found' && lastOutcome.char === entry.char
              ? 'border-emerald-400/75 bg-emerald-400/16 shadow-[0_0_18px_rgba(52,211,153,0.28)]'
              : selectedId === entry.id
                ? 'border-amber-400/60 bg-amber-400/14 shadow-[0_0_16px_rgba(245,158,11,0.14)]'
                : currentStrokeCount > 0 && entry.strokeCount === currentStrokeCount
                  ? 'border-amber-300/35 bg-amber-300/7 hover:border-amber-300/55'
                  : 'border-white/8 bg-white/[0.025] hover:border-amber-200/30 hover:bg-white/[0.05]',
          ]"
          @click="toggleSelection(entry.id)"
        >
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-2xl leading-none transition-colors"
            :class="selectedId === entry.id
              ? 'border-amber-300/40 bg-[#2a2117] text-amber-100'
              : 'border-white/8 bg-black/30 text-stone-100 group-hover:text-amber-100'"
          >
            {{ entry.char }}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1">
              <span class="truncate text-xs font-medium text-amber-200/90">
                {{ entry.pinyin }}
              </span>
              <span v-if="entry.quantity > 0" class="shrink-0 font-mono text-[10px] text-emerald-300/90">
                ×{{ entry.quantity }}
              </span>
            </div>
            <div class="truncate text-[11px] text-stone-300/85">
              {{ entry.translation }}
            </div>
            <div class="mt-0.5 text-[10px] text-stone-500">
              {{ entry.strokeCount }} черт
            </div>
          </div>
        </button>

        <div
          v-if="filteredEntries.length === 0"
          class="col-span-2 rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-6 text-center text-xs text-stone-400"
        >
          Нет эталонов с {{ currentStrokeCount }} чертами.
        </div>
      </div>
    </KitScrollbar>

    <!-- Footer Tip -->
    <div class="compendium-footer shrink-0 truncate border-t border-white/8 bg-black/25 px-4 py-2 text-[11px] text-stone-400">
      {{ selectedId ? 'Повторное нажатие на знак снимает трафарет.' : 'Нажмите на иероглиф, чтобы включить трафарет.' }}
    </div>
  </aside>
</template>

<style scoped>
@media (max-height: 540px) {
  .compendium-header {
    padding: 8px 10px;
  }

  .compendium-subtitle,
  .compendium-footer {
    display: none;
  }
}
</style>
