<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters, formulas, hskWriting, radicalGroups } from '@dao-of-ink/data'
import { canStudyCharacter, formatHskLevel, formatTierStep, getSrsMasteryLabel, isSrsDue, isSrsMastered } from '@dao-of-ink/domain'
import { useMediaQuery } from '@vueuse/core'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSelect from '~/01.kit/kit-select/ui/kit-select.vue'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { matchCharacterSearch } from '~/02.shared/lib/match-character-search'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { writableCharacterIds } from '../lib/writable-characters'
import { extraSignsOption, hskLevelOptions } from '../model/hsk-level-options'

interface Props {
  selectedCharacterId: string | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (event: 'selectCharacter', id: string): void
  (event: 'studyCharacter', id: string): void
}>()

const inventory = useInventoryStore()
const uiStore = useUiStore()
const compact = useMediaQuery('(max-width: 767px)')
const entryHeading = useTemplateRef<HTMLElement>('entryHeading')
const searchField = useTemplateRef<HTMLInputElement>('searchField')

const showArticle = ref(false)
const articleScroll = shallowRef<HTMLElement | null>(null)
const indexScroll = shallowRef<HTMLElement | null>(null)

const searchQuery = ref('')
const activeFilter = ref<'known' | 'all' | 'mastered' | 'due' | 'tier0' | 'composite'>('known')
const levelFilter = ref('all')
const levelOptions = [{ value: 'all', label: 'Все уровни' }, ...hskLevelOptions, extraSignsOption]
const page = ref(0)
const pageSize = 40

const charById = new Map(allCharacters.map(c => [c.id, c]))
const groupById = new Map(radicalGroups.map(g => [g.id, g]))
const formulaById = new Map(formulas.map(f => [f.id, f]))
const writableIds = new Set(writableCharacterIds)
const examWritingByGlyph = new Map(hskWriting.flatMap(group => group.characters.map(glyph => [glyph, group.level] as const)))

const entries = computed(() => {
  const unlockedSet = new Set(inventory.unlockedCharacters)

  return allCharacters
    .map((character) => {
      const isUnlocked = unlockedSet.has(character.id)
      const card = inventory.srsProgress[character.id]
      // Повторение возможно только для прописываемых знаков — как и в Каллиграфии.
      const isDue = isUnlocked && writableIds.has(character.id) && isSrsDue(card, inventory.day)
      const isMastered = isSrsMastered(card)

      return {
        character,
        card,
        isUnlocked,
        isDue,
        isMastered,
        masteryLabel: isUnlocked ? getSrsMasteryLabel(card) : 'Не изучен',
        quantity: inventory.quantity(character.id),
      }
    })
    .sort((a, b) => a.character.tier - b.character.tier || a.character.strokeCount - b.character.strokeCount)
})

