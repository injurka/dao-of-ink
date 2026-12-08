<script setup lang="ts">
import type { SynthesisPlan } from '@dao-of-ink/domain'
import { countCharacters } from '@dao-of-ink/domain'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { alchemyGlyph } from '../lib/alchemy-formula'
import AlchemySynthesisSteps from './alchemy-synthesis-steps.vue'

interface Props {
  plan: SynthesisPlan | null
  isOnTable: boolean
  disabled: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ fill: [] }>()

const ingredients = computed(() => formatQuantities(countCharacters(props.plan?.ingredients ?? [])))
const missing = computed(() => formatQuantities(props.plan?.missing ?? {}))

function formatQuantities(quantities: Record<string, number>): string {
  return Object.entries(quantities)
    .map(([id, count]) => `${alchemyGlyph(id)}${count > 1 ? ` × ${count}` : ''}`)
    .join(' · ')
}
</script>

<template>
  <div class="flex min-h-full items-start justify-between gap-2.5 rounded-xl border border-amber-300/20 bg-[#18130e]/90 px-3 py-2 text-xs leading-snug text-stone-300">
    <p v-if="!plan" class="m-0 self-center">
      Выберите открытый знак в книге рецептов.
    </p>
    <div v-else class="min-w-0">
      <p class="m-0 font-semibold text-amber-100">
        {{ plan.target.char }} · {{ formatPinyin(plan.target.pinyin) }}
      </p>
      <template v-if="plan.feasible">
        <p class="m-0 mt-0.5 text-[11px]">
          {{ isOnTable ? 'На столе' : 'На стол' }} · {{ ingredients }}
        </p>
        <AlchemySynthesisSteps class="mt-0.5" :steps="plan.steps" />
      </template>
      <p v-else class="m-0 mt-0.5 text-[11px]">
        {{ missing ? `Не хватает табличек · ${missing}` : 'Для одного ритуала нужно слишком много табличек.' }}
      </p>
    </div>
    <button
      v-if="plan?.feasible && !isOnTable"
      type="button"
      class="max-w-25 shrink-0 self-center rounded-lg border border-amber-300/40 bg-amber-300/12 px-2 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-300/22 disabled:opacity-40"
      :disabled="disabled"
      @click="emit('fill')"
    >
      {{ plan.isComposite ? 'Собрать цепочкой' : 'На стол' }}
    </button>
  </div>
</template>
