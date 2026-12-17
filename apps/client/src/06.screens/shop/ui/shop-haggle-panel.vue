<script setup lang="ts">
import type { HaggleChallenge, HaggleChoice } from '@dao-of-ink/domain'
import KitPanelScroll from '~/01.kit/kit-panel-scroll/ui/kit-panel-scroll.vue'
import { speakChinese } from '~/02.shared/lib/chinese-speech'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'

interface Props {
  challenge: HaggleChallenge
  disabled?: boolean
  guestName: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  answer: [choiceId: string]
}>()

const panelScroll = useTemplateRef<InstanceType<typeof KitPanelScroll>>('panel-scroll')
const revealPanel = useTemplateRef<HTMLElement>('reveal-panel')
const continueButton = useTemplateRef<HTMLButtonElement>('continue-button')

const isSpeaking = ref(false)
const selectedChoiceId = ref<string | null>(null)

const isAnswered = computed(() => selectedChoiceId.value !== null)
const isCorrect = computed(() => selectedChoiceId.value === props.challenge.correctChoiceId)
const correctChoice = computed(() => props.challenge.choices.find(choice => choice.id === props.challenge.correctChoiceId))

watch(() => props.challenge, () => {
  selectedChoiceId.value = null
})

function displayLabel(choice: HaggleChoice): string {
  return choice.isPinyin ? formatPinyin(choice.label) : choice.label
}
function formatReveal(text: string): string {
  return formatPinyin(text)
}
async function playRevealAudio() {
  if (isSpeaking.value)
    return

  isSpeaking.value = true
  await speakChinese(props.challenge.revealAudioText, { rate: 0.78 })
  isSpeaking.value = false
}
function choose(choiceId: string) {
  if (isAnswered.value || props.disabled)
    return

  selectedChoiceId.value = choiceId
  playUiSound(choiceId === props.challenge.correctChoiceId ? 'place' : 'remove')
  void playRevealAudio()
  void nextTick(() => {
    panelScroll.value?.reveal(revealPanel.value)
    continueButton.value?.focus({ preventScroll: true })
  })
}
function confirmAnswer() {
  if (!selectedChoiceId.value || props.disabled)
    return

  playUiSound('select')
  emit('answer', selectedChoiceId.value)
}
</script>

<template>
  <article class="knowledge-panel relative flex min-h-0 max-h-full flex-col rounded-2xl border-[4px] border-[#9a621a] bg-gradient-to-b from-[#fcf3db] to-[#eed9a9] p-3 text-[#3a1f0c] shadow-xl">
    <header class="flex shrink-0 items-center gap-2 border-b border-[#b78e58]/55 pb-2">
      <span class="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#7b4a22] bg-[#fff7e2] text-xl font-bold text-[#2b1507]" lang="zh-Hans">
        {{ challenge.char }}
      </span>
      <div class="min-w-0 flex-1">
        <h3 class="m-0 flex items-center gap-1.5 text-xs font-extrabold text-[#7c4d14]">
          <span class="i-mdi-scale-balance shrink-0 text-sm" aria-hidden="true" />
          Торг за знание
        </h3>
        <p class="m-0 text-[11px] text-[#754822]">
          {{ guestName }} · +25% / −15% к цене
        </p>
      </div>
    </header>

    <KitPanelScroll ref="panel-scroll" label="Вопрос и варианты ответа">
      <p class="m-0 mt-1 text-xs font-medium leading-snug text-[#3a1f0c]">
        «{{ challenge.prompt }}»
      </p>

      <div class="knowledge-options mt-2.5 grid grid-cols-2 gap-2">
        <button
          v-for="choice in challenge.choices"
          :key="choice.id"
          type="button"
          class="flex min-w-0 flex-col items-stretch justify-center rounded-lg border-2 px-2.5 py-2 text-left transition enabled:hover:border-[#8c5418] enabled:hover:bg-[#fae29c]/70 enabled:active:scale-[0.98]"
          :class="isAnswered
            ? choice.id === challenge.correctChoiceId
              ? 'border-[#257a49] bg-[#dff5e6] text-[#144d2d] ring-2 ring-[#257a49]/35'
              : choice.id === selectedChoiceId
                ? 'border-[#b93324] bg-[#fbe2dc] text-[#7f1e14] ring-2 ring-[#b93324]/30'
                : 'border-[#b78e58]/45 bg-[#f6ead0]/75 text-[#5a3b1c] opacity-80'
            : 'border-[#a57b45]/80 bg-[#fff7e2]/90 text-[#2b1507]'"
          :disabled="disabled || isAnswered"
          @click="choose(choice.id)"
        >
          <span class="flex w-full items-center justify-between gap-1.5">
            <span
              class="flex min-w-0 items-center gap-1 font-bold"
              :class="challenge.kind === 'collocation' || challenge.kind === 'components' ? 'text-base' : 'text-xs'"
              :lang="choice.isPinyin ? 'zh-Latn-pinyin' : challenge.kind === 'collocation' || challenge.kind === 'components' ? 'zh-Hans' : 'ru'"
            >
              <span
                v-if="isAnswered && choice.id === challenge.correctChoiceId"
                class="i-mdi-check-circle shrink-0 text-sm text-[#1e7a46]"
                aria-hidden="true"
              />
              <span
                v-else-if="isAnswered && choice.id === selectedChoiceId"
                class="i-mdi-close-circle shrink-0 text-sm text-[#b93324]"
                aria-hidden="true"
              />
              <span>{{ displayLabel(choice) }}</span>
            </span>
            <span
              v-if="choice.badge"
              class="shrink-0 rounded px-1 py-0.5 font-mono text-[10px] font-bold"
              :class="isAnswered && choice.id === challenge.correctChoiceId
                ? 'bg-[#b9e6c9] text-[#144d2d]'
                : 'bg-[#ead6ad] text-[#633816]'"
            >
              {{ choice.badge }}
            </span>
          </span>

          <!-- После ответа пояснение/перевод отображается у ВСЕХ 4 вариантов -->
          <span
            v-if="isAnswered"
            class="mt-1 block text-[10px] font-medium leading-tight opacity-90"
          >
            {{ formatReveal(choice.revealNote) }}
          </span>
        </button>
      </div>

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
            <template v-if="isCorrect">
              Торг удался! Цена вырастет на +25% и +1 Дао.
            </template>
            <template v-else>
              Промах (цена −15%). Верно: {{ correctChoice ? formatReveal(correctChoice.revealNote) : '' }}.
            </template>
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
        <span>Вернуться к прилавку</span>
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
