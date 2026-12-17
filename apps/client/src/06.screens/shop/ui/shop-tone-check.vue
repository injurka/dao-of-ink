<script setup lang="ts">
import type { ToneCheckChallenge, ToneCheckOption } from '@dao-of-ink/domain'
import { TONE_CHECK_BONUS_REPUTATION } from '@dao-of-ink/domain'
import KitPanelScroll from '~/01.kit/kit-panel-scroll/ui/kit-panel-scroll.vue'
import { speakChinese } from '~/02.shared/lib/chinese-speech'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'

interface Props {
  challenge: ToneCheckChallenge
  disabled?: boolean
  guestName: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  answer: [optionId: string]
}>()

const panelScroll = useTemplateRef<InstanceType<typeof KitPanelScroll>>('panel-scroll')
const revealPanel = useTemplateRef<HTMLElement>('reveal-panel')
const continueButton = useTemplateRef<HTMLButtonElement>('continue-button')

const isSpeaking = ref(false)
const selectedOptionId = ref<string | null>(null)

const isAnswered = computed(() => selectedOptionId.value !== null)
const isCorrect = computed(() => selectedOptionId.value === props.challenge.correctOptionId)

watch(() => props.challenge, () => {
  selectedOptionId.value = null
})

function formatOptionLabel(option: ToneCheckOption): string {
  return option.isPinyin ? formatPinyin(option.label) : option.label
}
function formatRevealText(text: string): string {
  return formatPinyin(text)
}
async function playRevealAudio() {
  if (isSpeaking.value)
    return

  isSpeaking.value = true
  await speakChinese(props.challenge.revealAudioText, { rate: 0.78 })
  isSpeaking.value = false
}
function choose(option: ToneCheckOption) {
  if (isAnswered.value || props.disabled)
    return

  selectedOptionId.value = option.id
  const ok = option.id === props.challenge.correctOptionId
  playUiSound(ok ? 'place' : 'remove')

  // Сразу проигрываем верное произношение после выбора, чтобы игрок закрепил ответ на слух
  void playRevealAudio()
  void nextTick(() => {
    panelScroll.value?.reveal(revealPanel.value)
    continueButton.value?.focus({ preventScroll: true })
  })
}
function confirmAnswer() {
  if (!selectedOptionId.value || props.disabled)
    return

  playUiSound('select')
  emit('answer', selectedOptionId.value)
}
</script>

