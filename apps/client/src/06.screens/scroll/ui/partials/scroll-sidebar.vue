<script setup lang="ts">
import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import type { MysteryScrollStatus } from '~/04.features/research/model/research.store'
import { allCharacters, mysteryScrolls as gameScrolls } from '@dao-of-ink/data'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import CharacterPickerDetail from '~/05.widgets/character-picker/ui/character-picker-detail.vue'
import CharacterPicker from '~/05.widgets/character-picker/ui/character-picker.vue'
import ScrollPaperMark from './scroll-paper-mark.vue'

interface Props {
  activeTab: 'symbols' | 'scrolls'
  closable?: boolean
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'update:activeTab', value: 'symbols' | 'scrolls'): void
  (e: 'symbolSelected', item: CharacterData): void
  (e: 'scrollSelected'): void
  (e: 'pointerdownSymbol', event: PointerEvent, item: CharacterData): void
}>()
const scrollScope = defineModel<'mystery' | 'treatise'>('scope', { required: true })

const scrollStore = useResearchStore()
const uiStore = useUiStore()

const characterById = new Map(allCharacters.map(item => [item.id, item]))
const compositeQuery = ref('')
const compositeLimit = ref(80)

const selectedCharacter = computed(() => scrollStore.availableCharacters.find(item => item.char === scrollStore.selectedTablet))
const filteredCompositeEntries = computed(() => {
  const query = compositeQuery.value.trim().toLowerCase()

  if (!query)
    return scrollStore.compositeStudyEntries

  return scrollStore.compositeStudyEntries
    .filter(entry =>
      entry.character.char.includes(query)
      || entry.character.pinyin.toLowerCase().includes(query)
      || entry.character.translation.toLowerCase().includes(query))
})
const scrollEntries = computed(() => {
  const statusWeight: Record<MysteryScrollStatus, number> = {
    'ready': 0,
    'missing-components': 1,
    'completed': 2,
    'locked-merchant': 3,
    'locked-study': 4,
  }

  return [...gameScrolls]
    .map(scroll => ({
      scroll,
      status: scrollStore.getScrollStatus(scroll),
      target: characterById.get(scroll.targetCharacterId),
    }))
    .sort((a, b) => statusWeight[a.status] - statusWeight[b.status] || a.scroll.tier - b.scroll.tier)
})

watch(compositeQuery, () => {
  compositeLimit.value = 80
})

function openCompositeScroll(character: CharacterData) {
  if (!scrollStore.canStudyCharacterScroll(character))
    return

  void scrollStore.loadCharacterScroll(character)
  playUiSound('select')
  emit('scrollSelected')
  emit('update:activeTab', 'symbols')
}

function getMissingComponents(character: CharacterData | undefined): CharacterData[] {
  if (!character)
    return []

  return character.components
    .map(id => characterById.get(id))
    .filter((comp): comp is CharacterData => Boolean(comp))
}

function canLocateOnMap(scroll: MysteryScrollData): boolean {
  const node = scrollStore.worldNodeById.get(scroll.id)

  return Boolean(node && node.fogState !== 'hidden')
}

function scrollActionLabel(scroll: MysteryScrollData, status: MysteryScrollStatus) {
  if (status === 'locked-merchant')
    return 'Перейти в Лавку'

  if (status === 'completed')
    return 'На карте'

  if (status === 'missing-components')
    return 'Показать на карте'

  if (scrollStore.activeScroll?.id === scroll.id)
    return 'На карте'

  return 'Развернуть'
}

function selectScroll(scroll: MysteryScrollData, status: MysteryScrollStatus) {
  if (status === 'locked-merchant') {
    playUiSound('select')
    uiStore.setScreen('shop')

    return
  }

  if (status === 'ready') {
    void scrollStore.loadScroll(scroll)
    playUiSound('select')
    emit('scrollSelected')
    emit('update:activeTab', 'symbols')

    return
  }

  if (canLocateOnMap(scroll)) {
    void scrollStore.selectMapNode(scroll.id, { focus: true })
    playUiSound('select')
    emit('scrollSelected')
  }
}

