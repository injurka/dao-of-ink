import type { SpeakChineseOptions } from '~/02.shared/lib/chinese-speech'
import { isChineseSpeechSupported, speakChinese, stopChineseSpeech } from '~/02.shared/lib/chinese-speech'

const speakingKey = ref<string | null>(null)
let speakSeq = 0

export function useChineseSpeech() {
  const isSupported = computed(() => isChineseSpeechSupported())

  async function speak(text: string, options?: SpeakChineseOptions) {
    const key = options?.characterId ?? text
    const currentSeq = ++speakSeq
    speakingKey.value = key

    try {
      return await speakChinese(text, options)
    }
    finally {
      if (speakSeq === currentSeq)
        speakingKey.value = null
    }
  }

  function isSpeaking(key: string): boolean {
    return speakingKey.value === key
  }

  function stop() {
    speakSeq += 1
    speakingKey.value = null
    stopChineseSpeech()
  }

  return {
    isSupported,
    speakingKey,
    isSpeaking,
    speak,
    stop,
  }
}
