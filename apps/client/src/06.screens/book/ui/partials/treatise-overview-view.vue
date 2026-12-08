<script setup lang="ts">
import type { TreatiseOverview } from '@dao-of-ink/domain'
import type { TreatiseBranchPathItem } from '../../model'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { useUiStore } from '~/02.shared/stores/ui.store'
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
}>()

const uiStore = useUiStore()
const onboarding = useOnboardingStore()
const stepsTitleId = useId()

const restoredBranchCount = computed(() => props.overview.branches.filter(branch => branch.isRestored).length)
</script>

<template>
  <KitScrollbar
    variant="ink"
    class="min-h-0 flex-1"
  >
    <div class="flex flex-col gap-4 p-3.5 sm:gap-5 sm:p-5">
      <!-- Быстрые действия и общая сводка -->
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-if="onboarding.isMemoryWritingUnlocked && overview.dueCount > 0"
            type="button"
            class="inline-flex items-center gap-2 rounded-xl border border-amber-300/50 bg-gradient-to-b from-amber-400/22 to-amber-700/15 px-3 py-1.5 text-xs font-semibold text-amber-100 shadow-[0_0_18px_rgba(245,158,11,0.16)] transition-colors hover:border-amber-200/80 hover:from-amber-400/30"
            @click="emit('goToReview')"
          >
            <span
              class="i-mdi-brain text-sm text-amber-300"
              aria-hidden="true"
            />
            <span>К повторению</span>
            <span class="rounded-full bg-amber-300/25 px-1.5 py-0.25 font-mono text-[11px] font-bold text-amber-100">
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
            class="inline-flex items-center gap-1.5 rounded-xl border border-amber-200/18 bg-black/32 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:border-amber-300/45 hover:bg-amber-400/12"
            @click="emit('goToScrolls')"
          >
            <span
              class="i-mdi-script-text-outline text-sm text-amber-300"
              aria-hidden="true"
            />
            <span>Свитки</span>
            <span class="font-mono text-[11px] text-amber-300">
              {{ overview.completedScrollsCount }}/{{ overview.totalScrollsCount }}
            </span>
          </button>
        </div>

        <p class="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-400">
          <span>
            Освоено
            <span class="font-mono font-semibold text-emerald-300">{{ overview.masteredCount }}</span>
            из {{ overview.totalCharacters }}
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
        @select="emit('selectBranch', $event)"
      />

      <!-- Ступени постижения -->
      <section :aria-labelledby="stepsTitleId">
        <h3
          :id="stepsTitleId"
          class="m-0 mb-2.5 text-xs font-semibold uppercase tracking-wider text-amber-200/85"
        >
          Ступени постижения
        </h3>

        <TreatiseTierSteps :steps="overview.steps" />
      </section>
    </div>
  </KitScrollbar>
</template>