function selectSymbol(item: CharacterData) {
  scrollStore.selectedTablet = item.char
  playUiSound('select')
  emit('symbolSelected', item)
}
</script>

<template>
  <aside
    aria-label="Знаки и свитки для постижения"
    class="game-side-panel"
  >
    <!-- Tabs Header -->
    <div class="scroll-panel-header game-side-panel-header flex items-center gap-1.5">
      <button
        v-if="closable"
        type="button"
        aria-label="Закрыть панель «Знаки и свитки»"
        class="grid size-8 shrink-0 place-items-center rounded-lg border border-white/8 bg-black/25 text-amber-100 transition-colors hover:border-amber-200/50"
        @click="emit('close')"
      >
        <span class="i-mdi-close text-sm" aria-hidden="true" />
      </button>
      <div class="grid flex-1 grid-cols-2 gap-1 rounded-xl border border-white/8 bg-black/25 p-1" role="tablist" aria-label="Раздел панели постижения">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'symbols'"
          data-coach="symbols-tab"
          class="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-colors"
          :class="activeTab === 'symbols' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="emit('update:activeTab', 'symbols')"
        >
          <span class="i-mdi-view-grid-outline text-sm" aria-hidden="true" />
          <span>Знаки</span>
        </button>

        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'scrolls'"
          data-coach="scrolls-tab"
          class="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-colors"
          :class="activeTab === 'scrolls' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="emit('update:activeTab', 'scrolls')"
        >
          <span class="i-mdi-script-text-outline text-sm" aria-hidden="true" />
          <span>Свитки</span>
          <span
            v-if="scrollStore.uncompletedOwnedScrolls.length > 0"
            class="font-mono text-[10px] text-amber-300"
          >
            {{ scrollStore.uncompletedOwnedScrolls.length }}
          </span>
        </button>
      </div>
    </div>

    <CharacterPicker v-if="activeTab === 'symbols'" scope="research" :entries="scrollStore.availableCharacters">
      <template v-if="selectedCharacter" #detail>
        <CharacterPickerDetail :character="selectedCharacter" />
      </template>
      <template #tile="{ item }">
        <KitCharacterCard
          layout="compact"
          material="jade"
          :char="item.char"
          :pinyin="formatPinyin(item.pinyin)"
          :quantity="item.available > 1 ? item.available : undefined"
          :selected="scrollStore.selectedTablet === item.char"
          :data-coach="item.id === 'R-bn' ? 'scroll-tablet-bn' : (item.id === 'R-mu' ? 'scroll-tablet-mu' : undefined)"
          class="touch-none cursor-grab active:cursor-grabbing"
          @click="selectSymbol(item)"
          @pointerdown="emit('pointerdownSymbol', $event, item)"
        />
      </template>
      <template #empty>
        Нет доступных табличек. Пополните запас в Каллиграфии или у монаха в Лавке.
      </template>
    </CharacterPicker>

    <!-- TAB 2: MYSTERY SCROLLS & TREATISE COMPOSITE SIGNS -->
    <KitScrollbar v-else variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-2.5 p-3">
        <div
          v-if="scrollStore.isFreeSynthesisUnlocked"
          class="grid grid-cols-2 gap-1 rounded-lg border border-white/8 bg-black/25 p-1"
          role="group"
          aria-label="Вид свитков"
        >
          <button
            type="button"
            class="rounded-md px-2 py-1 text-[11px] font-medium transition-colors"
            :class="scrollScope === 'mystery' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
            :aria-pressed="scrollScope === 'mystery'"
            data-coach="mystery-scrolls"
            @click="scrollScope = 'mystery'"
          >
            Именные свитки
          </button>
          <button
            type="button"
            class="rounded-md px-2 py-1 text-[11px] font-medium transition-colors"
            :class="scrollScope === 'treatise' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
            :aria-pressed="scrollScope === 'treatise'"
            @click="scrollScope = 'treatise'"
          >
            Составные знаки
          </button>
        </div>

        <template v-if="scrollScope === 'mystery' || !scrollStore.isFreeSynthesisUnlocked">
          <article
            v-for="{ scroll, status, target } in scrollEntries"
            :key="scroll.id"
            class="flex flex-col gap-2.5 rounded-xl border p-3 transition-colors"
            :class="scrollStore.activeScroll?.id === scroll.id
              ? 'border-amber-400/60 bg-amber-400/12 shadow-[0_0_16px_rgba(245,158,11,0.14)]'
              : status === 'locked-merchant' || status === 'locked-study'
                ? 'border-dashed border-white/10 bg-black/25 opacity-70'
                : 'border-white/8 bg-white/[0.025] hover:border-amber-200/30'"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2.5">
                <ScrollPaperMark :character="scroll.char" :sealed="status === 'locked-merchant' || status === 'locked-study'" />
                <div class="min-w-0">
                  <h3 class="m-0 flex items-center gap-1.5 text-xs font-semibold text-amber-100">
                    <span>{{ scroll.title }}</span>
                    <span
                      v-if="status === 'completed'"
                      class="i-mdi-check-circle shrink-0 text-sm text-emerald-400"
                      aria-hidden="true"
                    />
                  </h3>
                  <div class="mt-0.5 text-[11px] text-stone-400">
                    <template v-if="status === 'locked-merchant'">
                      Продаётся у Странствующего монаха
                    </template>
                    <template v-else-if="status === 'locked-study' && scroll.studyUnlock">
                      Откройте {{ scroll.studyUnlock.opened }} знаков главы HSK {{ scroll.studyUnlock.level }}
                    </template>
                    <template v-else>
                      <span class="font-mono text-amber-300/85" lang="zh-Latn-pinyin">{{ formatPinyin(scroll.pinyin) }}</span>
                    </template>
                  </div>
                </div>
              </div>
            </div>

            <p class="m-0 border-l border-amber-200/30 pl-2.5 text-[11px] italic leading-relaxed text-stone-300">
              «{{ scroll.hintText }}»
            </p>

            <div
              v-if="status === 'missing-components' && target"
              class="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-200/85"
            >
              <span>Откройте ключи:</span>
              <button
                v-for="comp in getMissingComponents(target)"
                :key="comp.id"
                type="button"
                class="rounded border border-amber-300/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-xs text-amber-100 hover:bg-amber-500/20"
                @click="uiStore.openDictionary(comp.id)"
              >
                {{ comp.char }}
              </button>
            </div>

            <div v-if="status === 'ready' || status === 'locked-merchant' || status === 'completed' || status === 'missing-components' || canLocateOnMap(scroll)" class="flex justify-end gap-1.5">
              <button
                v-if="status === 'locked-merchant' && canLocateOnMap(scroll)"
                type="button"
                class="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-black/25 px-2.5 py-1 text-[11px] font-medium text-stone-300 transition-colors hover:border-amber-200/35 hover:text-amber-100"
                @click="scrollStore.selectMapNode(scroll.id, { focus: true }); playUiSound('select'); emit('scrollSelected')"
              >
                <span class="i-mdi-map-marker-outline text-xs" aria-hidden="true" />
                <span>На карте</span>
              </button>
              <button
                v-if="status === 'ready' || status === 'locked-merchant' || status === 'completed' || status === 'missing-components'"
                type="button"
                :data-coach="scroll.id === 'scroll-lin' && status === 'ready' ? 'unroll-forest' : undefined"
                class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[11px] font-medium transition-colors"
                :class="status === 'locked-merchant'
                  ? 'border-white/15 bg-black/30 text-stone-300 hover:border-amber-300/40 hover:text-amber-100'
                  : status === 'completed'
                    ? 'border-emerald-300/30 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/20'
                    : 'border-amber-300/40 bg-amber-400/14 text-amber-100 hover:bg-amber-400/24'"
                @click="selectScroll(scroll, status)"
              >
                <span
                  :class="status === 'locked-merchant'
                    ? 'i-mdi-storefront-outline'
                    : status === 'completed' || status === 'missing-components'
                      ? 'i-mdi-compass-outline'
                      : 'i-mdi-play'"
                  class="text-xs"
                  aria-hidden="true"
                />
                <span>{{ scrollActionLabel(scroll, status) }}</span>
              </button>
              <button
                v-else-if="canLocateOnMap(scroll)"
                type="button"
                class="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-black/25 px-2.5 py-1 text-[11px] font-medium text-stone-300 transition-colors hover:border-amber-200/35 hover:text-amber-100"
                @click="selectScroll(scroll, status)"
              >
                <span class="i-mdi-map-marker-outline text-xs" aria-hidden="true" />
                <span>В тумане</span>
              </button>
            </div>
          </article>
        </template>

        <template v-else>
          <p class="m-0 text-[11px] leading-relaxed text-stone-300">
            Рецепт появляется, когда вы изучили все его ключи. Выберите знак, чтобы собрать его на столе постижения.
          </p>
          <input
            v-model="compositeQuery"
            type="search"
            aria-label="Поиск составных знаков"
            placeholder="Поиск"
            class="w-full rounded-lg border border-white/12 bg-black/35 px-2.5 py-1.5 text-xs text-amber-100 placeholder-stone-500 outline-none focus:border-amber-300/50"
          >
          <article
            v-for="entry in filteredCompositeEntries.slice(0, compositeLimit)"
            :key="entry.character.id"
            class="flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors"
            :class="scrollStore.activeTargetChar?.id === entry.character.id
              ? 'border-amber-400/60 bg-amber-400/12'
              : 'border-white/8 bg-white/[0.025] hover:border-amber-200/30'"
          >
            <div class="flex min-w-0 items-center gap-2.5">
              <ScrollPaperMark :character="entry.character.char" />
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 text-xs font-semibold text-amber-100">
                  <span class="truncate">{{ entry.character.translation }}</span>
                  <span
                    v-if="entry.isUnlocked"
                    class="i-mdi-check-circle shrink-0 text-xs text-emerald-400"
                    aria-hidden="true"
                  />
                </div>
                <div class="mt-0.5 truncate text-[10px] text-stone-400">
                  <span class="font-mono text-amber-300/80">{{ formatPinyin(entry.character.pinyin) }}</span>
                  · {{ getMissingComponents(entry.character).map(item => item.char).join(' + ') }}
                </div>
              </div>
            </div>

            <button
              type="button"
              class="shrink-0 rounded-lg border border-amber-300/40 bg-amber-400/14 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-400/24"
              @click="openCompositeScroll(entry.character)"
            >
              {{ scrollStore.activeTargetChar?.id === entry.character.id ? 'Текущий' : 'Собрать' }}
            </button>
          </article>
          <p v-if="!filteredCompositeEntries.length" class="m-0 py-3 text-center text-xs text-stone-400">
            Составные знаки не найдены.
          </p>
          <button
            v-if="filteredCompositeEntries.length > compositeLimit"
            type="button"
            class="rounded-lg border border-amber-300/30 px-3 py-2 text-xs text-amber-100 hover:bg-amber-400/14"
            @click="compositeLimit += 80"
          >
            Показать ещё
          </button>
        </template>
      </div>
    </KitScrollbar>

    <!-- Footer Tip -->
    <div v-if="activeTab === 'symbols'" class="scroll-panel-footer shrink-0 border-t border-white/8 bg-black/25 px-4 py-2 text-[11px] leading-snug text-stone-400">
      Перетащите знак на гексы свитка на карте или кликните для выбора.
    </div>
  </aside>
</template>

<style scoped>
@media (max-height: 540px) {
  .scroll-panel-header {
    padding: 8px 10px;
  }

  .scroll-panel-footer {
    display: none;
  }
}
</style>
