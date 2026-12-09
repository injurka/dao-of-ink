<script setup lang="ts">
import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import type { MysteryScrollStatus } from '~/04.features/research/model/research.store'
import { mysteryScrolls as gameScrolls } from '@dao-of-ink/data'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import CharacterPickerDetail from '~/05.widgets/character-picker/ui/character-picker-detail.vue'
import CharacterPicker from '~/05.widgets/character-picker/ui/character-picker.vue'

interface Props {
  activeTab: 'symbols' | 'scrolls'
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:activeTab', value: 'symbols' | 'scrolls'): void
  (e: 'symbolSelected', item: CharacterData): void
  (e: 'scrollSelected'): void
  (e: 'pointerdownSymbol', event: PointerEvent, item: CharacterData): void
}>()

const scrollStore = useResearchStore()
const uiStore = useUiStore()

const selectedCharacter = computed(() => scrollStore.availableCharacters.find(item => item.char === scrollStore.selectedTablet))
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
    }))
    .sort((a, b) => statusWeight[a.status] - statusWeight[b.status] || a.scroll.tier - b.scroll.tier)
})

function canStudy(status: MysteryScrollStatus) {
  return status === 'ready' || status === 'completed'
}

function scrollActionLabel(scroll: MysteryScrollData, status: MysteryScrollStatus) {
  if (status === 'locked-merchant')
    return 'У монаха в Лавке'

  if (status === 'locked-study')
    return 'Изучите главу HSK'

  if (status === 'missing-components')
    return 'Откройте ключи'

  if (scrollStore.activeScroll?.id === scroll.id)
    return 'Текущий'

  if (status === 'completed')
    return 'Повторить'

  return 'Развернуть'
}

function tierBadgeClass(tier: number): string {
  if (tier === 1)
    return 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'

  if (tier === 2)
    return 'border-amber-400/35 bg-amber-500/12 text-amber-200'

  if (tier >= 3)
    return 'border-purple-400/35 bg-purple-500/12 text-purple-200'

  return 'border-white/10 bg-white/6 text-stone-300'
}

function selectScroll(scroll: MysteryScrollData, status: MysteryScrollStatus) {
  if (status === 'locked-merchant') {
    playUiSound('select')
    uiStore.setScreen('shop')

    return
  }

  if (!canStudy(status))
    return

  void scrollStore.loadScroll(scroll)
  playUiSound('select')
  emit('scrollSelected')
  emit('update:activeTab', 'symbols')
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
    <div class="scroll-panel-header game-side-panel-header">
      <div class="grid grid-cols-2 gap-1 rounded-xl border border-white/8 bg-black/25 p-1" role="tablist" aria-label="Раздел панели постижения">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'symbols'"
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
          :selected="scrollStore.selectedTablet === item.char"
          class="cursor-grab active:cursor-grabbing"
          @click="selectSymbol(item)"
          @pointerdown="emit('pointerdownSymbol', $event, item)"
        >
          <span v-if="item.available > 1" class="whitespace-nowrap font-mono text-emerald-300">×{{ item.available }}</span>
        </KitCharacterCard>
      </template>
      <template #empty>
        Нет доступных табличек. Пополните запас в Каллиграфии или Алхимии.
      </template>
    </CharacterPicker>

    <!-- TAB 2: MYSTERY SCROLLS -->
    <KitScrollbar v-else variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-2.5 p-3">
        <article
          v-for="{ scroll, status } in scrollEntries"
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
              <div
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-2xl leading-none"
                :class="status === 'locked-merchant' || status === 'locked-study'
                  ? 'border-white/10 bg-black/35 text-stone-500'
                  : 'border-amber-300/35 bg-[#291f15] text-amber-100'"
              >
                {{ status === 'locked-merchant' || status === 'locked-study' ? '？' : scroll.char }}
              </div>
              <div class="min-w-0">
                <h3 class="m-0 flex items-center gap-1.5 text-xs font-semibold text-amber-100">
                  <span class="truncate">{{ scroll.title }}</span>
                  <span
                    v-if="status === 'completed'"
                    class="i-mdi-check-circle shrink-0 text-sm text-emerald-400"
                    title="Постигнуто"
                    aria-hidden="true"
                  />
                </h3>
                <div class="mt-0.5 truncate text-[11px] text-stone-400">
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

            <span class="shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px]" :class="tierBadgeClass(scroll.tier)">
              T{{ scroll.tier }}
            </span>
          </div>

          <p class="m-0 rounded-lg border border-white/6 bg-black/25 px-2.5 py-1.5 text-[11px] italic leading-snug text-stone-400">
            «{{ scroll.hintText }}»
          </p>

          <div class="flex justify-end">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              :class="status === 'locked-merchant'
                ? 'border-white/15 bg-black/30 text-stone-300 hover:border-amber-300/40 hover:text-amber-100'
                : 'border-amber-300/40 bg-amber-400/14 text-amber-100 hover:bg-amber-400/24'"
              :disabled="status === 'missing-components' || status === 'locked-study'"
              @click="selectScroll(scroll, status)"
            >
              <span
                :class="status === 'locked-merchant' ? 'i-mdi-storefront-outline' : 'i-mdi-play'"
                class="text-xs"
                aria-hidden="true"
              />
              <span>{{ scrollActionLabel(scroll, status) }}</span>
            </button>
          </div>
        </article>
      </div>
    </KitScrollbar>

    <!-- Footer Tip -->
    <div class="scroll-panel-footer shrink-0 border-t border-white/8 bg-black/25 px-4 py-2 text-[11px] leading-snug text-stone-400">
      {{ activeTab === 'symbols'
        ? 'Перетащите знак на гексы стола или кликните для выбора.'
        : 'Свитки открываются по главам HSK. Часть свитков продаёт монах.' }}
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
