<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters, dictionaryNotes, hskWriting, radicalGroups } from '@dao-of-ink/data'
import { formatHskLevel, formatTierStep, getSrsMasteryLabel, isSrsDue, isSrsMastered, resolveCharacterStructure } from '@dao-of-ink/domain'
import { useMediaQuery } from '@vueuse/core'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSelect from '~/01.kit/kit-select/ui/kit-select.vue'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { matchCharacterSearch } from '~/02.shared/lib/match-character-search'
import { useStrokeProfiles } from '~/02.shared/lib/stroke-profiles'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { extraSignsOption, hskLevelOptions } from '../model/hsk-level-options'
import BookDictionaryPractice from './partials/book-dictionary-practice.vue'
import BookDictionaryStructure from './partials/book-dictionary-structure.vue'
import BookDictionaryTone from './partials/book-dictionary-tone.vue'
import BookDictionaryUsage from './partials/book-dictionary-usage.vue'

type DictionaryFilter = 'all' | 'known' | 'mastered' | 'due' | 'tier0' | 'composite'
interface Props {
  selectedCharacterId: string | null
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (event: 'selectCharacter', id: string): void
}>()

const inventory = useInventoryStore()
const researchStore = useResearchStore()
const uiStore = useUiStore()
const compact = useMediaQuery('(max-width: 767px)')
const entryHeading = useTemplateRef<HTMLElement>('entryHeading')
const searchField = useTemplateRef<HTMLInputElement>('searchField')
const { profiles: strokeProfiles, loadStrokeProfiles } = useStrokeProfiles()

const short = useMediaQuery('(max-height: 540px)')
const filtersOpen = ref(false)
const showArticle = ref(false)
const articleScroll = shallowRef<HTMLElement | null>(null)
const indexScroll = shallowRef<HTMLElement | null>(null)
const searchQuery = ref('')
const activeFilter = ref<DictionaryFilter>('known')
const levelFilter = ref('all')
const levelOptions = [{ value: 'all', label: 'Все уровни' }, ...hskLevelOptions, extraSignsOption]
const page = ref(0)
const pageSize = 40
const charById = new Map(allCharacters.map(c => [c.id, c]))
const groupById = new Map(radicalGroups.map(g => [g.id, g]))
const examWritingByGlyph = new Map(hskWriting.flatMap(group => group.characters.map(glyph => [glyph, group.level] as const)))

const strokesById = computed(() => new Map(strokeProfiles.value.map(profile => [profile.id, profile])))
const entries = computed(() => {
  const unlockedSet = new Set(inventory.unlockedCharacters)

  return allCharacters
    .map((character) => {
      const isUnlocked = unlockedSet.has(character.id)
      const isVisible = isUnlocked || inventory.isCampaignComplete
      const card = inventory.srsProgress[character.id]
      // Повторение возможно только для прописываемых знаков — как и в Каллиграфии.
      const isDue = isUnlocked && strokesById.value.has(character.id) && isSrsDue(card, inventory.day, inventory.srsClockMs)
      const isMastered = isUnlocked && isSrsMastered(card)

      return {
        character,
        card,
        isUnlocked,
        isVisible,
        isDue,
        isMastered,
        masteryLabel: isUnlocked ? getSrsMasteryLabel(card) : 'Закрыт',
        quantity: inventory.quantity(character.id),
      }
    })
    .sort((a, b) => a.character.tier - b.character.tier || a.character.strokeCount - b.character.strokeCount)
})
const filterTabs = computed<{ id: DictionaryFilter, label: string }[]>(() => {
  const tabs: { id: DictionaryFilter, label: string }[] = [
    { id: 'known', label: `Открыты (${inventory.unlockedCharacters.length})` },
    { id: 'due', label: 'Повтор' },
    { id: 'mastered', label: 'Освоены' },
  ]

  if (inventory.isCampaignComplete) {
    tabs.unshift({ id: 'all', label: `Все (${allCharacters.length})` })
    tabs.push({ id: 'tier0', label: 'Базовые' }, { id: 'composite', label: 'Сложные' })
  }

  return tabs
})
const filteredEntries = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const matches = matchCharacterSearch(q, { includeTranslation: true })

  return entries.value.filter((entry) => {
    if (levelFilter.value !== 'all' && levelFilter.value !== String(entry.character.hskLevel || 'extra'))
      return false

    // До архива поиск не раскрывает закрытые знаки; после кампании
    // вкладка «Все» ищет по всему словарю.
    if (activeFilter.value === 'known' && !entry.isUnlocked)
      return false

    if (activeFilter.value === 'all' && !entry.isVisible)
      return false

    if (q && !entry.isVisible)
      return false

    if (activeFilter.value === 'mastered' && !entry.isMastered)
      return false

    if (activeFilter.value === 'due' && !entry.isDue)
      return false

    if (activeFilter.value === 'tier0' && entry.character.tier !== 0)
      return false

    if (activeFilter.value === 'composite' && entry.character.tier === 0)
      return false

    return matches(entry.character)
  })
})
const pageCount = computed(() => Math.ceil(filteredEntries.value.length / pageSize))
const pageEntries = computed(() => filteredEntries.value.slice(page.value * pageSize, (page.value + 1) * pageSize))
const selectedEntry = computed(() =>
  filteredEntries.value.find(entry => entry.character.id === props.selectedCharacterId)
  // Переход из другого экрана к закрытому знаку: список фильтру не подменяем,
  // а статья показывает запрошенный знак и «Ключи для свитка».
  ?? entries.value.find(entry => entry.character.id === props.selectedCharacterId && !entry.isUnlocked)
  ?? pageEntries.value[0]
  ?? null)
