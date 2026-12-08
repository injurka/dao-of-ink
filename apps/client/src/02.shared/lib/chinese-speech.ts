export interface SpeakChineseOptions {
  /** Опциональный ID иероглифа для подмены на предзаписанный аудиофайл в будущем */
  characterId?: string
  /** Скорость речи (по умолчанию 0.85 для более отчётливых тонов) */
  rate?: number
  /** Тон голоса (по умолчанию 1) */
  pitch?: number
}

const pronunciationClips = new Map<string, string>()

let activeAudio: HTMLAudioElement | null = null
let cachedVoice: SpeechSynthesisVoice | null | undefined

function pickChineseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window))
    return null

  const voices = window.speechSynthesis.getVoices()

  if (voices.length === 0)
    return null

  const preferred = voices.find(v => v.lang.toLowerCase() === 'zh-cn')
    ?? voices.find(v => v.lang.toLowerCase().startsWith('zh-hans'))
    ?? voices.find(v => v.lang.toLowerCase().startsWith('zh'))

  cachedVoice = preferred ?? null

  return cachedVoice
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedVoice = undefined
    pickChineseVoice()
  })
}

/**
 * Позволяет в будущем подключить предзаписанные mp3/ogg для конкретных иероглифов
 * (по ID или самому символу) без изменения UI-кода.
 */
export function registerPronunciationClip(key: string, audioUrl: string) {
  pronunciationClips.set(key, audioUrl)
}

export function isChineseSpeechSupported(): boolean {
  if (typeof window === 'undefined')
    return false

  return pronunciationClips.size > 0 || 'speechSynthesis' in window
}

export function stopChineseSpeech() {
  if (activeAudio) {
    activeAudio.pause()
    activeAudio.currentTime = 0
    activeAudio = null
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window)
    window.speechSynthesis.cancel()
}

async function playAudioClip(url: string, rate: number): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined')
    return false

  stopChineseSpeech()

  return new Promise((resolve) => {
    const audio = new Audio(url)
    audio.playbackRate = rate
    activeAudio = audio

    const finish = (ok: boolean) => {
      if (activeAudio === audio)
        activeAudio = null

      resolve(ok)
    }

    audio.addEventListener('ended', () => finish(true), { once: true })
    audio.addEventListener('error', () => finish(false), { once: true })
    void audio.play().catch(() => finish(false))
  })
}

/**
 * Озвучивает китайский иероглиф или фразу.
 * Сначала проверяет зарегистрированные аудиоклипы, затем использует Web Speech API (zh-CN).
 */
export async function speakChinese(text: string, options: SpeakChineseOptions = {}): Promise<boolean> {
  const cleanText = text.trim()

  if (!cleanText || typeof window === 'undefined')
    return false

  const rate = options.rate ?? 0.85
  const clipUrl = (options.characterId && pronunciationClips.get(options.characterId))
    ?? pronunciationClips.get(cleanText)

  if (clipUrl) {
    const played = await playAudioClip(clipUrl, rate)

    if (played)
      return true
  }

  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined')
    return false

  stopChineseSpeech()

  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(cleanText)
    utterance.lang = 'zh-CN'
    utterance.rate = rate
    utterance.pitch = options.pitch ?? 1

    const voice = cachedVoice === undefined ? pickChineseVoice() : cachedVoice

    if (voice)
      utterance.voice = voice

    let settled = false

    const finish = (ok: boolean) => {
      if (settled)
        return

      settled = true
      resolve(ok)
    }

    utterance.addEventListener('end', () => finish(true), { once: true })
    utterance.addEventListener('error', () => finish(false), { once: true })

    window.speechSynthesis.speak(utterance)

    // Страховка на случай, если браузер/Electron без TTS-движка не вызовет событие end/error
    setTimeout(finish, 6000, false)
  })
}
