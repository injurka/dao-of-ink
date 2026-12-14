<script setup lang="ts">
import type { CounterfeitInspectionVisitor, InspectionSubmission } from '@dao-of-ink/domain'
import { playUiSound } from '~/02.shared/lib/ui-sound'

interface Props {
  inspection: CounterfeitInspectionVisitor
  disabled?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  submit: [submission: InspectionSubmission]
  dismiss: []
}>()

const arrangedChars = ref<string[]>([])
const selectedTileIndex = ref<number | null>(null)
const selectedReplacement = ref<string | null>(null)

const canSubmit = computed(() => {
  if (props.disabled)
    return false

  if (props.inspection.mode === 'lookalike')
    return selectedReplacement.value !== null

  return arrangedChars.value.length > 0
})

watch(() => props.inspection, (item) => {
  selectedTileIndex.value = null
  selectedReplacement.value = null
  arrangedChars.value = item.mode === 'scrambled-amulet' ? [...item.scrambledChars] : []
}, { immediate: true })

function handleTileClick(index: number) {
  if (props.disabled)
    return

  playUiSound('select')

  if (selectedTileIndex.value === null) {
    selectedTileIndex.value = index

    return
  }

  if (selectedTileIndex.value === index) {
    selectedTileIndex.value = null

    return
  }

  const next = [...arrangedChars.value]
  const first = next[selectedTileIndex.value]!
  next[selectedTileIndex.value] = next[index]!
  next[index] = first
  arrangedChars.value = next
  selectedTileIndex.value = null
}
function handleChooseReplacement(glyph: string) {
  if (props.disabled)
    return

  playUiSound('select')
  selectedReplacement.value = glyph
}
function handleSubmit() {
  if (!canSubmit.value)
    return

  playUiSound('place')

  if (props.inspection.mode === 'lookalike' && selectedReplacement.value) {
    emit('submit', { mode: 'lookalike', chosenChar: selectedReplacement.value })
  }
  else if (props.inspection.mode === 'scrambled-amulet') {
    emit('submit', { mode: 'scrambled-amulet', arrangedChars: [...arrangedChars.value] })
  }
}
function handleDismiss() {
  playUiSound('remove')
  emit('dismiss')
}
</script>