const isSelectedGlyphVisible = computed(() => {
  const lookup = uiStore.dictionaryLookup

  return selectedEntry.value?.isVisible
    || (lookup?.fromText === true && lookup.characterId === selectedEntry.value?.character.id)
})
const selectedComponents = computed<CharacterData[]>(() => {
  if (!selectedEntry.value)
    return []

  return selectedEntry.value.character.components
    .map(id => charById.get(id))
    .filter((item): item is CharacterData => Boolean(item))
})
const selectedGroup = computed(() => {
  if (!selectedEntry.value)
    return null

  return groupById.get(selectedEntry.value.character.themeGroupId) ?? null
})
const selectedNote = computed(() => selectedEntry.value?.isVisible ? dictionaryNotes[selectedEntry.value.character.char] : undefined)
const resolvedStructure = computed(() =>
  selectedEntry.value?.isVisible
    ? resolveCharacterStructure(selectedEntry.value.character, charById, dictionaryNotes)
    : undefined)
const selectedStrokes = computed(() => selectedEntry.value?.isVisible ? strokesById.value.get(selectedEntry.value.character.id) : undefined)
const selectedEtymology = computed(() => selectedEntry.value?.isVisible ? selectedEntry.value.character.etymology : '')
const canStudySelectedScroll = computed(() =>
  selectedEntry.value ? researchStore.canStudyCharacterScroll(selectedEntry.value.character) : false)

watch(() => inventory.isCampaignComplete, (complete) => {
  if (complete) {
    activeFilter.value = 'all'

    return
  }

  if (activeFilter.value === 'all' || activeFilter.value === 'tier0' || activeFilter.value === 'composite')
    activeFilter.value = 'known'
}, { immediate: true })
watch([searchQuery, activeFilter, levelFilter], () => changePage(0))
watch(pageCount, (count) => {
  if (page.value >= count)
    changePage(Math.max(0, count - 1))
})
watch(() => uiStore.dictionaryLookup, (lookup) => {
  if (!lookup)
    return

  revealEntry(lookup.characterId)

  if (lookup.fromText && !compact.value)
    void nextTick(() => entryHeading.value?.focus({ preventScroll: true }))
}, { immediate: true })
watch(() => props.selectedCharacterId, (id) => {
  if (id && !pageEntries.value.some(entry => entry.character.id === id))
    revealEntry(id)
  else if (id && compact.value)
    openArticle()
}, { immediate: true })
watch(() => selectedEntry.value?.character.id, () => articleScroll.value?.scrollTo(0, 0))