<template>
  <article class="knowledge-panel relative flex min-h-0 max-h-full flex-col rounded-2xl border-[4px] border-[#8c3d1e] bg-gradient-to-b from-[#fbf1da] to-[#ecd5a7] p-3 text-[#3a1f0c] shadow-xl">
    <header class="flex shrink-0 items-center gap-2 border-b border-[#b78e58]/55 pb-2">
      <span class="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#7b4a22] bg-[#fff7e2] text-xl font-bold text-[#2b1507]" lang="zh-Hans">
        {{ challenge.char }}
      </span>
      <div class="min-w-0 flex-1">
        <h3 class="m-0 text-xs font-extrabold text-[#9c341d]">
          {{ challenge.categoryTitle }}
        </h3>
        <p class="m-0 text-[11px] text-[#754822]">
          {{ guestName }}
        </p>
      </div>
    </header>

    <KitPanelScroll ref="panel-scroll" label="Вопрос и варианты ответа">
      <p class="m-0 mt-1 text-xs font-medium leading-snug text-[#3a1f0c]">
        «{{ challenge.promptDialogue }}»
      </p>

      <p v-if="!isAnswered && challenge.strictOfficial" class="m-0 mt-1.5 text-[10px] font-bold text-[#9c341d]">
        Строгий гость: ошибка отменит сделку (−1 Дао). Верный ответ даст +25% меди и +{{ TONE_CHECK_BONUS_REPUTATION }} Дао!
      </p>
      <p v-else-if="!isAnswered" class="m-0 mt-1.5 text-[10px] font-semibold text-[#6b4219]">
        Верный ответ: +25% меди и +{{ TONE_CHECK_BONUS_REPUTATION }} Дао · Ошибка: −30% от платы
      </p>

      <div class="knowledge-options mt-2.5 grid grid-cols-2 gap-2">
        <button
          v-for="option in challenge.options"
          :key="option.id"
          type="button"
          class="flex min-w-0 flex-col items-stretch justify-center rounded-lg border-2 px-2.5 py-2 text-left shadow-sm transition-all enabled:hover:border-[#8c5418] enabled:hover:bg-[#fae29c]/65 enabled:active:scale-[0.98]"
          :class="isAnswered
            ? option.id === challenge.correctOptionId
              ? 'border-[#257a49] bg-[#dff5e6] text-[#144d2d] ring-2 ring-[#257a49]/35'
              : option.id === selectedOptionId
                ? 'border-[#b93324] bg-[#fbe2dc] text-[#7f1e14] ring-2 ring-[#b93324]/30'
                : 'border-[#b78e58]/45 bg-[#f6ead0]/75 text-[#5a3b1c] opacity-80'
            : 'border-[#a57b45]/80 bg-[#fff7e2]/90 text-[#351a08]'"
          :disabled="disabled || isAnswered"
          @click="choose(option)"
        >
          <span class="flex w-full items-center justify-between gap-1.5">
            <span
              class="flex min-w-0 items-center gap-1 font-bold"
              :class="challenge.kind === 'collocation' ? 'text-base' : 'text-xs'"
              :lang="option.isPinyin ? 'zh-Latn-pinyin' : challenge.kind === 'collocation' ? 'zh-Hans' : 'ru'"
            >
              <span
                v-if="isAnswered && option.id === challenge.correctOptionId"
                class="i-mdi-check-circle shrink-0 text-sm text-[#1e7a46]"
                aria-hidden="true"
              />
              <span
                v-else-if="isAnswered && option.id === selectedOptionId"
                class="i-mdi-close-circle shrink-0 text-sm text-[#b93324]"
                aria-hidden="true"
              />
              <span>{{ formatOptionLabel(option) }}</span>
            </span>
            <span
              v-if="option.badge"
              class="shrink-0 rounded px-1 py-0.5 font-mono text-[10px] font-bold"
              :class="isAnswered && option.id === challenge.correctOptionId
                ? 'bg-[#b9e6c9] text-[#144d2d]'
                : 'bg-[#ead6ad] text-[#633816]'"
            >
              {{ option.badge }}
            </span>
          </span>

          <!-- После ответа перевод/пояснение раскрывается у ВСЕХ 4 вариантов -->
          <span
            v-if="isAnswered"
            class="mt-1 block text-[10px] font-medium leading-tight opacity-90"
          >
            {{ formatRevealText(option.revealNote) }}
          </span>
        </button>
      </div>

      <!-- Подробный разбор ответа до закрытия окна -->
      <div
        v-if="isAnswered"
        ref="reveal-panel"
        role="status"
        class="mt-2.5 flex flex-col gap-2 rounded-lg border p-2.5 text-xs"
        :class="isCorrect
          ? 'border-[#257a49]/60 bg-[#e4f6ea] text-[#144d2d]'
          : 'border-[#b93324]/60 bg-[#fde8e3] text-[#7f1e14]'"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="m-0 min-w-0 flex-1 font-bold leading-snug">
            {{ isCorrect ? 'Верно! ' : 'Ошибка. Правильно: ' }}{{ formatRevealText(challenge.revealSummary) }}.
          </p>
          <button
            type="button"
            class="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-current/25 bg-white/55 px-2 text-[11px] font-bold transition hover:bg-white/85"
            :disabled="isSpeaking"
            @click="playRevealAudio"
          >
            <span class="i-mdi-volume-high text-sm" aria-hidden="true" />
            <span>Слушать</span>
          </button>
        </div>
      </div>
    </KitPanelScroll>

    <footer v-if="isAnswered" class="mt-2 shrink-0">
      <button
        ref="continue-button"
        type="button"
        class="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#8c5418] bg-gradient-to-b from-[#fae29c] via-[#f1c866] to-[#d99d36] px-3 py-1.5 text-xs font-extrabold text-[#361b07] shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-50"
        :disabled="disabled"
        @click="confirmAnswer"
      >
        <span>Продолжить</span>
        <span class="i-mdi-arrow-right text-sm" aria-hidden="true" />
      </button>
    </footer>
  </article>
</template>

<style scoped>
.knowledge-panel {
  overflow-wrap: anywhere;
}

@media (max-height: 540px) {
  .knowledge-panel {
    padding: 8px 10px;
    border-width: 3px;
  }

  .knowledge-options {
    margin-top: 6px;
    gap: 6px;
  }

  .knowledge-options > button {
    padding: 5px 8px;
  }
}

@media (max-width: 360px) {
  .knowledge-options {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
