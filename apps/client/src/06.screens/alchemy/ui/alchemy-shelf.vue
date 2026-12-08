<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSegmentedControl from '~/01.kit/kit-segmented-control/ui/kit-segmented-control.vue'
import KitSegmentedOption from '~/01.kit/kit-segmented-control/ui/kit-segmented-option.vue'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { matchCharacterSearch } from '~/02.shared/lib/match-character-search'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'

interface Props {
  deskMode?: 'alchemy' | 'amulet'
  embedded?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  deskMode: 'alchemy',
  embedded: false,
})

const emit = defineEmits<{
  (event: 'pointerdownTablet', pointerEvent: PointerEvent, item: CharacterData): void
}>()

const uiStore = useUiStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const alchemy = useAlchemyStore()
const amulet = useAmuletStore()

const searchQuery = ref('')
const tierFilter = ref<'all' | 'primitives' | 'composites'>('all')
const inspectedId = ref<string | null>(null)

const totalCatalogCount = allCharacters.length

const placedCharacter = computed(() => props.deskMode === 'amulet'
  ? amulet.slots.at(-1)?.character
  : alchemy.tableSlots.at(-1))

const inspectedCharacter = computed(() => {
  if (inspectedId.value) {
    const hovered = inventory.entries.find(item => item.id === inspectedId.value)

    if (hovered)
      return hovered
  }

  if (placedCharacter.value)
    return placedCharacter.value

  return onboarding.step === 'craft' ? inventory.entries[0] ?? null : null
})

const filteredItems = computed(() => {
  const matches = matchCharacterSearch(searchQuery.value)

  return inventory.entries.filter((item) => {
    if (tierFilter.value === 'primitives' && item.tier !== 0)
      return false

    if (tierFilter.value === 'composites' && item.tier === 0)
      return false

    return matches(item)
  })
})

function handleQuickPlace(item: CharacterData) {
  inspectedId.value = item.id
  const added = props.deskMode === 'amulet'
    ? amulet.addCharacterToScroll(item.id)
    : alchemy.addToTable(item.id)
  playUiSound(added ? 'place' : 'remove')
}

function handleInspect(item: CharacterData) {
  inspectedId.value = item.id
}
</script>

<template>
  <aside
    aria-label="Полка деревянных табличек и инвентарь"
    :class="embedded ? 'flex min-h-0 flex-1 flex-col' : 'game-side-panel'"
  >
    <!-- Header -->
    <div class="shelf-header game-side-panel-header" :class="{ 'is-embedded': embedded }">
      <div v-if="!embedded" class="flex items-center justify-between gap-2">
        <div>
          <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
            Полка табличек
          </h2>
          <p class="shelf-subtitle m-0 mt-0.5 text-[11px] text-stone-400">
            {{ deskMode === 'amulet' ? 'Тяните на свиток или кликайте' : 'Тяните в круг или кликайте' }}
          </p>
        </div>
        <span class="shrink-0 rounded-full border border-amber-300/25 bg-amber-300/10 px-2.5 py-0.5 font-mono text-[11px] text-amber-200">
          {{ inventory.unlockedCharacters.length }} / {{ totalCatalogCount }}
        </span>
      </div>

      <!-- Search Input -->
      <div class="shelf-search flex items-center gap-1.5" :class="embedded ? 'mt-0' : 'mt-2.5'">
        <div class="relative min-w-0 flex-1">
          <span class="i-mdi-magnify pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-stone-500" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Знак или пиньинь"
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
      </div>

      <!-- Inspected Tablet Meaning & Pronunciation -->
      <div
        v-if="inspectedCharacter"
        class="shelf-inspect mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-300/18 bg-black/28 px-2.5 py-1.5"
      >
        <div class="flex min-w-0 items-center gap-2">
          <span class="text-lg font-semibold leading-none text-amber-100" lang="zh-Hans">{{ inspectedCharacter.char }}</span>
          <div class="min-w-0">
            <div class="truncate text-xs font-medium text-amber-100">
              {{ inspectedCharacter.translation }}
            </div>
            <div class="font-mono text-[10px] text-amber-300/85" lang="zh-Latn-pinyin">
              {{ formatPinyin(inspectedCharacter.pinyin) }}
            </div>
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <KitSpeakBtn :text="inspectedCharacter.char" size="xs" />
          <DictionaryLink :character-id="inspectedCharacter.id" class="text-amber-200" />
        </div>
      </div>

      <!-- Tier Filters -->
      <KitSegmentedControl class="shelf-filters mt-2 grid grid-cols-3 text-[11px]" aria-label="Фильтр табличек по уровню">
        <KitSegmentedOption
          :selected="tierFilter === 'all'"
          @click="tierFilter = 'all'"
        >
          Все
        </KitSegmentedOption>
        <KitSegmentedOption
          :selected="tierFilter === 'primitives'"
          @click="tierFilter = 'primitives'"
        >
          Ключи
        </KitSegmentedOption>
        <KitSegmentedOption
          :selected="tierFilter === 'composites'"
          @click="tierFilter = 'composites'"
        >
          Сложные
        </KitSegmentedOption>
      </KitSegmentedControl>
    </div>

    <!-- Tablets Grid -->
    <KitScrollbar variant="ink" class="min-h-0 flex-1">
      <div v-if="!inventory.isLoaded" class="p-6 text-center text-xs text-amber-200/80">
        Загружаем лавку…
      </div>

      <div v-else-if="filteredItems.length > 0" class="shelf-grid grid grid-cols-2 gap-2 p-3">
        <KitCharacterCard
          v-for="item in filteredItems"
          :key="item.id"
          layout="tile"
          :char="item.char"
          :pinyin="formatPinyin(item.pinyin)"
          :disabled="item.available <= 0 || alchemy.isCrafting"
          :data-current="placedCharacter?.id === item.id || undefined"
          :data-coach="item.id === 'R-mu' ? 'alchemy-tablet-mu' : undefined"
          @mouseenter="handleInspect(item)"
          @focus="handleInspect(item)"
          @click="handleQuickPlace(item)"
          @pointerdown="item.available > 0 && !alchemy.isCrafting && emit('pointerdownTablet', $event, item)"
        >
          <span :aria-label="`В запасе ${item.available}`" class="rounded bg-black/40 px-1 py-0.25 font-mono font-semibold text-emerald-300">
            ×{{ item.available }}
          </span>
        </KitCharacterCard>
      </div>

      <div v-else class="flex flex-col items-center gap-3 p-6 text-center">
        <span class="i-mdi-brush-variant text-3xl text-amber-300/60" aria-hidden="true" />
        <p class="m-0 text-xs leading-relaxed text-stone-400">
          {{ inventory.entries.length === 0 ? 'На полках пусто. Напишите базовые ключи в каллиграфии.' : 'По этому фильтру табличек не найдено.' }}
        </p>
        <button
          v-if="inventory.entries.length === 0 && uiStore.isScreenAvailable('writing')"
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
    <div v-if="uiStore.isScreenAvailable('writing')" class="shelf-footer flex items-center justify-between border-t border-white/8 bg-black/25 px-3.5 py-2 text-[11px] text-stone-400">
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

  .shelf-header.is-embedded {
    padding: 6px 10px 7px;
  }

  .shelf-header.is-embedded .shelf-search {
    margin-top: 0;
  }

  .shelf-subtitle,
  .shelf-footer {
    display: none;
  }

  .shelf-search {
    margin-top: 6px;
  }

  .shelf-inspect {
    margin-top: 4px;
    padding: 3px 8px;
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
}
</style>
