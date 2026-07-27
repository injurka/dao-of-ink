<script setup lang="ts">
import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import { useResearchStore } from '~/04.features/research/model/research.store'

defineProps<{
  isOpen: boolean
  activeTab: 'symbols' | 'scrolls'
}>()

const emit = defineEmits<{
  (e: 'update:isOpen', value: boolean): void
  (e: 'update:activeTab', value: 'symbols' | 'scrolls'): void
  (e: 'pointerdown-symbol', event: PointerEvent, item: CharacterData): void
}>()

const researchStore = useResearchStore()

const selectedTierFilter = ref<number | 'all'>('all')
const searchQuery = ref('')
const hoveredChar = ref<CharacterData | null>(null)

// Filtered list of characters
const filteredCharacters = computed(() => {
  return allCharacters.filter((item) => {
    // Tier filter
    if (selectedTierFilter.value !== 'all' && item.tier !== selectedTierFilter.value) {
      return false
    }

    // Search query filter
    if (searchQuery.value.trim()) {
      const q = searchQuery.value.trim().toLowerCase()
      const matchesChar = item.char.includes(q)
      const matchesPinyin = item.pinyin.toLowerCase().includes(q)
      const matchesTrans = item.translation.toLowerCase().includes(q)
      return matchesChar || matchesPinyin || matchesTrans
    }

    return true
  })
})

// Active character object
const selectedCharObj = computed(() => {
  return allCharacters.find(c => c.char === researchStore.selectedTablet) || null
})

function selectScroll(scroll: MysteryScrollData) {
  researchStore.loadScroll(scroll)
  emit('update:activeTab', 'symbols')
}

function getDifficultyBadgeClass(difficulty: MysteryScrollData['difficulty']) {
  switch (difficulty) {
    case 'Легкий':
      return 'bg-emerald-950/60 text-emerald-300 border-emerald-800/50'
    case 'Средний':
      return 'bg-amber-950/60 text-amber-300 border-amber-800/50'
    case 'Сложный':
      return 'bg-orange-950/60 text-orange-300 border-orange-800/50'
    case 'Легендарный':
      return 'bg-purple-950/60 text-purple-300 border-purple-800/50'
    default:
      return 'bg-slate-800 text-slate-300 border-slate-700'
  }
}
</script>

