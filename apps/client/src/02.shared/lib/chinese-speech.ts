import { allCharacters } from '@dao-of-ink/data'
import { preferences } from './game-preferences'
import { getPronunciationKey, pronunciationKeyCandidates } from './pronunciation-key'
import { publicAsset } from './public-asset'

export interface SpeakChineseOptions {
  /** ID иероглифа для отображения состояния проигрывания в интерфейсе */
  characterId?: string
  /** Контекстное чтение (например, пиньинь учебной строки) для выбора записи */
  pinyin?: string
  /** Скорость речи (по умолчанию 0.85 для более отчётливых тонов) */
  rate?: number
  /** Тон голоса (по умолчанию 1) */
  pitch?: number
}

// Vite собирает только имена файлов. Браузер загружает запись при воспроизведении.
const pronunciationFiles = new Set(Object.keys(import.meta.glob('/public/audio/pronunciation/*.mp3')))
const characterPronunciationKey = new Map(allCharacters.map(character => [character.char, getPronunciationKey(character)]))

export const speechActive = shallowRef(false)
let playbackId = 0
let stopAudioClip: (() => void) | undefined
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

function clipUrlByKey(key: string): string | undefined {
  const file = `audio/pronunciation/${key}.mp3`

  if (pronunciationFiles.has(`/public/${file}`))
    return publicAsset(`audio/pronunciation/${encodeURIComponent(key)}.mp3`)
}

function pronunciationClipUrl(text: string, pinyin?: string): string | undefined {
  for (const key of pronunciationKeyCandidates(text, pinyin, characterPronunciationKey.get(text))) {
    const url = clipUrlByKey(key)

    if (url)
      return url
  }
}

export function isChineseSpeechSupported(text: string, pinyin?: string): boolean {
  if (typeof window === 'undefined')
    return false

  return (typeof Audio !== 'undefined' && pronunciationClipUrl(text.trim(), pinyin) !== undefined)
    || ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined')
}

export function stopChineseSpeech() {
  playbackId++
  speechActive.value = false
  stopAudioClip?.()

  if (typeof window !== 'undefined' && 'speechSynthesis' in window)
    window.speechSynthesis.cancel()
}

function playAudioClip(url: string, rate: number): Promise<boolean> {
  return new Promise((resolve) => {
    const audio = new Audio(url)
    const listeners = new AbortController()
    audio.volume = preferences.value.speechVolume / 100
    audio.playbackRate = rate

    const finish = (ok: boolean) => {
      if (listeners.signal.aborted)
        return

      listeners.abort()
      stopAudioClip = undefined
      resolve(ok)
    }

    const onError = () => finish(false)
    stopAudioClip = () => {
      audio.pause()
      onError()
    }

    audio.addEventListener('ended', () => finish(true), { signal: listeners.signal })
    audio.addEventListener('error', onError, { signal: listeners.signal })
    void audio.play().catch(onError)
  })
}

/**
 * Озвучивает китайский иероглиф или фразу.
 * Если запись найдена, проигрывает её. Для остального текста использует Web Speech API (zh-CN).
 */
export async function speakChinese(text: string, options: SpeakChineseOptions = {}): Promise<boolean> {
  const cleanText = text.trim()

  if (!cleanText || typeof window === 'undefined')
    return false

  const rate = options.rate ?? 0.85
  const clipUrl = pronunciationClipUrl(cleanText, options.pinyin)

  stopChineseSpeech()
  const id = playbackId
  speechActive.value = true

  try {
    return await playSpeech(
      cleanText,
      clipUrl,
      rate,
      options.pitch,
    )
  }
  finally {
    if (playbackId === id)
      speechActive.value = false
  }
}

async function playSpeech(
  cleanText: string,
  clipUrl: string | undefined,
  rate: number,
  pitch?: number,
): Promise<boolean> {
  if (clipUrl && typeof Audio !== 'undefined')
    return playAudioClip(clipUrl, rate)

  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined')
    return false

  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(cleanText)
    utterance.volume = preferences.value.speechVolume / 100
    utterance.lang = 'zh-CN'
    utterance.rate = rate
    utterance.pitch = pitch ?? 1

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