function openArticle() {
  showArticle.value = true
  void nextTick(() => entryHeading.value?.focus({ preventScroll: true }))
}
function showIndex() {
  showArticle.value = false
  void nextTick(() => searchField.value?.focus({ preventScroll: true }))
}
function changePage(nextPage: number) {
  page.value = nextPage
  indexScroll.value?.scrollTo(0, 0)
}
function revealEntry(id: string) {
  if (!filteredEntries.value.some(entry => entry.character.id === id)) {
    searchQuery.value = ''
    levelFilter.value = 'all'
  }

  void nextTick(() => {
    const index = filteredEntries.value.findIndex(entry => entry.character.id === id)

    if (index >= 0)
      changePage(Math.floor(index / pageSize))
  })

  if (compact.value)
    openArticle()
}
function selectEntry(id: string) {
  playUiSound('select')
  emit('selectCharacter', id)

  if (compact.value)
    openArticle()
}
function selectRelatedEntry(id: string) {
  selectEntry(id)

  if (!compact.value)
    void nextTick(() => entryHeading.value?.focus({ preventScroll: true }))
}
function goToWriting() {
  if (!selectedEntry.value)
    return

  playUiSound('select')
  uiStore.openWriting(selectedEntry.value.character.id)
}
function goToScroll() {
  if (!selectedEntry.value)
    return

  playUiSound('select')
  uiStore.openScroll(selectedEntry.value.character.id)
}

void loadStrokeProfiles()
</script>

