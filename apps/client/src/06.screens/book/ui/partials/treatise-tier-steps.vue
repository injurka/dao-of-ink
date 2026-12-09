<script setup lang="ts">
import type { TreatiseTierProgress } from '@dao-of-ink/domain'

interface Props {
  steps: readonly TreatiseTierProgress[]
}

defineProps<Props>()

function describeStep(step: TreatiseTierProgress): string {
  const due = step.dueCount > 0 ? `, ждут повторения ${step.dueCount}` : ''

  return `${step.step.hint}. Открыто ${step.unlockedCount} из ${step.totalCount}, освоено ${step.masteredCount}${due}.`
}
</script>

<template>
  <ol class="m-0 grid list-none grid-cols-2 gap-px overflow-hidden rounded-xl border border-amber-200/14 bg-amber-200/14 p-0 lg:grid-cols-4">
    <li
      v-for="item in steps"
      :key="item.step.tier"
      class="min-w-0 bg-[#1f1710]"
    >
      <article
        class="grid h-full grid-rows-[1fr_auto_auto_auto] gap-1.5 px-3 py-2.5 lg:px-4"
        :class="{ 'bg-amber-200/7': item.unlockedCount === item.totalCount }"
        :title="describeStep(item)"
      >
        <h4 class="m-0 text-xs font-semibold leading-tight text-stone-200">
          {{ item.step.name }}
        </h4>

        <span class="font-mono text-[11px] text-stone-400">
          <span class="text-amber-100/85">{{ item.unlockedCount }}</span>/{{ item.totalCount }}
        </span>

        <div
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

        <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px]">
          <span class="text-stone-400">
            Освоено
            <span
              class="font-mono"
              :class="item.masteredCount > 0 ? 'text-emerald-300' : 'text-stone-300'"
            >{{ item.masteredCount }}</span>
          </span>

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
