<script setup lang="ts">
import type { WritingPracticeMode } from '@dao-of-ink/domain'
import type { WritingOutcome } from '~/04.features/writing/model/writing.store'
import { allCharacters } from '@dao-of-ink/data'
import { getSrsMasteryLabel } from '@dao-of-ink/domain'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSegmentedControl from '~/01.kit/kit-segmented-control/ui/kit-segmented-control.vue'
import KitSegmentedOption from '~/01.kit/kit-segmented-control/ui/kit-segmented-option.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

interface CompendiumEntry {
  id: string
  char: string
  pinyin: string
  tier: number
  strokeCount: number
  quantity: number
  isDue: boolean
  masteryLabel: string
  masked: boolean
}

export type CompendiumFilter = 'all' | 'tier0' | 'matching'

interface Props {
  mode: WritingPracticeMode
  selectedId: string | null
  srsTargetId: string | null
  dueIds: string[]
  currentStrokeCount: number
  lastOutcome: WritingOutcome | null
  embedded?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  embedded: false,
})

const emit = defineEmits<{
  (event: 'select', id: string | null): void
}>()
const activeFilter = defineModel<CompendiumFilter>('filter', { required: true })
const scrollTop = defineModel<number>('scrollTop', { required: true })

const inventoryStore = useInventoryStore()
const writingStore = useWritingStore()

const catalogMap = new Map(allCharacters.map(c => [c.id, c]))

const dueSet = computed(() => new Set(props.dueIds))

const entries = computed<CompendiumEntry[]>(() => {
  return writingStore.unlockedStrokes.map((stroke) => {
    const info = catalogMap.get(stroke.id)
    const card = inventoryStore.srsProgress[stroke.id]
    const isDue = dueSet.value.has(stroke.id)
    const masked = props.mode === 'srs' && props.srsTargetId === stroke.id

    return {
      id: stroke.id,
      char: stroke.char,
      pinyin: info ? formatPinyin(info.pinyin) : '',
      tier: info?.tier ?? 0,
      strokeCount: stroke.medians.length,
      quantity: inventoryStore.quantity(stroke.id),
      isDue,
      masteryLabel: getSrsMasteryLabel(card),
      masked,
    }
  })
})

const matchingStrokeCount = computed(() => {
  if (props.currentStrokeCount === 0)
    return 0

  return entries.value.filter(entry => entry.strokeCount === props.currentStrokeCount).length
})

const displayedFilter = computed(() =>
  activeFilter.value === 'matching' && props.currentStrokeCount === 0 ? 'all' : activeFilter.value)

const filteredEntries = computed(() => {
  if (displayedFilter.value === 'tier0')
    return entries.value.filter(entry => entry.tier === 0)

  if (displayedFilter.value === 'matching')
    return entries.value.filter(entry => entry.strokeCount === props.currentStrokeCount)

  return entries.value
})

function toggleSelection(id: string) {
  emit('select', props.selectedId === id && props.mode === 'free' ? null : id)
}

function restoreScroll(element: HTMLElement | null) {
  if (element)
    element.scrollTop = scrollTop.value
}

function rememberScroll(event: Event) {
  if (event.currentTarget instanceof HTMLElement)
    scrollTop.value = event.currentTarget.scrollTop
}
</script>

<template>
  <aside
    aria-label="Справочник иероглифов для каллиграфии"
    data-writing-compendium
    :class="embedded ? 'flex min-h-0 flex-1 flex-col' : 'game-side-panel'"
  >
    <!-- Header -->
    <div class="compendium-header game-side-panel-header">
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
            Прописи знаков
          </h2>
          <p class="compendium-subtitle m-0 mt-0.5 text-[11px] text-stone-400">
            {{ mode === 'srs' ? `К повторению сегодня: ${dueIds.length}` : `Открытые прописи: ${entries.length}` }}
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
          {{ matchingStrokeCount > 0 ? `Подходят: ${matchingStrokeCount}` : `Нет (${currentStrokeCount})` }}
        </span>
      </div>

      <KitSegmentedControl class="mt-3 grid grid-cols-3 text-[11px]" aria-label="Фильтр прописей">
        <KitSegmentedOption
          :selected="displayedFilter === 'all'"
          @click="activeFilter = 'all'"
        >
          Все
        </KitSegmentedOption>
        <KitSegmentedOption
          :selected="displayedFilter === 'tier0'"
          @click="activeFilter = 'tier0'"
        >
          Ключи
        </KitSegmentedOption>
        <KitSegmentedOption
          :selected="displayedFilter === 'matching'"
          :disabled="currentStrokeCount === 0"
          @click="activeFilter = 'matching'"
        >
          {{ currentStrokeCount > 0 ? `${currentStrokeCount} черт` : 'Черты' }}
        </KitSegmentedOption>
      </KitSegmentedControl>
    </div>

    <!-- Character List (spacious single-column cards) -->
    <KitScrollbar
      variant="ink"
      class="min-h-0 flex-1"
      @ready="restoreScroll"
      @scroll="rememberScroll"
    >
      <div class="flex flex-col gap-2 p-3">
        <KitCharacterCard
          v-for="entry in filteredEntries"
          :key="entry.id"
          material="practice"
          :char="entry.masked ? '？' : entry.char"
          :pinyin="entry.pinyin"
          :selected="mode === 'free' ? selectedId === entry.id : undefined"
          :data-current="entry.masked || undefined"
          :data-compendium-char="entry.masked ? undefined : entry.char"
          class="min-h-12"
          :class="{
            'ring-1 ring-emerald-400/65': lastOutcome && ['memory', 'free'].includes(lastOutcome.status) && lastOutcome.char === entry.char,
            'ring-1 ring-amber-300/30': !entry.masked && currentStrokeCount > 0 && entry.strokeCount === currentStrokeCount,
          }"
          @click="toggleSelection(entry.id)"
        >
          <span v-if="!entry.masked" class="whitespace-nowrap">{{ entry.strokeCount }} черт</span>
          <span
            class="whitespace-nowrap rounded-md px-1.5 py-0.25 font-medium"
            :class="entry.isDue ? 'bg-sky-400/15 text-sky-200' : 'bg-white/8 text-stone-300'"
          >
            {{ entry.isDue ? 'Повтор' : entry.masteryLabel }}
          </span>
          <span v-if="!entry.masked && entry.quantity > 0" class="whitespace-nowrap font-mono text-emerald-300">
            ×{{ entry.quantity }}
          </span>
        </KitCharacterCard>

        <div
          v-if="filteredEntries.length === 0"
          class="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-6 text-center text-xs text-stone-400"
        >
          <template v-if="!inventoryStore.isLoaded">
            Открываем прописи…
          </template>
          <template v-else-if="entries.length === 0">
            Открытые знаки появятся здесь, когда для них доступны трафареты.
          </template>
          <template v-else-if="displayedFilter === 'tier0'">
            Пока нет открытых ключей с трафаретом.
          </template>
          <template v-else>
            Среди открытых знаков нет образцов с таким числом черт.
          </template>
        </div>
      </div>
    </KitScrollbar>

    <!-- Footer Tip -->
    <div v-if="filteredEntries.length" class="compendium-footer shrink-0 border-t border-white/8 bg-black/25 px-4 py-2 text-[11px] leading-snug text-stone-400">
      {{ mode === 'srs'
        ? 'Нажмите на знак, чтобы потренировать его с трафаретом.'
        : selectedId
          ? 'Повторное нажатие на знак снимает трафарет.'
          : 'Нажмите на знак для выбора образца и трафарета.' }}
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
