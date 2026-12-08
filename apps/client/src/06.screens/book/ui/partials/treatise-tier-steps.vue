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
  <ol class="m-0 grid list-none grid-cols-2 gap-2 p-0 lg:grid-cols-4 lg:gap-3">
    <li
      v-for="(item, index) in steps"
      :key="item.step.tier"
      class="relative min-w-0"
    >
      <article
        class="flex h-full flex-col justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors"
        :class="item.unlockedCount === item.totalCount
          ? 'border-amber-300/45 bg-amber-500/[0.08]'
          : 'border-amber-200/15 bg-black/28'"
        :title="describeStep(item)"
      >
        <div class="flex items-center gap-2">
          <span
            class="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-amber-300/30 bg-[#251b12] font-mono text-[11px] font-semibold text-amber-300"
            aria-hidden="true"
          >
            {{ item.step.tier }}
          </span>
          <span class="min-w-0 flex-1 text-xs font-semibold leading-tight text-amber-100">
            {{ item.step.name }}
          </span>
          <span class="shrink-0 font-mono text-[11px] font-semibold text-amber-300">
            {{ item.unlockedCount }}/{{ item.totalCount }}
          </span>
        </div>

        <div
          class="h-1.5 overflow-hidden rounded-full bg-white/8"
          role="progressbar"
          :aria-label="`Открыто знаков ступени ${item.step.tier}`"
          :aria-valuenow="item.unlockedCount"
          :aria-valuemin="0"
          :aria-valuemax="item.totalCount"
        >
          <div
            class="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-300"
            :style="{ width: `${Math.round(item.progress * 100)}%` }"
          />
        </div>

        <div class="flex items-center justify-between gap-2 text-[11px]">
          <span class="text-stone-400">
            Освоено
            <span
              class="font-mono"
              :class="item.masteredCount > 0 ? 'text-emerald-300' : 'text-stone-300'"
            >{{ item.masteredCount }}</span>
          </span>

          <span
            v-if="item.dueCount > 0"
            class="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-1.5 py-0.25 font-mono text-[10px] font-semibold text-amber-200"
            :aria-label="`Ждут повторения: ${item.dueCount}`"
          >
            <span
              class="i-mdi-brain text-[11px] text-amber-300"
              aria-hidden="true"
            />
            {{ item.dueCount }}
          </span>
        </div>
      </article>

      <span
        v-if="index < steps.length - 1"
        class="i-mdi-chevron-right absolute -right-2.5 top-1/2 hidden -translate-y-1/2 text-base text-amber-300/55 lg:block"
        aria-hidden="true"
      />
    </li>
  </ol>
</template>