<template>
  <div class="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden md:grid-cols-[minmax(15rem,21rem)_minmax(0,1fr)]">
    <!-- Left Column: Search + Unlocked Character List -->
    <div v-show="!compact || !showArticle" class="flex min-h-0 flex-col overflow-hidden border-white/8 md:border-r">
      <div class="max-h-[80%] shrink-0 space-y-2 overflow-y-auto border-b border-white/8 bg-black/20 p-3">
        <div class="relative">
          <span class="i-mdi-magnify pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-stone-400" aria-hidden="true" />
          <input
            ref="searchField"
            v-model="searchQuery"
            type="text"
            placeholder="Поиск"
            aria-label="Поиск в словаре"
            class="w-full rounded-xl border border-amber-200/18 bg-black/35 py-1.5 pl-8 pr-7 text-xs text-amber-50 placeholder:text-stone-500 focus:border-amber-300/50 focus:outline-none"
          >
          <button
            v-if="searchQuery"
            type="button"
            class="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-amber-100"
            aria-label="Очистить поиск"
            @click="searchQuery = ''"
          >
            <span class="i-mdi-close text-sm" aria-hidden="true" />
          </button>
        </div>

        <button
          v-if="short"
          type="button"
          class="w-full rounded-lg bg-white/8 p-1.5 text-xs text-amber-100"
          :aria-expanded="filtersOpen"
          @click="filtersOpen = !filtersOpen"
        >
          {{ filtersOpen ? 'Скрыть фильтры' : 'Фильтры' }} · {{ filteredEntries.length }}
        </button>
        <div
          v-show="!short || filtersOpen"
          class="flex flex-wrap gap-1"
          role="group"
          aria-label="Фильтр словаря"
        >
          <button
            v-for="tab in filterTabs"
            :key="tab.id"
            type="button"
            class="rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors"
            :class="activeFilter === tab.id
              ? 'border-amber-300/45 bg-amber-400/18 text-amber-100'
              : 'border-white/8 bg-black/25 text-stone-400 hover:text-stone-200'"
            @click="activeFilter = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>
        <KitSelect
          v-if="!short || filtersOpen"
          v-model="levelFilter"
          label="Уровень HSK в словаре"
          :options="levelOptions"
        />
      </div>

      <KitScrollbar variant="ink" class="min-h-0 flex-1" @ready="indexScroll = $event">
        <div class="flex flex-col gap-1.5 p-2.5 pr-4">
          <KitCharacterCard
            v-for="entry in pageEntries"
            :key="entry.character.id"
            :material="entry.isUnlocked ? 'paper' : 'wood'"
            :char="entry.isVisible ? entry.character.char : '?'"
            :pinyin="entry.isVisible ? formatPinyin(entry.character.pinyin) : ''"
            :translation="entry.isVisible ? entry.character.translation : 'Неизвестный знак'"
            :aria-label="entry.isVisible ? entry.character.translation : undefined"
            :selected="selectedEntry?.character.id === entry.character.id"
            @click="selectEntry(entry.character.id)"
          >
            <span
              class="rounded px-1.5 py-0.25 font-medium"
              :class="entry.isMastered
                ? 'bg-emerald-500/20 text-emerald-200'
                : entry.isDue
                  ? 'bg-amber-400/18 text-amber-200'
                  : 'bg-white/8 text-stone-300'"
            >
              {{ entry.masteryLabel }}
            </span>
            <span v-if="entry.isVisible" class="font-mono">{{ formatHskLevel(entry.character.hskLevel) }}</span>
          </KitCharacterCard>

          <div
            v-if="filteredEntries.length === 0"
            class="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-8 text-center text-xs text-stone-400"
          >
            Нет знаков по этому фильтру.
          </div>
        </div>
      </KitScrollbar>
      <nav v-if="pageCount > 1" class="relative z-1 flex shrink-0 items-center justify-between gap-2 border-t border-white/8 bg-[#1c150f] p-2 text-xs text-stone-300" aria-label="Страницы словаря">
        <button
          type="button"
          class="rounded-lg border border-white/12 px-2 py-1 enabled:hover:border-amber-300/50 disabled:opacity-40"
          :disabled="page === 0"
          @click="changePage(page - 1)"
        >
          Назад
        </button>
        <span class="font-mono">{{ page + 1 }}/{{ pageCount }}</span>
        <button
          type="button"
          class="rounded-lg border border-white/12 px-2 py-1 enabled:hover:border-amber-300/50 disabled:opacity-40"
          :disabled="page + 1 === pageCount"
          @click="changePage(page + 1)"
        >
          Вперёд
        </button>
      </nav>
    </div>

    <!-- Right Column: Detailed Character Folio -->
    <KitScrollbar
      v-show="!compact || showArticle"
      variant="ink"
      class="min-h-0 flex-1"
      @ready="articleScroll = $event"
    >
      <div v-if="compact" class="px-4 pt-3">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/25 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-300/10"
          @click="showIndex"
        >
          <span class="i-mdi-arrow-left text-sm" aria-hidden="true" />
          Список знаков
        </button>
      </div>
      <div v-if="selectedEntry" class="flex flex-col gap-4 p-4 sm:p-5">
        <!-- Hero Row -->
        <div :data-coach="selectedEntry.character.id === 'R-shui' ? 'book-water-detail' : undefined" class="flex flex-wrap items-start gap-4 rounded-2xl border border-amber-200/18 bg-gradient-to-br from-[#281e15]/85 to-[#17120e]/85 p-4">
          <div
            class="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 text-5xl leading-none shadow-inner"
            :class="selectedEntry.isVisible
              ? 'border-[#b2875a] bg-[#ead7ac] text-[#392116]'
              : 'border-amber-200/20 bg-black/25 text-amber-200/70'"
            :lang="isSelectedGlyphVisible ? 'zh-Hans' : undefined"
            :aria-hidden="!isSelectedGlyphVisible"
          >
            {{ isSelectedGlyphVisible ? selectedEntry.character.char : '?' }}
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h3 ref="entryHeading" tabindex="-1" class="m-0 text-lg font-bold text-amber-100">
                {{ selectedEntry.isVisible ? selectedEntry.character.translation : 'Неизвестный знак' }}
              </h3>
              <span v-if="selectedEntry.isVisible" class="rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-200" lang="zh-Latn-pinyin">
                {{ formatPinyin(selectedEntry.character.pinyin) }}
              </span>
            </div>

            <div v-if="selectedEntry.isVisible" class="mt-2 flex flex-wrap items-center gap-2">
              <KitSpeakBtn
                :text="selectedEntry.character.char"
                :character-id="selectedEntry.character.id"
                label="Произнести"
                size="sm"
              />
              <KitSpeakBtn
                :text="selectedEntry.character.char"
                :character-id="`${selectedEntry.character.id}-slow`"
                :rate="0.6"
                label="Медленно (тон)"
                size="sm"
              />
            </div>

            <div v-if="selectedEntry.isVisible" class="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span class="rounded-md border border-white/12 bg-black/30 px-2 py-0.5 text-stone-300">
                {{ formatHskLevel(selectedEntry.character.hskLevel) }}
              </span>
              <span v-if="examWritingByGlyph.has(selectedEntry.character.char)" class="rounded-md border border-white/12 bg-black/30 px-2 py-0.5 text-stone-300">
                Письмо HSK · {{ examWritingByGlyph.get(selectedEntry.character.char) }}
              </span>
              <span class="rounded-md border border-white/12 bg-black/30 px-2 py-0.5 text-stone-300">
                {{ formatTierStep(selectedEntry.character.tier) }}
              </span>
              <span class="rounded-md border border-white/12 bg-black/30 px-2 py-0.5 text-stone-300">
                {{ selectedEntry.character.strokeCount }} черт
              </span>
              <span v-if="selectedGroup" class="rounded-md border border-amber-200/20 bg-amber-400/10 px-2 py-0.5 text-amber-200">
                {{ selectedGroup.name }}
              </span>
              <span
                v-if="selectedEntry.character.variants.length > 0"
                class="rounded-md border border-white/12 bg-black/30 px-2 py-0.5 text-stone-300"
              >
                Варианты: {{ selectedEntry.character.variants.join(', ') }}
              </span>
            </div>
          </div>
        </div>

        <div
          v-if="selectedEntry.isVisible || selectedComponents.length > 0"
          class="grid items-stretch gap-3"
          :class="{ 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]': selectedEntry.isVisible && (selectedComponents.length > 0 || resolvedStructure || selectedEtymology) }"
        >
          <BookDictionaryStructure
            :components="selectedComponents"
            :etymology="selectedEtymology"
            :locked="!selectedEntry.isVisible"
            :structure="resolvedStructure"
            @select="selectRelatedEntry"
          />
          <BookDictionaryTone v-if="selectedEntry.isVisible" :pinyin="selectedEntry.character.pinyin" />
        </div>

        <BookDictionaryPractice v-if="selectedStrokes" :key="selectedStrokes.id" :profile="selectedStrokes" />
        <BookDictionaryUsage
          v-if="selectedEntry.isVisible"
          :character="selectedEntry.character"
          :note="selectedNote"
          @select="selectRelatedEntry"
        />
        <!-- SRS Memory Card Status & Quick Actions -->
        <section v-if="selectedEntry.isUnlocked" class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/22 p-3.5">
          <div class="space-y-1 text-xs">
            <div class="flex items-center gap-2">
              <span class="font-semibold text-amber-100">Память (SRS): {{ selectedEntry.masteryLabel }}</span>
              <span class="rounded bg-white/8 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                На полке: ×{{ selectedEntry.quantity }}
              </span>
            </div>
            <div class="text-[11px] text-stone-400">
              <template v-if="selectedEntry.card">
                Успешных повторов: {{ selectedEntry.card.repetitions }} ·
                {{ selectedEntry.isDue ? 'Ждёт повторения сегодня' : `Следующий повтор: День ${selectedEntry.card.dueDay}` }}
              </template>
              <template v-else>
                Ещё не повторялся в утренней практике Каллиграфии.
              </template>
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              v-if="uiStore.isScreenAvailable('writing') && selectedStrokes"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/25"
              @click="goToWriting"
            >
              <span class="i-mdi-brush text-sm" aria-hidden="true" />
              <span>Каллиграфия</span>
            </button>
            <button
              v-if="selectedEntry.character.tier > 0 && canStudySelectedScroll && uiStore.isScreenAvailable('scroll')"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-medium text-stone-200 transition-colors hover:border-amber-200/40"
              @click="goToScroll"
            >
              <span class="i-mdi-script-text-outline text-sm text-amber-300" aria-hidden="true" />
              <span>Постичь в Свитках</span>
            </button>
          </div>
        </section>
        <section v-if="!selectedEntry.isVisible" class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/22 p-3.5">
          <template v-if="canStudySelectedScroll && uiStore.isScreenAvailable('scroll')">
            <span class="text-xs text-stone-300">Ключи уже открыты — разверните свиток для этого знака.</span>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-400/25"
              @click="goToScroll"
            >
              <span class="i-mdi-script-text-outline text-sm" aria-hidden="true" />
              <span>Постичь в Свитках</span>
            </button>
          </template>
          <span v-else-if="selectedEntry.character.tier === 0" class="text-xs text-stone-300">Базовый знак откроется, когда вы получите его табличку в Лавке.</span>
          <span v-else class="text-xs text-stone-300">Добудьте составные ключи выше или приобретите свиток, чтобы постичь этот знак.</span>
        </section>
      </div>

      <div v-else class="flex h-full items-center justify-center p-6 text-xs text-stone-400">
        Выберите знак в списке.
      </div>
    </KitScrollbar>
  </div>
</template>
