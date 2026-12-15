<script setup lang="ts">
import type { AudioGuestChallenge } from '@dao-of-ink/domain'
import { isChineseSpeechSupported, speakChinese } from '~/02.shared/lib/chinese-speech'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'

interface Props {
  challenge: AudioGuestChallenge
  repeatsUsed: number
}

const props = defineProps<Props>()

const emit = defineEmits<{
  repeat: []
}>()

const isSpeaking = ref(false)
const speechUnavailable = ref(false)
const hasPlayedInitial = ref(false)

const repeatsLeft = computed(() => Math.max(0, props.challenge.maxRepeats - props.repeatsUsed))

async function playVoice() {
  isSpeaking.value = true
  const ok = await speakChinese(props.challenge.spokenChar, { rate: 0.78 })
  isSpeaking.value = false

  return ok
}

async function handleListenInitial() {
  playUiSound('select')
  hasPlayedInitial.value = await playVoice()
  speechUnavailable.value = !hasPlayedInitial.value
}

async function handleRepeat() {
  if (repeatsLeft.value <= 0 || isSpeaking.value)
    return

  playUiSound('select')
  emit('repeat')
  speechUnavailable.value = !await playVoice()
}

onMounted(async () => {
  speechUnavailable.value = !isChineseSpeechSupported(props.challenge.spokenChar)

  if (!speechUnavailable.value)
    hasPlayedInitial.value = await playVoice()
})
</script>

<template>
  <div class="relative z-10 mt-2 rounded-xl border border-[#7c5328]/70 bg-[#ecd8ae]/85 px-2.5 py-2 text-[#3a1f0c]">
    <p class="m-0 text-xs font-medium leading-snug">
      «{{ challenge.dialogue }}»
    </p>

    <div class="mt-2 flex items-center justify-between gap-2">
      <button
        v-if="!hasPlayedInitial"
        type="button"
        class="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-[#7c4d14] bg-[#fae29c] px-2.5 text-[11px] font-bold text-[#351a08] shadow-sm transition hover:brightness-105 active:scale-95"
        :disabled="isSpeaking"
        @click="handleListenInitial"
      >
        <span class="i-mdi-volume-high text-sm text-[#8c3418]" aria-hidden="true" />
        <span>Слушать</span>
      </button>

      <button
        v-else
        type="button"
        class="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-[#7c4d14]/80 bg-[#fff4d4] px-2.5 text-[11px] font-bold text-[#351a08] shadow-sm transition hover:bg-[#fae29c]/80 active:scale-95 disabled:opacity-55"
        :disabled="repeatsLeft <= 0 || isSpeaking"
        @click="handleRepeat"
      >
        <span
          class="text-sm"
          :class="isSpeaking ? 'i-mdi-waveform animate-pulse text-[#b93324]' : 'i-mdi-ear-hearing text-[#7c4d14]'"
          aria-hidden="true"
        />
        <span v-if="isSpeaking">Звучит…</span>
        <span v-else-if="repeatsLeft > 0">Повторить ({{ repeatsLeft }})</span>
        <span v-else>Повторов нет</span>
      </button>

      <span class="shrink-0 whitespace-nowrap rounded border border-[#8a5a1f]/55 bg-[#f7e7bf] px-1.5 py-0.5 text-[10px] font-bold text-[#5b3510]">
        +20% · +{{ challenge.bonusReputation }} Дао
      </span>
    </div>

    <p
      v-if="speechUnavailable"
      class="m-0 mt-1.5 rounded border border-[#b78e58]/70 bg-[#fff7e2]/80 px-2 py-1 text-[11px] font-semibold text-[#5b3510]"
    >
      Озвучка недоступна — шёпот: <span class="font-bold" lang="zh-Latn-pinyin">«{{ formatPinyin(challenge.spokenPinyin) }}»</span>
    </p>
  </div>
</template>
