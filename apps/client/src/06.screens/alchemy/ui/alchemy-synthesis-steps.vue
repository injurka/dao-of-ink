<script setup lang="ts">
import type { SynthesisStep } from '@dao-of-ink/domain'
import { formatAlchemyFormula } from '../lib/alchemy-formula'

interface Props {
  steps: SynthesisStep[]
}

defineProps<Props>()
</script>

<template>
  <ol aria-label="Шаги слияния" class="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-0.5 p-0 text-[11px] leading-snug text-stone-200">
    <li v-for="(step, index) in steps" :key="index" class="flex items-center gap-1">
      <span v-if="index > 0" class="text-amber-400/65" aria-hidden="true">›</span>
      <span>{{ formatAlchemyFormula(step.inputs) }} → <strong class="text-amber-200">{{ step.output.char }}</strong></span>
    </li>
  </ol>
</template>
