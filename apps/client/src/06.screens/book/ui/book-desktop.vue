<script setup lang="ts">
import { progressionPlan } from '@dao-of-ink/data'
import { buildTreatiseOverview } from '@dao-of-ink/domain'
import KitSceneAir from '~/01.kit/kit-scene-background/ui/kit-scene-air.vue'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import PhraseBook from '~/05.widgets/phrase-library/ui/phrase-book.vue'
import PhraseJournal from '~/05.widgets/phrase-library/ui/phrase-journal.vue'
import bookBg from '../assets/book-bg.webp'
import { writableCharacterIds } from '../lib/writable-characters'
import BookChronicleTab from './book-chronicle-tab.vue'
import BookDictionaryTab from './book-dictionary-tab.vue'
import BookFormulasTab from './book-formulas-tab.vue'
import BookTreatiseTab from './book-treatise-tab.vue'

type BookTab = 'treatise' | 'dictionary' | 'formulas' | 'phrases' | 'chronicle'

const uiStore = useUiStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const writing = useWritingStore()
const shop = useShopStore()

const activeTab = ref<BookTab>('treatise')
const phraseTab = ref<'book' | 'journal'>('book')
const selectedCharacterId = ref<string | null>(null)
const campaignCharacterIds = new Set(progressionPlan.filter(step => !step.optional).flatMap(step => step.newCharacters))
const campaignTotal = campaignCharacterIds.size

const isBookGuide = computed(() => onboarding.chapterZeroStep === 'book')
const isWaterGuide = computed(() => isBookGuide.value && onboarding.hasSeenHint('ch0-book-water'))
const isNatureGuide = computed(() => isBookGuide.value && onboarding.hasSeenHint('ch0-book-nature'))
const overview = computed(() => buildTreatiseOverview({
  unlockedCharacters: inventory.unlockedCharacters,
  srsProgress: inventory.srsProgress,
  completedScrollIds: inventory.completedScrollIds,
  currentDay: inventory.day,
  nowMs: inventory.srsClockMs,
  writableCharacterIds,
}))
const overallPercent = computed(() => Math.round(overview.value.overallProgress * 100))
const campaignUnlocked = computed(() => inventory.unlockedCharacters.filter(id => campaignCharacterIds.has(id)).length)
const campaignPercent = computed(() => Math.round(campaignUnlocked.value / Math.max(1, campaignTotal) * 100))
const headerProgress = computed(() => inventory.isCampaignComplete
  ? { label: 'Трактат', current: overview.value.unlockedCount, total: overview.value.totalCharacters, percent: overallPercent.value }
  : { label: 'Кампания', current: campaignUnlocked.value, total: campaignTotal, percent: campaignPercent.value })
const hasChronicle = computed(() => shop.campaignChronicle.chapters.length > 0)

watch(isWaterGuide, (show) => {
  if (show) {
    selectedCharacterId.value = 'R-shui'
    activeTab.value = 'dictionary'
  }
}, { immediate: true })
watch(() => uiStore.currentScreen, (screen) => {
  if (screen === 'book')
    inventory.refreshSrsClock()

  if (screen === 'book' && isBookGuide.value)
    void onboarding.markHintSeen('ch0-book-entered')
}, { immediate: true })
watch(() => uiStore.dictionaryLookup, (lookup) => {
  if (lookup) {
    selectedCharacterId.value = lookup.characterId
    activeTab.value = 'dictionary'
  }
}, { immediate: true })
watch(() => onboarding.isAmuletUnlocked, (unlocked) => {
  if (!unlocked && (activeTab.value === 'formulas' || activeTab.value === 'phrases'))
    activeTab.value = 'treatise'
}, { immediate: true })
watch(hasChronicle, (visible) => {
  if (!visible && activeTab.value === 'chronicle')
    activeTab.value = 'treatise'
}, { immediate: true })

