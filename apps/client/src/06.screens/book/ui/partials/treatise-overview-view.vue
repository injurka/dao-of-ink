<script setup lang="ts">
import type { TreatiseOverview } from '@dao-of-ink/domain'
import type { TreatiseBranchPathItem } from '../../model'
import { allCharacters, lexicon, progressionPlan } from '@dao-of-ink/data'
import { buildHskCurriculum } from '@dao-of-ink/domain'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import { writableCharacterIds } from '../../lib/writable-characters'
import TreatiseBranchPath from './treatise-branch-path.vue'
import TreatiseTierSteps from './treatise-tier-steps.vue'

interface Props {
  overview: TreatiseOverview
  pathItems: readonly TreatiseBranchPathItem[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (event: 'selectBranch', groupId: string): void
  (event: 'goToReview'): void
  (event: 'goToScrolls'): void
  (event: 'openArchive'): void
}>()

const uiStore = useUiStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const writing = useWritingStore()
const stepsTitleId = useId()
const roadmapTitleId = useId()
const enrolling = ref(false)
const expandedVolume = ref<number | null>(null)
const showArchiveLevels = ref(false)

const campaignCharacterIds = new Set(progressionPlan.filter(step => !step.optional).flatMap(step => step.newCharacters))
const campaignTotal = campaignCharacterIds.size
const restoredBranchCount = computed(() => props.overview.branches.filter(branch => branch.isRestored).length)
const campaignUnlocked = computed(() => inventory.unlockedCharacters.filter(id => campaignCharacterIds.has(id)).length)
const archiveUnlocked = computed(() => inventory.isCampaignComplete)
const currentChapter = computed(() => inventory.progressionStep?.chapter ?? null)
const curriculum = computed(() => buildHskCurriculum({
  catalog: allCharacters,
  lexiconEntries: lexicon,
  unlockedIds: inventory.unlockedCharacters,
  srsProgress: inventory.srsProgress,
  currentDay: inventory.day,
  nowMs: inventory.srsClockMs,
  writableIds: writableCharacterIds,
  currentChapter: currentChapter.value,
  batchSize: 5,
}))
const activeVolume = computed(() => curriculum.value.activeVolumeLevel
  ? curriculum.value.volumes.find(v => v.level === curriculum.value.activeVolumeLevel) ?? null
  : null)
const batchUnlockedWords = computed(() => {
  const batch = activeVolume.value?.nextBatch ?? []

  if (batch.length === 0)
    return []

  const afterSet = new Set([...inventory.unlockedCharacters, ...batch.map(item => item.id)])
  const beforeSet = new Set(inventory.unlockedCharacters)

  return lexicon.filter((word) => {
    if (!word.characters || word.characters.length < 2)
      return false

    const availableAfter = word.characters.every(id => afterSet.has(id))
    const availableBefore = word.characters.every(id => beforeSet.has(id))

    return availableAfter && !availableBefore
  }).slice(0, 4)
})

async function enrollCharacterIds(ids: readonly string[]) {
  if (enrolling.value || ids.length === 0)
    return

  enrolling.value = true

  try {
    await inventory.enrollHskStudyBatch(ids)
  }
  finally {
    enrolling.value = false
  }
}

async function enrollNextHskBatch() {
  const batch = activeVolume.value?.nextBatch ?? []
  await enrollCharacterIds(batch.map(character => character.id))
}
</script>

<template>
  <KitScrollbar
    variant="ink"
    class="treatise-overview min-h-0 flex-auto"
  >
    <div class="flex flex-col gap-4 px-3 py-4 sm:gap-5 sm:p-5 lg:px-7 lg:pb-7">
      <!-- Быстрые действия и общая сводка -->
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-if="archiveUnlocked"
            type="button"
            class="rounded-lg border border-amber-300/30 bg-amber-300/10 px-2.5 py-1.5 text-xs text-amber-100 hover:bg-amber-300/20"
            @click="emit('openArchive')"
          >
            Все знаки Трактата ({{ overview.totalCharacters }})
          </button>

          <button
            v-if="onboarding.isMemoryWritingUnlocked && writing.dueCharacterIds.length > 0"
            type="button"
            class="inline-flex items-center gap-2 rounded-lg border border-amber-200/30 bg-amber-200/10 px-2.5 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:border-amber-200/60 hover:bg-amber-200/16"
            @click="emit('goToReview')"
          >
            <span
              class="i-mdi-brain text-sm text-amber-200"
              aria-hidden="true"
            />
            <span>Письмо по памяти</span>
            <span class="rounded-full bg-amber-200/12 px-1.5 py-0.25 font-mono text-[11px] text-amber-100">
              {{ writing.dueCharacterIds.length }}
            </span>
          </button>
          <span
            v-else-if="onboarding.isMemoryWritingUnlocked"
            class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200"
          >
            <span
              class="i-mdi-check-decagram-outline text-sm"
              aria-hidden="true"
            />
            {{ writing.isSrsExhausted ? 'Сердца восстановятся на рассвете' : 'Письмо по памяти выполнено' }}
          </span>

