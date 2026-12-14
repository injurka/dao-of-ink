<script setup lang="ts">
import type { CalligraphyExamVisitor, UrgentCourierOrder } from '@dao-of-ink/domain'
import { mysteryScrolls } from '@dao-of-ink/data'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'

interface Props {
  urgentOrder?: UrgentCourierOrder | null
  exam?: CalligraphyExamVisitor | null
  disabled?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  accept: []
  dismiss: []
}>()

const bonusScrollTitle = computed(() => {
  const id = props.exam?.bonusScrollId

  return id ? mysteryScrolls.find(s => s.id === id)?.title ?? null : null
})

function handleAccept() {
  playUiSound('place')
  emit('accept')
}

function handleDismiss() {
  playUiSound('remove')
  emit('dismiss')
}
</script>

<template>
  <article
    v-if="urgentOrder"
    class="parchment-scroll relative flex flex-col rounded-2xl border-[4px] border-[#304c63] bg-gradient-to-b from-[#f5ead4] via-[#ebdcb8] to-[#dec796] p-4 text-[#2e1e0f] shadow-[0_20px_48px_rgba(12,18,28,0.68),inset_0_2px_0_rgba(255,252,240,0.85)]"
  >
    <span
      aria-hidden="true"
      class="pointer-events-none absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded border-2 border-[#2a3f52] bg-[#365a77] text-xs font-bold text-[#f2f7ff] shadow-md"
    >
      急
    </span>

    <header class="relative z-10 flex items-start justify-between gap-2 border-b border-[#8fa2b0]/55 pb-2">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1.5">
          <h3 class="m-0 text-sm font-bold text-[#1e2d3b] sm:text-base">
            {{ urgentOrder.courierName }}
          </h3>
          <span class="rounded border border-[#365a77]/60 bg-[#365a77] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#eef6ff]">
            Спешка vs. Качество
          </span>
        </div>
        <p class="m-0 text-[11px] font-medium text-[#526575]">
          {{ urgentOrder.courierRole }}
        </p>
      </div>
      <div class="flex shrink-0 flex-col items-end gap-1">
        <span class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2 py-0.5 font-mono text-xs font-bold text-[#5a310e]">
          <span class="i-mdi-circle-multiple text-sm text-[#c27b19]" aria-hidden="true" />
          {{ urgentOrder.copperReward }} (×2)
        </span>
        <span class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2 py-0.5 font-mono text-[11px] font-bold text-[#35536b]">
          +{{ urgentOrder.reputationReward }} Дао
        </span>
      </div>
    </header>

    <p class="relative z-10 m-0 mt-2.5 text-xs font-medium leading-relaxed text-[#2e1e0f] sm:text-[13px]">
      «{{ urgentOrder.dialogue }}»
    </p>

    <div class="relative z-10 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#8c7146]/65 bg-[#e9d7b0]/75 p-2.5 text-xs font-semibold">
      <span class="inline-flex items-center gap-1 rounded bg-[#365a77]/15 px-2 py-1 text-[#213d54]">
        <span class="i-mdi-timer-sand text-sm" aria-hidden="true" />
        {{ urgentOrder.timeLimitSeconds }} сек.
      </span>
      <span class="inline-flex items-center gap-1 rounded bg-[#9c341d]/12 px-2 py-1 text-[#7d2412]">
        <span class="i-mdi-water-alert-outline text-sm" aria-hidden="true" />
        Без права на ошибку
      </span>
      <span class="text-[#5b3510]">
        Знак по памяти: «{{ urgentOrder.targetTranslation }}» ({{ formatPinyin(urgentOrder.targetPinyin) }})
      </span>
    </div>

    <div class="relative z-10 mt-3 grid grid-cols-2 gap-2.5">
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#391c0a] bg-gradient-to-b from-[#6a3c1f] to-[#4a2611] px-3 py-2 text-xs font-bold text-[#f7e6c4] shadow-sm transition hover:brightness-110 active:scale-95 disabled:opacity-50"
        :disabled="disabled"
        @click="handleDismiss"
      >
        <span class="i-mdi-close text-sm" aria-hidden="true" />
        <span>Отпустить гонца</span>
      </button>
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#8c5418] bg-gradient-to-b from-[#fae29c] via-[#f1c866] to-[#d99d36] px-3 py-2 text-xs font-extrabold text-[#361b07] shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-50"
        :disabled="disabled"
        @click="handleAccept"
      >
        <span class="i-mdi-brush text-sm" aria-hidden="true" />
        <span>Взять срочный заказ</span>
      </button>
    </div>
  </article>

  <article
    v-else-if="exam"
    class="parchment-scroll relative flex flex-col rounded-2xl border-[4px] border-[#8c271b] bg-gradient-to-b from-[#f8ebd2] via-[#f0ddba] to-[#e5ca98] p-4 text-[#3a1f0c] shadow-[0_20px_48px_rgba(32,9,4,0.68),inset_0_2px_0_rgba(255,252,240,0.85)]"
  >
    <span
      aria-hidden="true"
      class="pointer-events-none absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded border-2 border-[#4d2911] bg-[#b93324] text-xs font-bold text-[#fce8c0] shadow-md"
    >
      印
    </span>

    <header class="relative z-10 flex items-start justify-between gap-2 border-b border-[#b78e58]/55 pb-2">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1.5">
          <h3 class="m-0 text-sm font-bold text-[#351a08] sm:text-base">
            {{ exam.examinerName }}
          </h3>
          <span class="rounded border border-[#8c271b]/60 bg-[#b93324] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#fff2d6]">
            Экзамен каллиграфа
          </span>
        </div>
        <p class="m-0 text-[11px] font-medium text-[#754822]">
          {{ exam.examinerRole }}
        </p>
      </div>
      <div class="flex shrink-0 flex-col items-end gap-1">
        <span class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2 py-0.5 font-mono text-xs font-bold text-[#5a310e]">
          <span class="i-mdi-circle-multiple text-sm text-[#c27b19]" aria-hidden="true" />
          {{ exam.rewardCopper }}
        </span>
        <span class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2 py-0.5 font-mono text-[11px] font-bold text-[#35536b]">
          +{{ exam.rewardReputation }} Дао
        </span>
      </div>
    </header>

    <p class="relative z-10 m-0 mt-2.5 text-xs font-medium leading-relaxed text-[#3a1f0c] sm:text-[13px]">
      «{{ exam.dialogue }}»
    </p>

    <div class="relative z-10 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#b93324]/40 bg-[#f5e1be]/80 p-2.5 text-xs font-semibold">
      <span class="inline-flex items-center gap-1 rounded bg-[#b93324] px-2 py-1 text-[#fff2d6]">
        <span class="i-mdi-stamper text-sm" aria-hidden="true" />
        Печать Мастера (+{{ exam.sealBonusPercent }}% к сделкам)
      </span>
      <span class="inline-flex items-center gap-1 rounded bg-[#6b4219]/12 px-2 py-1 text-[#4a2611]">
        <span class="i-mdi-order-numeric-ascending text-sm" aria-hidden="true" />
        Строгий порядок и направление черт ({{ exam.targetCharacterIds.length }} зн.)
      </span>
      <span v-if="bonusScrollTitle" class="inline-flex items-center gap-1 rounded bg-[#5f2b78]/15 px-2 py-1 text-[#4a1e63]">
        <span class="i-mdi-script-text-outline text-sm" aria-hidden="true" />
        Дар: {{ bonusScrollTitle }}
      </span>
    </div>

    <div class="relative z-10 mt-3 grid grid-cols-2 gap-2.5">
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#391c0a] bg-gradient-to-b from-[#6a3c1f] to-[#4a2611] px-3 py-2 text-xs font-bold text-[#f7e6c4] shadow-sm transition hover:brightness-110 active:scale-95 disabled:opacity-50"
        :disabled="disabled"
        @click="handleDismiss"
      >
        <span class="i-mdi-close text-sm" aria-hidden="true" />
        <span>В другой раз</span>
      </button>
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#8c271b] bg-gradient-to-b from-[#d94d3b] via-[#b93324] to-[#8c2115] px-3 py-2 text-xs font-extrabold text-[#fff4dd] shadow-sm transition hover:brightness-110 active:scale-95 disabled:opacity-50"
        :disabled="disabled"
        @click="handleAccept"
      >
        <span class="i-mdi-draw text-sm" aria-hidden="true" />
        <span>Пройти экзамен кисти</span>
      </button>
    </div>
  </article>
</template>
