<script setup lang="ts">
import type { WritingPracticeMode } from '@dao-of-ink/domain'
import type { WritingOutcome } from '~/04.features/writing/model/writing.store'
import { allCharacters } from '@dao-of-ink/data'
import { getSrsMasteryLabel } from '@dao-of-ink/domain'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import { useCharacterPickerStore } from '~/05.widgets/character-picker/model/character-picker.store'
import CharacterPicker from '~/05.widgets/character-picker/ui/character-picker.vue'

interface CompendiumEntry {
  id: string
  char: string
  pinyin: string
  tier: number
  hskLevel: number | null
  strokeCount: number
  quantity: number
  isDue: boolean
  masteryLabel: string
  masked: boolean
}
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

const inventoryStore = useInventoryStore()
const writingStore = useWritingStore()
const picker = useCharacterPickerStore()

const catalogMap = new Map(allCharacters.map(c => [c.id, c]))

const dueSet = computed(() => new Set(props.dueIds))
const entries = computed<CompendiumEntry[]>(() => {
  return writingStore.unlockedStrokes.map((stroke) => {
    const info = catalogMap.get(stroke.id)
    const isDue = dueSet.value.has(stroke.id)
    const masked = props.mode === 'srs' && props.srsTargetId === stroke.id

    return {
      id: stroke.id,
      char: stroke.char,
      pinyin: info?.pinyin ?? '',
      tier: info?.tier ?? 0,
      hskLevel: info?.hskLevel ?? null,
      strokeCount: stroke.medians.length,
      quantity: inventoryStore.quantity(stroke.id),
      isDue,
      masteryLabel: getSrsMasteryLabel(inventoryStore.srsProgress[stroke.id]),
      masked,
    }
  })
})
const matchingStrokeCount = computed(() => {
  if (props.currentStrokeCount === 0)
    return 0

  return entries.value.filter(entry => entry.strokeCount === props.currentStrokeCount).length
})
const activeFilter = computed(() =>
  picker.writingFilter === 'matching' && props.currentStrokeCount === 0 ? 'all' : picker.writingFilter)
const visibleEntries = computed(() => {
  if (activeFilter.value === 'matching')
    return entries.value.filter(entry => !entry.masked && entry.strokeCount === props.currentStrokeCount)

  return entries.value
})

function toggleStrokeFilter() {
  picker.writingFilter = activeFilter.value === 'matching' ? 'all' : 'matching'
}
function toggleSelection(id: string) {
  emit('select', props.selectedId === id && props.mode === 'free' ? null : id)
}
</script>

<template>
  <aside
    aria-label="Справочник иероглифов для каллиграфии"
    data-writing-compendium
    :class="embedded ? 'flex min-h-0 flex-1 flex-col' : 'game-side-panel'"
  >
    <CharacterPicker scope="writing" :entries="visibleEntries" :result-key="activeFilter === 'matching' ? `matching:${currentStrokeCount}` : activeFilter">
      <template #header>
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
              Прописи знаков
            </h2>
            <p v-if="mode === 'srs'" class="compendium-subtitle m-0 mt-0.5 text-[11px] text-stone-400">
              К повторению сегодня: {{ dueIds.length }}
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
      </template>
      <template v-if="currentStrokeCount > 0" #actions>
        <button
          type="button"
          class="rounded-md border border-white/10 px-1.5 py-0.5 hover:text-amber-100 aria-pressed:border-amber-400/40 aria-pressed:text-amber-100"
          :aria-pressed="activeFilter === 'matching'"
          @click="toggleStrokeFilter"
        >
          По чертам ({{ currentStrokeCount }})
        </button>
      </template>
      <template #tile="{ item: entry }">
        <KitCharacterCard
          layout="compact"
          material="practice"
          :char="entry.masked ? '？' : entry.char"
          :pinyin="entry.masked ? '' : formatPinyin(entry.pinyin)"
          :selected="mode === 'free' ? selectedId === entry.id : undefined"
          :aria-label="entry.masked ? 'Текущий знак' : `${entry.char}, ${formatPinyin(entry.pinyin)}, ${entry.strokeCount} черт, ${entry.isDue ? 'к повторению' : entry.masteryLabel}`"
          :title="entry.masked ? undefined : entry.masteryLabel"
          :data-current="entry.masked || undefined"
          :data-compendium-char="entry.masked ? undefined : entry.char"
          :class="{
            'ring-1 ring-emerald-400/65': lastOutcome && ['memory', 'free'].includes(lastOutcome.status) && lastOutcome.char === entry.char,
            'ring-1 ring-amber-300/30': !entry.masked && currentStrokeCount > 0 && entry.strokeCount === currentStrokeCount,
          }"
          @click="toggleSelection(entry.id)"
        >
          <template v-if="!entry.masked">
            <span class="whitespace-nowrap">{{ entry.strokeCount }} ч.</span>
            <span v-if="entry.isDue" class="text-sky-200">Повтор</span>
            <span v-if="entry.quantity > 1" class="whitespace-nowrap font-mono text-emerald-300">×{{ entry.quantity }}</span>
          </template>
        </KitCharacterCard>
      </template>
      <template #empty>
        <template v-if="!inventoryStore.isLoaded">
          Открываем прописи…
        </template>
        <template v-else-if="activeFilter === 'matching'">
          В открытых прописях нет знаков с таким числом черт.
        </template>
        <template v-else>
          Открытые знаки появятся здесь, когда для них доступны трафареты.
        </template>
      </template>
    </CharacterPicker>

    <!-- Footer Tip -->
    <div v-if="entries.length" class="compendium-footer shrink-0 border-t border-white/8 bg-black/25 px-4 py-2 text-[11px] leading-snug text-stone-400">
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
  .compendium-subtitle,
  .compendium-footer {
    display: none;
  }
}
</style>