<template>
  <div>
    <!-- Semi-transparent Unfolding Mystical Panel -->
    <Transition name="ink-slide">
      <div
        v-if="isOpen"
        class="absolute top-6 left-6 z-20 w-96 h-[calc(100vh-3rem)] border border-amber-500/30 bg-slate-950/75 backdrop-blur-xl flex flex-col p-5 shadow-[0_8px_32px_rgba(0,0,0,0.7)] rounded-2xl overflow-hidden bg-gradient-to-b from-slate-900/80 via-slate-950/70 to-slate-900/80"
      >
        <!-- Decorative Top Ink Glow Line -->
        <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-amber-500/60 to-transparent" />

        <!-- Panel Main Header & Tabs Switcher -->
        <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-800/80">
          <div class="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-800/80 w-full">
            <button
              class="flex-1 py-1.5 px-3 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-2"
              :class="activeTab === 'symbols'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'"
              @click="emit('update:activeTab', 'symbols')"
            >
              <div class="i-mdi-format-font text-base" />
              Иероглифы
              <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400">
                {{ allCharacters.length }}
              </span>
            </button>

            <button
              class="flex-1 py-1.5 px-3 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-2"
              :class="activeTab === 'scrolls'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'"
              @click="emit('update:activeTab', 'scrolls')"
            >
              <div class="i-mdi-scroll-text-outline text-base" />
              Свитки
              <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400">
                {{ mysteryScrolls.length }}
              </span>
            </button>
          </div>
        </div>

        <!-- TAB 1: ALL SYMBOLS / KANJI -->
        <div v-if="activeTab === 'symbols'" class="flex-grow flex flex-col min-h-0">
          <!-- Search & Filter Controls -->
          <div class="space-y-2 mb-3">
            <div class="relative">
              <input
                v-model="searchQuery"
                type="text"
                placeholder="Поиск по знаку, пиньин..."
                class="w-full bg-slate-900/60 border border-slate-700/60 rounded-xl px-3 py-1.5 pl-9 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500/60 transition-colors"
              >
              <div class="i-mdi-magnify absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none" />
              <button
                v-if="searchQuery"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                @click="searchQuery = ''"
              >
                <div class="i-mdi-close text-xs" />
              </button>
            </div>

            <!-- Tier Pills -->
            <div class="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
              <button
                class="px-2.5 py-1 rounded-lg border transition-all whitespace-nowrap"
                :class="selectedTierFilter === 'all'
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:border-slate-700'"
                @click="selectedTierFilter = 'all'"
              >
                Все ({{ allCharacters.length }})
              </button>
              <button
                class="px-2.5 py-1 rounded-lg border transition-all whitespace-nowrap"
                :class="selectedTierFilter === 0
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:border-slate-700'"
                @click="selectedTierFilter = 0"
              >
                Радикалы
              </button>
              <button
                class="px-2.5 py-1 rounded-lg border transition-all whitespace-nowrap"
                :class="selectedTierFilter === 1
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:border-slate-700'"
                @click="selectedTierFilter = 1"
              >
                Простые
              </button>
              <button
                class="px-2.5 py-1 rounded-lg border transition-all whitespace-nowrap"
                :class="selectedTierFilter === 2
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:border-slate-700'"
                @click="selectedTierFilter = 2"
              >
                Сложные
              </button>
            </div>
          </div>

          <!-- Symbols Grid -->
          <div class="flex-grow overflow-y-auto pr-1 grid grid-cols-4 gap-2 content-start min-h-0 custom-scrollbar py-1">
            <button
              v-for="item in filteredCharacters"
              :key="item.id"
              class="aspect-square flex flex-col items-center justify-center rounded-xl transition-all duration-200 border relative overflow-hidden group p-1 cursor-grab active:cursor-grabbing select-none"
              :class="researchStore.selectedTablet === item.char
                ? 'bg-amber-500/25 border-amber-400 text-amber-300 ring-1 ring-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.3)] backdrop-blur-md'
                : 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:bg-slate-800/80 hover:border-amber-500/50 hover:text-amber-200'"
              @click="researchStore.selectedTablet = item.char"
              @pointerdown="emit('pointerdown-symbol', $event, item)"
              @mouseenter="hoveredChar = item"
              @mouseleave="hoveredChar = null"
            >
              <span class="text-xl font-normal leading-none mb-0.5 relative z-10 pointer-events-none">{{ item.char }}</span>
              <span class="text-[10px] opacity-75 font-mono leading-none relative z-10 pointer-events-none">{{ item.pinyin }}</span>
              <div class="absolute inset-0 bg-amber-500/15 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            </button>
          </div>

          <!-- Bottom Info Box for Selected or Hovered Character -->
          <div class="mt-3 pt-3 border-t border-slate-800/80 bg-slate-900/50 rounded-xl p-3 flex-shrink-0 min-h-[90px] flex flex-col justify-center">
            <template v-if="hoveredChar || selectedCharObj">
              <div class="flex items-center gap-2 mb-1">
                <span class="text-2xl text-amber-400 font-medium leading-none">
                  {{ (hoveredChar || selectedCharObj)?.char }}
                </span>
                <div>
                  <div class="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    {{ (hoveredChar || selectedCharObj)?.translation }}
                    <span class="text-[10px] text-amber-400/80 font-mono">
                      [{{ (hoveredChar || selectedCharObj)?.pinyin }}]
                    </span>
                  </div>
                  <div class="text-[10px] text-slate-400">
                    Тьер {{ (hoveredChar || selectedCharObj)?.tier }} • Черты: {{ (hoveredChar || selectedCharObj)?.strokeCount }}
                  </div>
                </div>
              </div>
              <p class="text-[11px] text-slate-400 leading-snug line-clamp-2">
                {{ (hoveredChar || selectedCharObj)?.etymology }}
              </p>
            </template>
            <template v-else>
              <p class="text-xs text-slate-400 leading-relaxed text-center py-1">
                Выберите иероглиф из таблицы выше и кликните по пустой ячейке на пергаменте, чтобы нанести его.
              </p>
            </template>
          </div>
        </div>

        <!-- TAB 2: SCROLLS SELECTION -->
        <div v-else-if="activeTab === 'scrolls'" class="flex-grow flex flex-col min-h-0">
          <p class="text-xs text-slate-400 mb-3">
            Выберите древний свиток для постижения тайных связей знаков.
          </p>

          <div class="flex-grow overflow-y-auto pr-1 space-y-3 custom-scrollbar">
            <div
              v-for="scroll in mysteryScrolls"
              :key="scroll.id"
              class="p-3.5 rounded-xl border transition-all relative overflow-hidden flex flex-col gap-2"
              :class="researchStore.activeScroll?.id === scroll.id
                ? 'bg-amber-950/30 border-amber-500/60 shadow-[0_0_20px_rgba(245,158,11,0.15)]'
                : 'bg-slate-900/50 border-slate-800 hover:border-amber-500/30 hover:bg-slate-900/80'"
            >
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-xl text-amber-400">
                    {{ scroll.char }}
                  </div>
                  <div>
                    <h3 class="text-sm font-medium text-amber-300 flex items-center gap-1.5">
                      {{ scroll.title }}
                      <span
                        v-if="researchStore.completedScrollIds.includes(scroll.id)"
                        class="text-emerald-400 text-xs"
                        title="Постигнуто"
                      >
                        ✓
                      </span>
                    </h3>
                    <div class="text-[11px] text-slate-400">
                      Цель: <span class="text-amber-200 font-medium">{{ scroll.translation }}</span> [{{ scroll.pinyin }}]
                    </div>
                  </div>
                </div>

                <span
                  class="px-2 py-0.5 rounded text-[10px] font-medium border"
                  :class="getDifficultyBadgeClass(scroll.difficulty)"
                >
                  {{ scroll.difficulty }}
                </span>
              </div>

              <p class="text-[11px] text-slate-400 italic bg-slate-950/40 p-2 rounded-lg border border-slate-800/60">
                "{{ scroll.hintText }}"
              </p>

              <div class="flex items-center justify-between pt-1">
                <div class="text-[10px] text-slate-400 flex items-center gap-1">
                  <span>Якори:</span>
                  <span
                    v-for="(anchor, idx) in scroll.anchors"
                    :key="idx"
                    class="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-medium border border-slate-700"
                  >
                    {{ anchor.char }}
                  </span>
                </div>

                <button
                  class="py-1 px-3 rounded-lg text-xs font-medium transition-all border active:scale-95 flex items-center gap-1"
                  :class="researchStore.activeScroll?.id === scroll.id
                    ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                    : 'bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 border-amber-500/40'"
                  @click="selectScroll(scroll)"
                >
                  <div class="i-mdi-play text-xs" />
                  {{ researchStore.activeScroll?.id === scroll.id ? 'Текущий' : 'Развернуть' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Panel Footer -->
        <div class="mt-auto pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <button
            v-if="researchStore.activeWord"
            class="w-full py-2 bg-red-950/30 hover:bg-red-900/50 text-red-300 border border-red-900/40 rounded-xl transition-all text-xs font-medium tracking-wide shadow-md active:scale-95 backdrop-blur-sm"
            @click="researchStore.clearGrid"
          >
            Свернуть свиток
          </button>
        </div>
      </div>
    </Transition>

    <!-- Attached Toggle Button (Smoothly slides alongside the panel) -->
    <button
      class="absolute top-6 z-30 flex items-center justify-center w-11 h-11 rounded-xl bg-slate-950/60 backdrop-blur-xl border border-amber-500/40 text-amber-400 hover:text-amber-200 hover:bg-slate-900/80 hover:border-amber-400 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[0_4px_20px_rgba(0,0,0,0.6)] group active:scale-95"
      :class="isOpen ? 'left-[26rem]' : 'left-6'"
      :title="isOpen ? 'Свернуть панель' : 'Открыть меню знаков и свитков'"
      @click="emit('update:isOpen', !isOpen)"
    >
      <div
        class="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        :class="isOpen ? 'i-mdi-close text-xl group-hover:rotate-90' : 'i-mdi-script-text-outline text-xl group-hover:scale-110'"
      />
      <div class="absolute inset-0 rounded-xl bg-amber-500/15 opacity-0 group-hover:opacity-100 blur-sm transition-opacity" />
    </button>
  </div>
</template>

<style scoped>
/* Sleek Liquid Ink Reveal Animation */
.ink-slide-enter-active {
  transition:
    clip-path 0.55s cubic-bezier(0.16, 1, 0.3, 1),
    transform 0.55s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.4s ease-out,
    filter 0.4s ease-out;
}

.ink-slide-leave-active {
  transition:
    clip-path 0.45s cubic-bezier(0.7, 0, 0.84, 0),
    transform 0.45s cubic-bezier(0.7, 0, 0.84, 0),
    opacity 0.35s ease-in,
    filter 0.35s ease-in;
}

.ink-slide-enter-from {
  opacity: 0.2;
  transform: translateX(-15px) scaleX(0.96);
  clip-path: polygon(0 0, 0 0, 0 100%, 0 100%);
  filter: blur(8px);
}

.ink-slide-enter-to {
  opacity: 1;
  transform: translateX(0) scaleX(1);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);
  filter: blur(0px);
}

.ink-slide-leave-from {
  opacity: 1;
  transform: translateX(0) scaleX(1);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);
  filter: blur(0px);
}

.ink-slide-leave-to {
  opacity: 0;
  transform: translateX(-20px) scaleX(0.95);
  clip-path: polygon(0 0, 0 0, 0 100%, 0 100%);
  filter: blur(6px);
}

/* Custom Scrollbar */
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: rgba(15, 23, 42, 0.4);
  border-radius: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(245, 158, 11, 0.3);
  border-radius: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(245, 158, 11, 0.5);
}

.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
