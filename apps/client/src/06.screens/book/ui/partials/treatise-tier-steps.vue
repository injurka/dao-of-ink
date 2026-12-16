<script setup lang="ts">
import type { TreatiseTierProgress } from '@dao-of-ink/domain'
import { computed } from 'vue'
import { signsLabel } from '~/02.shared/lib/signs-label'

interface Props {
  steps: readonly TreatiseTierProgress[]
  /** Показывать полный размер ступени; до архива — только открытые знаки. */
  showTotals?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showTotals: true,
})

const visibleSteps = computed(() => {
  if (props.showTotals)
    return props.steps

  return props.steps.filter(step => step.unlockedCount > 0)
})

/** Не оставляем пустые колонки, когда до архива показаны не все ступени. */
const gridClass = computed(() => {
  switch (visibleSteps.value.length) {
    case 1:
      return 'grid-cols-1'
    case 2:
      return 'grid-cols-1 sm:grid-cols-2'
    case 3:
      return 'grid-cols-1 sm:grid-cols-3'
    default:
      return 'grid-cols-2 lg:grid-cols-4'
  }
})

function describeStep(step: TreatiseTierProgress): string {
  const due = step.dueCount > 0 ? `, ждут повторения ${step.dueCount}` : ''

  const opened = props.showTotals ? `${step.unlockedCount} из ${step.totalCount}` : signsLabel(step.unlockedCount)

  return `${step.step.hint}. Открыто ${opened}, освоено ${step.masteredCount}${due}.`
}
</script>

<template>
  <ol class="m-0 grid list-none gap-px overflow-hidden rounded-xl border border-amber-200/14 bg-amber-200/14 p-0" :class="gridClass">
    <li
      v-for="item in visibleSteps"
      :key="item.step.tier"
      class="min-w-0 bg-[#1f1710]"
    >
      <article
        class="grid h-full grid-rows-[1fr_auto_auto_auto] gap-1.5 px-3 py-2.5 lg:px-4"
        :class="{ 'bg-amber-200/7': item.unlockedCount === item.totalCount }"
        :aria-description="describeStep(item)"
      >
        <h4 class="m-0 text-xs font-semibold leading-tight text-stone-200">
          {{ item.step.name }}
        </h4>

        <span class="font-mono text-[11px] text-stone-400">
          <span class="mr-1 text-stone-500">Открыто</span>
          <span v-if="showTotals"><span class="text-amber-100/85">{{ item.unlockedCount }}</span>/{{ item.totalCount }}</span>
          <span v-else>{{ signsLabel(item.unlockedCount) }}</span>
        </span>

        <div
          v-if="showTotals"
          class="h-1 overflow-hidden rounded-full bg-amber-100/10"
          role="progressbar"
          :aria-label="`Открыто знаков: ${item.step.name}`"
          :aria-valuenow="item.unlockedCount"
          :aria-valuemin="0"
          :aria-valuemax="item.totalCount"
        >
          <div
            class="h-full rounded-full bg-amber-200/70"
            :style="{ width: `${Math.round(item.progress * 100)}%` }"
          />
        </div>

        <div v-if="item.masteredCount > 0 || item.dueCount > 0" class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px]">
          <span v-if="item.masteredCount > 0" class="text-stone-400">
            Освоено
            <span
              class="font-mono"
              :class="item.masteredCount > 0 ? 'text-emerald-300' : 'text-stone-300'"
            >{{ item.masteredCount }}</span>
          </span>
          <span v-else />

          <span
            v-if="item.dueCount > 0"
            class="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-amber-200/85"
            :aria-label="`Ждут повторения: ${item.dueCount}`"
          >
            <span
              class="i-mdi-brain text-[11px]"
              aria-hidden="true"
            />
            {{ item.dueCount }}
          </span>
        </div>
      </article>
    </li>
  </ol>
</template>