function setTab(tab: BookTab) {
  if (isBookGuide.value || activeTab.value === tab)
    return

  activeTab.value = tab
  playUiSound('page')
}
function handleInspectCharacter(characterId: string) {
  if (isBookGuide.value && characterId === 'R-shui')
    void onboarding.markHintSeen('ch0-book-water')

  selectedCharacterId.value = characterId
  activeTab.value = 'dictionary'
  playUiSound('select')
}
function handleSelectCharacter(characterId: string) {
  selectedCharacterId.value = characterId
}
function openArchive() {
  selectedCharacterId.value = null
  setTab('dictionary')
}
function goToScrolls(characterId?: string) {
  playUiSound('select')

  if (characterId)
    uiStore.openScroll(characterId)
  else
    uiStore.setScreen('scroll')
}
function goToShop() {
  playUiSound('select')
  uiStore.setScreen('shop')
}
function returnToActivity() {
  playUiSound('select')
  uiStore.returnFromDictionary()
}
</script>

<template>
  <div class="book-desktop relative flex h-full w-full flex-col overflow-hidden bg-[#120d09] text-stone-100">
    <!-- Atmospheric Background -->
    <div
      class="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <img
        :src="bookBg"
        alt=""
        class="h-full w-full object-cover object-center select-none"
      >
      <div
        class="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(180,115,45,0.16),transparent_60%),linear-gradient(180deg,rgba(14,10,7,0.58)_0%,rgba(14,10,7,0.34)_35%,rgba(12,8,5,0.68)_100%)]"
      />
      <KitSceneAir scene="book" />
    </div>

    <div class="book-shell relative z-10 mx-auto flex min-h-0 w-full max-w-[74rem] flex-1 flex-col gap-3">
      <div class="book-heading shrink-0">
        <KitSectionHeader
          seal="道"
          title="Книга Дао"
          subtitle="Небесный Трактат, словарь и библиотека формул"
          placement="flow"
        />
      </div>

      <!-- Main Book Folio Card -->
      <section
        aria-label="Книга Дао"
        class="book-folio relative game-panel-surface flex min-h-0 flex-1 flex-col bg-[#18130e]/84"
        :class="activeTab === 'treatise' && 'has-[.treatise-overview]:flex-[0_1_auto]'"
      >
        <!-- Book Top Bar: Tabs + Treatise Progress Meter -->
        <header data-coach="book-toolbar" class="book-toolbar game-panel-header flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:gap-2.5 sm:px-4 sm:py-2.5">
          <div class="flex w-full flex-wrap rounded-xl border border-amber-200/15 bg-black/35 p-1 lg:inline-flex lg:w-auto" role="tablist" aria-label="Разделы Книги Дао">
            <button
              type="button"
              role="tab"
              :disabled="isBookGuide"
              :aria-selected="activeTab === 'treatise'"
              :aria-label="onboarding.isMemoryWritingUnlocked && writing.dueCharacterIds.length > 0 ? `Небесный Трактат, знаков для письма по памяти · ${writing.dueCharacterIds.length}` : 'Небесный Трактат'"
              class="inline-flex flex-auto items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:px-3 lg:flex-initial"
              :class="activeTab === 'treatise'
                ? 'bg-amber-400/22 text-amber-100 shadow-sm'
                : 'text-stone-400 hover:text-stone-200'"
              @click="setTab('treatise')"
            >
              <span class="i-mdi-book-open-page-variant-outline shrink-0 text-sm" aria-hidden="true" />
              <span class="truncate"><span class="hidden sm:inline">Небесный </span>Трактат</span>
              <span
                v-if="onboarding.isMemoryWritingUnlocked && writing.dueCharacterIds.length > 0"
                class="shrink-0 rounded-full bg-amber-400/25 px-1.5 py-0.25 font-mono text-[10px] font-semibold text-amber-200"
                aria-hidden="true"
              >
                {{ writing.dueCharacterIds.length }}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              :disabled="isBookGuide"
              :aria-selected="activeTab === 'dictionary'"
              class="inline-flex flex-auto items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:px-3 lg:flex-initial"
              :class="activeTab === 'dictionary'
                ? 'bg-amber-400/22 text-amber-100 shadow-sm'
                : 'text-stone-400 hover:text-stone-200'"
              @click="setTab('dictionary')"
            >
              <span class="i-mdi-translate shrink-0 text-sm" aria-hidden="true" />
              <span class="truncate">Словарь</span>
              <span class="shrink-0 rounded-full bg-black/35 px-1.5 py-0.25 font-mono text-[10px] text-amber-200">
                {{ inventory.isCampaignComplete ? overview.totalCharacters : overview.unlockedCount }}
              </span>
            </button>

            <button
              v-if="onboarding.isAmuletUnlocked"
              type="button"
              role="tab"
              :disabled="isBookGuide"
              :aria-selected="activeTab === 'formulas'"
              class="inline-flex flex-auto items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:px-3 lg:flex-initial"
              :class="activeTab === 'formulas'
                ? 'bg-amber-400/22 text-amber-100 shadow-sm'
                : 'text-stone-400 hover:text-stone-200'"
              @click="setTab('formulas')"
            >
              <span class="i-mdi-auto-fix shrink-0 text-sm" aria-hidden="true" />
              <span class="truncate">Формулы</span>
            </button>

            <button
              v-if="onboarding.isAmuletUnlocked"
              type="button"
              role="tab"
              :disabled="isBookGuide"
              :aria-selected="activeTab === 'phrases'"
              class="inline-flex flex-auto items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:px-3 lg:flex-initial"
              :class="activeTab === 'phrases' ? 'bg-amber-400/22 text-amber-100 shadow-sm' : 'text-stone-400 hover:text-stone-200'"
              @click="setTab('phrases')"
            >
              <span class="i-mdi-message-text-outline shrink-0 text-sm" aria-hidden="true" />
              <span class="truncate">Фразы</span>
            </button>

            <button
              v-if="hasChronicle"
              type="button"
              role="tab"
              :disabled="isBookGuide"
              :aria-selected="activeTab === 'chronicle'"
              class="inline-flex flex-auto items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:px-3 lg:flex-initial"
              :class="activeTab === 'chronicle'
                ? 'bg-amber-400/22 text-amber-100 shadow-sm'
                : 'text-stone-400 hover:text-stone-200'"
              @click="setTab('chronicle')"
            >
              <span class="i-mdi-compass-outline shrink-0 text-sm" aria-hidden="true" />
              <span class="truncate">Летопись</span>
              <span
                v-if="shop.campaignChronicle.hasActiveVisitor"
                class="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300"
                aria-hidden="true"
              />
              <span
                v-else-if="shop.campaignChronicle.completedCount > 0"
                class="shrink-0 rounded-full bg-black/35 px-1.5 py-0.25 font-mono text-[10px] text-amber-200"
              >
                {{ shop.campaignChronicle.completedCount }}
              </span>
            </button>
          </div>

          <!-- Global Treatise Completion Indicator -->
          <button
            v-if="uiStore.dictionaryLookup"
            type="button"
            class="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-amber-300/35 px-2.5 py-1 text-xs text-amber-100 hover:bg-amber-200/12 lg:ml-0"
            @click="returnToActivity"
          >
            <span class="i-mdi-arrow-left text-sm" aria-hidden="true" />
            К занятию
          </button>
          <div v-else class="flex w-full items-center justify-between gap-3 text-xs lg:w-auto lg:justify-end">
            <div class="hidden items-center gap-1.5 text-stone-300 md:flex">
              <span class="i-mdi-yin-yang text-sm text-sky-300" aria-hidden="true" />
              <span>{{ shop.rank.title }}</span>
            </div>
            <div class="flex flex-1 items-center gap-2 rounded-xl border border-amber-200/15 bg-black/30 px-3 py-1 md:flex-initial">
              <span class="text-[11px] text-stone-400">{{ headerProgress.label }}:</span>
              <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10 md:w-20 md:flex-initial">
                <div
                  class="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-300"
                  :style="{ width: `${headerProgress.percent}%` }"
                />
              </div>
              <span class="shrink-0 font-mono text-[11px] font-semibold text-amber-200">
                {{ headerProgress.current }}/{{ headerProgress.total }} ({{ headerProgress.percent }}%)
              </span>
            </div>
          </div>
        </header>

        <!-- Active Tab Content -->
        <BookTreatiseTab
          v-show="activeTab === 'treatise'"
          :guide-nature="isNatureGuide"
          :active="activeTab === 'treatise' && uiStore.currentScreen === 'book'"
          :overview="overview"
          @open-nature="isBookGuide && onboarding.markHintSeen('ch0-book-nature')"
          @inspect-character="handleInspectCharacter"
          @open-archive="openArchive"
          @go-to-scrolls="goToScrolls"
        />

        <BookDictionaryTab
          v-if="activeTab === 'dictionary'"
          :selected-character-id="selectedCharacterId"
          @select-character="handleSelectCharacter"
        />

        <BookFormulasTab v-else-if="activeTab === 'formulas'" />

        <div v-else-if="activeTab === 'phrases'" class="flex min-h-0 flex-1 flex-col">
          <div class="flex shrink-0 gap-2 border-b border-amber-200/12 px-3 py-2" role="group" aria-label="Разделы фраз">
            <button
              type="button"
              class="rounded-lg px-2.5 py-1 text-xs text-stone-200 aria-pressed:bg-amber-200/15 aria-pressed:text-amber-100"
              :aria-pressed="phraseTab === 'book'"
              @click="phraseTab = 'book'"
            >
              Книга фраз
            </button>
            <button
              type="button"
              class="rounded-lg px-2.5 py-1 text-xs text-stone-200 aria-pressed:bg-amber-200/15 aria-pressed:text-amber-100"
              :aria-pressed="phraseTab === 'journal'"
              @click="phraseTab = 'journal'"
            >
              Журнал фраз
            </button>
          </div>
          <PhraseBook v-if="phraseTab === 'book'" />
          <PhraseJournal v-else />
        </div>

        <BookChronicleTab
          v-else-if="activeTab === 'chronicle'"
          :chronicle="shop.campaignChronicle"
          @inspect-character="handleInspectCharacter"
          @go-to-shop="goToShop"
        />
      </section>
    </div>
  </div>