const filteredEntries = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const matches = matchCharacterSearch(q, { includeTranslation: true })

  return entries.value.filter((entry) => {
    if (levelFilter.value !== 'all' && levelFilter.value !== String(entry.character.hskLevel || 'extra'))
      return false

    if (activeFilter.value === 'known' && !q && !entry.isUnlocked)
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
const selectedEntry = computed(() => filteredEntries.value.find(entry => entry.character.id === props.selectedCharacterId)
  ?? pageEntries.value[0]
  ?? null)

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

const selectedPartsOfSpeech = computed(() => {
  if (!selectedEntry.value)
    return []

  return selectedEntry.value.character.partOfSpeech.map((posId) => {
    const found = formulaById.get(posId)

    return found ?? {
      id: posId,
      name: posId,
      chineseName: '',
      color: '#a8a29e',
    }
  })
})

watch([searchQuery, activeFilter, levelFilter], () => changePage(0))
watch(pageCount, (count) => {
  if (page.value >= count)
    changePage(Math.max(0, count - 1))
})
watch(() => uiStore.dictionaryLookup, lookup => lookup && revealEntry(lookup.characterId), { immediate: true })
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
    activeFilter.value = 'all'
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

function goToWriting() {
  if (!selectedEntry.value)
    return

  playUiSound('select')
  uiStore.openWriting(selectedEntry.value.character.id)
}

function goToAlchemy() {
  playUiSound('select')
  uiStore.setScreen('game')
}
</script>

<template>
  <div class="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[minmax(15rem,21rem)_minmax(0,1fr)]">
    <!-- Left Column: Search + Unlocked Character List -->
    <div v-show="!compact || !showArticle" class="flex min-h-0 flex-col overflow-hidden border-white/8 md:border-r">
      <div class="shrink-0 space-y-2 border-b border-white/8 bg-black/20 p-3">
        <div class="relative">
          <span class="i-mdi-magnify pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-stone-400" aria-hidden="true" />
          <input
            ref="searchField"
            v-model="searchQuery"
            type="text"
            placeholder="Поиск: иероглиф, пиньинь, перевод…"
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

        <div class="flex flex-wrap gap-1" role="group" aria-label="Фильтр словаря">
          <button
            v-for="tab in ([
              { id: 'known', label: `Открыты (${inventory.unlockedCharacters.length})` },
              { id: 'all', label: `Все (${entries.length})` },
              { id: 'due', label: 'Повтор' },
              { id: 'mastered', label: 'Освоены' },
              { id: 'tier0', label: 'Базовые' },
              { id: 'composite', label: 'Сложные' },
            ] as const)"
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
        <KitSelect v-model="levelFilter" label="Уровень HSK в словаре" :options="levelOptions" />
      </div>

      <KitScrollbar variant="ink" class="min-h-0 flex-1 overflow-hidden" @ready="indexScroll = $event">
        <div class="flex flex-col gap-1.5 p-2.5">
          <KitCharacterCard
            v-for="entry in pageEntries"
            :key="entry.character.id"
            material="paper"
            :char="entry.character.char"
            :pinyin="formatPinyin(entry.character.pinyin)"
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
            <span class="font-mono">{{ formatHskLevel(entry.character.hskLevel) }}</span>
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
        <div class="flex flex-wrap items-start gap-4 rounded-2xl border border-amber-200/18 bg-gradient-to-br from-[#281e15]/85 to-[#17120e]/85 p-4">
          <div class="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-[#b2875a] bg-[#ead7ac] text-5xl leading-none text-[#392116] shadow-inner" lang="zh-Hans">
            {{ selectedEntry.character.char }}
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h3 ref="entryHeading" tabindex="-1" class="m-0 text-lg font-bold text-amber-100">
                {{ selectedEntry.character.translation }}
              </h3>
              <span class="rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-200" lang="zh-Latn-pinyin">
                {{ formatPinyin(selectedEntry.character.pinyin) }}
              </span>
            </div>

            <div class="mt-2 flex flex-wrap items-center gap-2">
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

            <div class="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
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

        <!-- Etymology / Historical Lore -->
        <section v-if="selectedEntry.isUnlocked" class="rounded-xl border border-amber-200/15 bg-black/25 p-3.5">
          <h4 class="m-0 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200/85">
            <span class="i-mdi-scroll-text-outline text-sm text-amber-300" aria-hidden="true" />
            <span>Этимология и смысл</span>
          </h4>
          <p class="m-0 mt-2 text-xs leading-relaxed text-stone-200">
            {{ selectedEntry.character.etymology }}
          </p>
        </section>

        <!-- Composition + Grammar Roles -->
        <div v-if="selectedEntry.isUnlocked" class="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <section class="rounded-xl border border-white/10 bg-black/22 p-3.5">
            <h4 class="m-0 text-xs font-semibold uppercase tracking-wider text-stone-300">
              Состав знака
            </h4>
            <div v-if="selectedComponents.length > 0" class="mt-2.5 flex flex-wrap items-center gap-1.5">
              <template v-for="(comp, index) in selectedComponents" :key="`${comp.id}-${index}`">
                <span v-if="index > 0" class="font-mono text-xs text-stone-500">+</span>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/20 bg-[#251b12] px-2.5 py-1 text-xs text-amber-100 transition-colors hover:border-amber-300/50"
                  @click="selectEntry(comp.id)"
                >
                  <span class="text-base leading-none">{{ comp.char }}</span>
                  <span class="text-[11px] text-stone-300">{{ comp.translation }}</span>
                </button>
              </template>
            </div>
            <p v-else class="m-0 mt-2 text-xs text-stone-400">
              Табличку можно пополнить в Каллиграфии.
            </p>
          </section>

          <section class="rounded-xl border border-white/10 bg-black/22 p-3.5">
            <h4 class="m-0 text-xs font-semibold uppercase tracking-wider text-stone-300">
              Грамматическая роль
            </h4>
            <div class="mt-2.5 flex flex-wrap gap-1.5">
              <span
                v-for="pos in selectedPartsOfSpeech"
                :key="pos.id"
                class="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-black/30 px-2.5 py-1 text-xs text-stone-100"
              >
                <span
                  class="h-2 w-2 rounded-full"
                  :style="{ backgroundColor: pos.color }"
                  aria-hidden="true"
                />
                <span>{{ pos.name }}</span>
                <span v-if="pos.chineseName" class="text-[11px] text-stone-400">{{ pos.chineseName }}</span>
              </span>
            </div>
          </section>
        </div>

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
              v-if="uiStore.isScreenAvailable('writing') && writableIds.has(selectedEntry.character.id)"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/25"
              @click="goToWriting"
            >
              <span class="i-mdi-brush text-sm" aria-hidden="true" />
              <span>Каллиграфия</span>
            </button>
            <button
              v-if="selectedEntry.character.tier > 0"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-medium text-stone-200 transition-colors hover:border-amber-200/40"
              @click="goToAlchemy"
            >
              <span class="i-mdi-flask-round-bottom text-sm text-amber-300" aria-hidden="true" />
              <span>Алхимия</span>
            </button>
          </div>
        </section>
        <section v-else class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/22 p-3.5">
          <template v-if="canStudyCharacter(selectedEntry.character)">
            <span class="text-xs text-stone-300">Откройте знак в занятии, чтобы получить табличку.</span>
            <button type="button" class="rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-400/25" @click="emit('studyCharacter', selectedEntry.character.id)">
              Изучить знак
            </button>
          </template>
          <span v-else class="text-xs text-stone-300">Знак откроется после синтеза, свитка или покупки в Лавке.</span>
        </section>
      </div>

      <div v-else class="flex h-full items-center justify-center p-6 text-xs text-stone-400">
        Выберите знак в списке.
      </div>
    </KitScrollbar>
  </div>
</template>