          <button
            v-if="uiStore.isScreenAvailable('scroll')"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium text-stone-300 hover:bg-amber-200/10 hover:text-amber-100"
            @click="emit('goToScrolls')"
          >
            <span
              class="i-mdi-script-text-outline text-sm text-amber-200/80"
              aria-hidden="true"
            />
            <span>Свитки</span>
            <span class="font-mono text-[11px] text-stone-400">
              {{ overview.completedScrollsCount }}/{{ overview.totalScrollsCount }}
            </span>
          </button>
        </div>

        <p class="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-400">
          <span v-if="archiveUnlocked">
            Освоено
            <span class="font-mono font-semibold text-emerald-300">{{ overview.masteredCount }}</span>
            из {{ overview.totalCharacters }} знаков
          </span>
          <span v-else>
            Кампания: открыто
            <span class="font-mono font-semibold text-amber-200">{{ campaignUnlocked }}</span>
            из {{ campaignTotal }} знаков
          </span>
          <span
            class="text-stone-600"
            aria-hidden="true"
          >·</span>
          <span>
            Ветвей восстановлено
            <span class="font-mono font-semibold text-amber-200">{{ restoredBranchCount }}</span>
            из {{ overview.branches.length }}
          </span>
        </p>
      </div>

      <!-- Главная карта ветвей Трактата -->
      <TreatiseBranchPath
        :items="pathItems"
        :show-totals="archiveUnlocked"
        @select="emit('selectBranch', $event)"
      />

      <!-- Ступени постижения -->
      <section v-if="archiveUnlocked || overview.unlockedCount > 0" :aria-labelledby="stepsTitleId">
        <h3
          :id="stepsTitleId"
          class="m-0 mb-2.5 text-sm font-semibold tracking-wide text-amber-100/90"
        >
          Ступени постижения
        </h3>

        <TreatiseTierSteps :steps="overview.steps" :show-totals="archiveUnlocked" />
      </section>

      <!-- Основной курс: HSK 1–3 по темам -->
      <section v-if="archiveUnlocked || overview.unlockedCount > 0" :aria-labelledby="roadmapTitleId">
        <div class="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <h3
            :id="roadmapTitleId"
            class="m-0 text-sm font-semibold tracking-wide text-amber-100/90"
          >
            Основной курс · HSK 1–3
          </h3>
          <span class="text-xs text-stone-400">
            Открыто <span class="font-mono text-amber-200">{{ curriculum.courseUnlocked }}</span> / {{ curriculum.courseTotal }} ·
            Освоено <span class="font-mono text-emerald-300">{{ curriculum.courseMastered }}</span>
          </span>
        </div>

        <div
          v-if="activeVolume && activeVolume.isUnlocked && activeVolume.nextBatch.length > 0"
          class="mb-3 rounded-xl border border-amber-300/35 bg-amber-400/10 p-3.5"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs font-semibold uppercase tracking-wider text-amber-200">
                Следующий учебный набор · {{ activeVolume.title }}
              </div>
              <p class="m-0 mt-0.5 text-xs text-stone-300">
                Возьмите ещё {{ activeVolume.nextBatch.length }} знаков в ежедневное письмо, лавку и повторение.
              </p>
            </div>
            <button
              type="button"
              :disabled="enrolling"
              class="rounded-lg border border-amber-300/55 bg-amber-400/22 px-3 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-400/32 disabled:opacity-50"
              @click="enrollNextHskBatch"
            >
              {{ enrolling ? 'Добавляем…' : `Взять 5 знаков` }}
            </button>
          </div>

          <div class="mt-2.5 flex flex-wrap gap-1.5">
            <div
              v-for="item in activeVolume.nextBatch"
              :key="item.id"
              class="flex items-center gap-2 rounded-lg border border-amber-200/20 bg-black/30 px-2.5 py-1.5"
            >
              <span lang="zh-Hans" class="text-lg font-semibold leading-none text-amber-100">{{ item.char }}</span>
              <div class="text-[11px] leading-tight">
                <div class="font-mono text-amber-300/90" lang="zh-Latn-pinyin">
                  {{ formatPinyin(item.pinyin) }}
                </div>
                <div class="text-stone-300">
                  {{ item.translation }}
                </div>
              </div>
            </div>
          </div>

          <div v-if="batchUnlockedWords.length > 0" class="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-200">
            <span class="text-stone-400">Откроются слова:</span>
            <span
              v-for="word in batchUnlockedWords"
              :key="word.id"
              class="rounded border border-emerald-300/25 bg-emerald-500/10 px-1.5 py-0.5"
            >
              <span lang="zh-Hans">{{ word.form }}</span> · {{ word.gloss.lemma }}
            </span>
          </div>
        </div>