<template>
  <article
    class="parchment-scroll relative flex flex-col rounded-2xl border-[4px] border-[#6d2618] bg-gradient-to-b from-[#f7ead0] via-[#f0deb8] to-[#e4ca9a] p-4 text-[#3a1f0c] shadow-[0_20px_48px_rgba(20,9,2,0.68),inset_0_2px_0_rgba(255,252,240,0.85)]"
  >
    <span
      aria-hidden="true"
      class="pointer-events-none absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded border-2 border-[#4d2911] bg-[#8c271b] text-xs font-bold text-[#fce8c0] shadow-md"
    >
      伪
    </span>

    <header class="relative z-10 flex items-start justify-between gap-2 border-b border-[#b78e58]/55 pb-2">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1.5">
          <h3 class="m-0 text-sm font-bold text-[#351a08] sm:text-base">
            {{ inspection.visitorName }}
          </h3>
          <span class="rounded border border-[#8c271b]/60 bg-[#b93324] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#fff2d6]">
            Осмотр подделки
          </span>
        </div>
        <p class="m-0 text-[11px] font-medium text-[#754822]">
          {{ inspection.visitorRole }}
        </p>
      </div>
      <div class="flex shrink-0 flex-col items-end gap-1">
        <span class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2 py-0.5 font-mono text-xs font-bold text-[#5a310e]">
          <span class="i-mdi-circle-multiple text-sm text-[#c27b19]" aria-hidden="true" />
          {{ inspection.rewardCopper }}
        </span>
        <span class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2 py-0.5 font-mono text-[11px] font-bold text-[#35536b]">
          +{{ inspection.rewardReputation }} Дао
        </span>
      </div>
    </header>

    <p class="relative z-10 m-0 mt-2.5 text-xs font-medium leading-relaxed text-[#3a1f0c] sm:text-[13px]">
      «{{ inspection.dialogue }}»
    </p>

    <!-- Режим 1: визуальный двойник (поддельная табличка) -->
    <div v-if="inspection.mode === 'lookalike'" class="relative z-10 mt-3 rounded-xl border border-[#bd965e]/80 bg-[#ead6ad]/75 p-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <div class="flex h-14 w-12 items-center justify-center rounded-lg border-2 border-[#b93324] bg-[#fff5dc] text-3xl font-bold text-[#6d1f16] shadow-sm" lang="zh-Hans">
            {{ inspection.fakeChar }}
          </div>
          <div>
            <div class="text-[10px] font-bold uppercase tracking-wider text-[#8c271b]">
              Принесено с базара
            </div>
            <div class="text-xs font-semibold text-[#3a1f0c]">
              Заявлено как: «{{ inspection.expectedMeaning }}»
            </div>
          </div>
        </div>
      </div>

      <p class="m-0 mt-2.5 text-[11px] font-bold text-[#5b3510]">
        Выберите истинный иероглиф для замены:
      </p>
      <div class="mt-1.5 grid grid-cols-4 gap-2">
        <button
          v-for="glyph in inspection.correctionChoices"
          :key="glyph"
          type="button"
          class="flex h-12 items-center justify-center rounded-lg border-2 text-2xl font-bold transition active:scale-95"
          :class="selectedReplacement === glyph
            ? 'border-[#8c5418] bg-[#fae29c] text-[#2b1507] shadow-md'
            : 'border-[#a57b45]/75 bg-[#fff7e2] text-[#3a1f0c] hover:border-[#8c5418] hover:bg-[#fcf0cc]'"
          lang="zh-Hans"
          :disabled="disabled"
          @click="handleChooseReplacement(glyph)"
        >
          {{ glyph }}
        </button>
      </div>
    </div>

    <!-- Режим 2: амулет с перепутанным порядком слов -->
    <div v-else class="relative z-10 mt-3 rounded-xl border border-[#bd965e]/80 bg-[#ead6ad]/75 p-3">
      <div class="text-[11px] font-bold text-[#5b3510]">
        Смысл оберега: «{{ inspection.expectedMeaning }}»
      </div>
      <p class="m-0 mt-0.5 text-[10px] text-[#754822]">
        Нажмите на два знака по очереди, чтобы поменять их местами.
      </p>

      <div class="mt-2.5 flex flex-wrap items-center justify-center gap-2">
        <button
          v-for="(glyph, index) in arrangedChars"
          :key="`${index}-${glyph}`"
          type="button"
          class="flex h-14 w-12 items-center justify-center rounded-lg border-2 text-2xl font-bold shadow-sm transition active:scale-95"
          :class="selectedTileIndex === index
            ? 'border-[#b93324] bg-[#fae29c] text-[#2b1507] ring-2 ring-[#b93324]/40 -translate-y-0.5'
            : 'border-[#7b4a22] bg-gradient-to-b from-[#fff7e2] to-[#ecd5a4] text-[#2b1507] hover:border-[#b93324]'"
          lang="zh-Hans"
          :disabled="disabled"
          @click="handleTileClick(index)"
        >
          {{ glyph }}
        </button>
      </div>
    </div>

    <div class="relative z-10 mt-3 grid grid-cols-2 gap-2.5">
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#391c0a] bg-gradient-to-b from-[#6a3c1f] to-[#4a2611] px-3 py-2 text-xs font-bold text-[#f7e6c4] shadow-sm transition hover:brightness-110 active:scale-95 disabled:opacity-50"
        :disabled="disabled"
        @click="handleDismiss"
      >
        <span class="i-mdi-close text-sm" aria-hidden="true" />
        <span>Отказать</span>
      </button>
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#8c5418] bg-gradient-to-b from-[#fae29c] via-[#f1c866] to-[#d99d36] px-3 py-2 text-xs font-extrabold text-[#361b07] shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-50"
        :disabled="!canSubmit"
        @click="handleSubmit"
      >
        <span class="i-mdi-seal text-sm" aria-hidden="true" />
        <span>Исправить и запечатать</span>
      </button>
    </div>
  </article>
</template>
