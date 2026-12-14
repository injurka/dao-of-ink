<script setup lang="ts">
import type { TreatiseOverview } from '@dao-of-ink/domain'
import type { TreatiseBranchPathItem } from '../../model'
import { progressionPlan } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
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
const stepsTitleId = useId()

const campaignCharacterIds = new Set(progressionPlan.filter(step => !step.optional).flatMap(step => step.newCharacters))
const campaignTotal = campaignCharacterIds.size
const restoredBranchCount = computed(() => props.overview.branches.filter(branch => branch.isRestored).length)
const campaignUnlocked = computed(() => inventory.unlockedCharacters.filter(id => campaignCharacterIds.has(id)).length)
const archiveUnlocked = computed(() => inventory.isCampaignComplete)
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
            v-if="onboarding.isMemoryWritingUnlocked && overview.dueCount > 0"
            type="button"
            class="inline-flex items-center gap-2 rounded-lg border border-amber-200/30 bg-amber-200/10 px-2.5 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:border-amber-200/60 hover:bg-amber-200/16"
            @click="emit('goToReview')"
          >
            <span
              class="i-mdi-brain text-sm text-amber-200"
              aria-hidden="true"
            />
            <span>К повторению</span>
            <span class="rounded-full bg-amber-200/12 px-1.5 py-0.25 font-mono text-[11px] text-amber-100">
              {{ overview.dueCount }}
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
            Повторения сделаны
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
    </div>
  </KitScrollbar>
</template>