</template>

<style scoped>
.book-folio {
  isolation: isolate;
  background-image: linear-gradient(115deg, #d98c2e0e, transparent 16%, transparent 84%, #cc88220d);
}
.book-folio [role='tab'][aria-selected='true'] {
  box-shadow:
    inset 0 -2px #e6b454,
    inset 0 0 10px #dda33024;
}

.book-shell {
  --book-edge-x: 0.75rem;
  padding-left: max(var(--book-edge-x), calc(env(safe-area-inset-left, 0px) + 0.5rem));
  padding-right: max(var(--book-edge-x), calc(env(safe-area-inset-right, 0px) + 0.5rem));
  padding-bottom: calc(var(--nav-safe-bottom, 4.75rem) + 0.5rem);
}

@media (min-width: 640px) {
  .book-shell {
    --book-edge-x: 1.25rem;
  }
}

.book-heading {
  padding-top: env(safe-area-inset-top, 0px);
}

@media (max-width: 640px) and (min-height: 541px), (max-width: 559px) {
  .book-heading {
    padding-top: 0;
  }
}

@media (min-width: 560px) and (max-height: 540px) {
  .book-heading {
    display: grid;
    align-items: center;
    min-height: var(--hud-safe-top);
  }
}

@media (max-height: 540px) {
  .book-shell {
    --book-safe-x: max(env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px));
    --book-edge-x: max(clamp(2.25rem, 5.5vw, 4rem), calc(var(--book-safe-x) + 0.5rem));
    gap: 0.35rem;
    padding-left: var(--book-edge-x);
    padding-right: var(--book-edge-x);
  }

  .book-toolbar {
    padding: 0.4rem 0.75rem;
  }
}
</style>