        <div class="flex flex-col gap-2.5">
          <div
            v-for="volume in curriculum.volumes"
            :key="volume.level"
            class="rounded-xl border px-3.5 py-3"
            :class="volume.level === curriculum.activeVolumeLevel
              ? 'border-amber-300/40 bg-amber-400/8'
              : 'border-white/10 bg-black/25'"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs">
                  <strong class="text-amber-100">{{ volume.title }}</strong>
                </div>
                <p class="m-0 mt-0.5 text-[11px] text-stone-400">
                  {{ volume.subtitle }}
                </p>
              </div>
              <div class="ml-auto flex items-center gap-2 text-xs">
                <span
                  v-if="!volume.isUnlocked"
                  class="rounded border border-white/12 bg-black/35 px-1.5 py-0.5 text-[10px] text-stone-400"
                >
                  Откроется в главе {{ volume.unlockChapter }}
                </span>
                <span class="font-mono text-[11px] text-stone-300">{{ volume.unlocked }}/{{ volume.total }}</span>
                <button
                  v-if="volume.isUnlocked"
                  type="button"
                  class="rounded-lg border border-white/15 bg-black/30 px-2 py-1 text-[11px] text-amber-100 hover:border-amber-300/45"
                  @click="expandedVolume = expandedVolume === volume.level ? null : volume.level"
                >
                  {{ expandedVolume === volume.level ? 'Скрыть темы' : `Темы (${volume.modules.length})` }}
                </button>
              </div>
            </div>

            <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                class="h-full rounded-full bg-amber-400/75 transition-[width]"
                :style="{ width: `${volume.progress}%` }"
              />
            </div>

            <div class="mt-1.5 flex items-center justify-between text-[10px] text-stone-400">
              <span>Освоено: {{ volume.mastered }} · Слов по томам: {{ volume.relatedWords.length }}</span>
              <span v-if="volume.due > 0" class="text-amber-200">Повтор: {{ volume.due }}</span>
            </div>

            <div v-if="expandedVolume === volume.level && volume.isUnlocked" class="mt-3 grid grid-cols-1 gap-2 border-t border-white/10 pt-3 sm:grid-cols-2">
              <div
                v-for="mod in volume.modules"
                :key="mod.id"
                class="rounded-lg border border-white/10 bg-black/30 p-2.5"
              >
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="inline-flex items-center gap-1.5 font-medium text-amber-100">
                    <span :class="mod.icon" class="text-sm text-amber-300" aria-hidden="true" />
                    {{ mod.title }}
                  </span>
                  <span class="font-mono text-[10px] text-stone-400">{{ mod.unlocked }}/{{ mod.total }}</span>
                </div>
                <div class="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-stone-400">
                  <span>Освоено: {{ mod.mastered }}</span>
                  <button
                    v-if="mod.nextBatch.length > 0"
                    type="button"
                    :disabled="enrolling"
                    class="rounded border border-amber-300/40 bg-amber-400/14 px-2 py-0.5 text-[10px] font-semibold text-amber-100 hover:bg-amber-400/24 disabled:opacity-50"
                    @click="enrollCharacterIds(mod.nextBatch.map(c => c.id))"
                  >
                    Взять {{ mod.nextBatch.length }}
                  </button>
                </div>
                <div v-if="mod.relatedWords.length > 0" class="mt-1.5 flex flex-wrap gap-1 text-[10px] text-emerald-200/90">
                  <span
                    v-for="word in mod.relatedWords.slice(0, 3)"
                    :key="word.id"
                    class="rounded border border-emerald-400/20 bg-emerald-500/8 px-1.5 py-0.5"
                  >
                    <span lang="zh-Hans">{{ word.form }}</span> · {{ word.gloss.lemma }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Второстепенный пост-кампанийный архив HSK 4–9 -->
        <div v-if="archiveUnlocked" class="mt-4 rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5">
          <button
            type="button"
            class="flex w-full items-center justify-between text-left text-xs text-stone-300 hover:text-amber-100"
            @click="showArchiveLevels = !showArchiveLevels"
          >
            <span class="font-semibold">
              Великий Архив · HSK 4–9 ({{ curriculum.archiveUnlocked }} / {{ curriculum.archiveTotal }})
            </span>
            <span class="text-[11px] text-stone-400">
              {{ showArchiveLevels ? 'Свернуть ↑' : 'Дополнительно ↓' }}
            </span>
          </button>

          <div v-if="showArchiveLevels" class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div
              v-for="item in curriculum.archiveLevels"
              :key="item.level"
              class="rounded-xl border border-white/10 bg-black/30 px-3 py-2"
            >
              <div class="flex items-center justify-between text-xs">
                <strong class="text-amber-100">{{ item.title }}</strong>
                <span class="font-mono text-[11px] text-stone-300">{{ item.unlocked }}/{{ item.total }}</span>
              </div>
              <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  class="h-full rounded-full bg-amber-400/65 transition-[width]"
                  :style="{ width: `${item.progress}%` }"
                />
              </div>
              <div class="mt-1.5 flex items-center justify-between text-[10px] text-stone-400">
                <span>Освоено: {{ item.mastered }}</span>
                <button
                  v-if="archiveUnlocked && item.nextBatch.length > 0"
                  type="button"
                  :disabled="enrolling"
                  class="rounded border border-amber-300/35 bg-amber-400/12 px-1.5 py-0.5 text-[10px] text-amber-100 hover:bg-amber-400/24 disabled:opacity-50"
                  @click="enrollCharacterIds(item.nextBatch.map(c => c.id))"
                >
                  +{{ item.nextBatch.length }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </KitScrollbar>
</template>
