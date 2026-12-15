import type { CharacterData } from '@dao-of-ink/data'
import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import { link, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { allCharacters } from '@dao-of-ink/data'
import {
  getPronunciationKey,
  isPinyinPronunciationKey,
  pickRepresentativeCharacter,
} from '../src/02.shared/lib/pronunciation-key'

interface SpeechAudio {
  bytes: Uint8Array
  ffmpegInputArgs: string[]
}

interface PronunciationTask {
  key: string
  character: CharacterData
  destination: string
}

interface GeminiGenerateContentResponse {
  candidates?: {
    content?: {
      parts?: {
        inlineData?: {
          data?: string
          mimeType?: string
        }
      }[]
    }
  }[]
}

interface ApiErrorResponse {
  error?: {
    message?: string
  }
}

class HttpStatusError extends Error {
  readonly status: number
  readonly retryAfterMs: number | undefined

  constructor(message: string, status: number, retryAfterMs?: number) {
    super(message)
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

const outputDirectory = fileURLToPath(new URL('../public/audio/pronunciation/', import.meta.url))
const speechUrl = 'https://aihubmix.com/v1/audio/speech'
const geminiBaseUrl = 'https://aihubmix.com/gemini/v1beta/models'
const defaultModel = 'gemini-3.8-flash-tts'
const voice = process.env.AIHUBMIX_TTS_VOICE?.trim() || 'Kore'
const defaultConcurrency = 3
const maxAttempts = 100
const maxConsecutiveUnavailable = 100
const retryableStatuses = new Set([408, 429, 500, 502, 503, 504])
const fatalStatuses = new Set([401, 403, 404])
const temporaryUnavailableRe = /cannot be served at the moment|temporarily unavailable|overloaded|rate limit/i

function parseConcurrency(rawValue: string | undefined): number {
  const source = rawValue?.trim() || process.env.AIHUBMIX_TTS_CONCURRENCY?.trim()

  if (!source)
    return defaultConcurrency

  const parsed = Number.parseInt(source, 10)

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 64)
    throw new Error(`Некорректная параллельность «${source}»: укажите целое число от 1 до 64`)

  return parsed
}

function parseRetryAfterMs(header: string | null): number | undefined {
  if (!header)
    return undefined

  const seconds = Number(header)

  if (Number.isFinite(seconds) && seconds >= 0)
    return Math.ceil(seconds * 1000)

  const timestamp = Date.parse(header)

  if (Number.isFinite(timestamp))
    return Math.max(0, timestamp - Date.now())

  return undefined
}

async function formatApiError(response: Response): Promise<string> {
  const base = `AIHubMix HTTP ${response.status} ${response.statusText}`
  const body = (await response.text()).trim()

  if (!body)
    return base

  try {
    const parsed = JSON.parse(body) as ApiErrorResponse
    const message = parsed.error?.message?.trim()

    if (message)
      return `${base}: ${message}`
  }
  catch {
    // Ответ не в JSON — показываем обрезанный текст как есть.
  }

  return `${base}: ${body.slice(0, 200)}`
}

function buildInstructions(key: string): string {
  if (isPinyinPronunciationKey(key))
    return `Pronounce the character once in Standard Mandarin using the pinyin reading "${key}". Speak only that syllable.`

  return 'Pronounce the character once in Standard Mandarin. Speak only that syllable.'
}

function resolveFfmpegInputArgs(mimeType: string | undefined): string[] {
  const normalized = (mimeType ?? '').toLowerCase()

  if (normalized.startsWith('audio/wav') || normalized.startsWith('audio/x-wav'))
    return ['-f', 'wav']

  if (normalized.startsWith('audio/l16') || normalized.startsWith('audio/pcm')) {
    const rate = /rate=(\d+)/.exec(normalized)?.[1] ?? '24000'

    return ['-f', 's16le', '-ar', rate, '-ac', '1']
  }

  throw new Error(`Неожиданный формат аудио от AIHubMix: ${mimeType ?? 'неизвестный'}`)
}

interface SpeechRequestContext {
  model: string
  apiKey: string
  signal: AbortSignal
  waitForCooldown: () => Promise<void>
  extendCooldown: (delayMs: number) => void
}

async function requestGeminiSpeech(
  task: PronunciationTask,
  model: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<SpeechAudio> {
  const url = `${geminiBaseUrl}/${encodeURIComponent(model)}:generateContent`
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [{
        role: 'user',
        parts: [{
          text: `${task.character.char}。`,
          speechMetadata: {
            style: buildInstructions(task.key),
          },
        }],
      }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: voice,
            },
          },
        },
      },
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
  })

  if (!response.ok) {
    throw new HttpStatusError(await formatApiError(response), response.status, parseRetryAfterMs(response.headers.get('retry-after')))
  }

  const payload = await response.json() as GeminiGenerateContentResponse
  const inlineData = payload.candidates?.[0]?.content?.parts?.find(part => part.inlineData?.data)?.inlineData

  if (!inlineData?.data)
    throw new Error('AIHubMix вернул ответ без аудиоданных')

  return {
    bytes: Buffer.from(inlineData.data, 'base64'),
    ffmpegInputArgs: resolveFfmpegInputArgs(inlineData.mimeType),
  }
}

async function requestOpenAiSpeech(
  task: PronunciationTask,
  model: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<SpeechAudio> {
  const response = await fetch(speechUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      voice,
      input: `${task.character.char}。`,
      instructions: buildInstructions(task.key),
      response_format: 'wav',
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
  })

  if (!response.ok) {
    throw new HttpStatusError(await formatApiError(response), response.status, parseRetryAfterMs(response.headers.get('retry-after')))
  }

  return {
    bytes: new Uint8Array(await response.arrayBuffer()),
    ffmpegInputArgs: ['-f', 'wav'],
  }
}

function isTemporaryUnavailableError(error: unknown): boolean {
  return error instanceof HttpStatusError
    && (error.status === 429 || error.status === 503 || temporaryUnavailableRe.test(error.message))
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof HttpStatusError)
    return retryableStatuses.has(error.status) || temporaryUnavailableRe.test(error.message)

  return !(error instanceof DOMException && error.name === 'AbortError')
}

async function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted)
    return

  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    function onAbort() {
      clearTimeout(timer)
      resolve()
    }

    signal.addEventListener('abort', onAbort, { once: true })
  })
}

async function requestSpeechWithRetry(task: PronunciationTask, context: SpeechRequestContext): Promise<SpeechAudio> {
  const {
    model,
    apiKey,
    signal,
    waitForCooldown,
    extendCooldown,
  } = context
  const requester = model.startsWith('gemini-') ? requestGeminiSpeech : requestOpenAiSpeech

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await waitForCooldown()

    if (signal.aborted)
      throw new DOMException('Aborted', 'AbortError')

    try {
      return await requester(
        task,
        model,
        apiKey,
        signal,
      )
    }
    catch (error) {
      if (signal.aborted || attempt === maxAttempts || !isRetryableError(error))
        throw error

      const baseDelay = error instanceof HttpStatusError && error.retryAfterMs !== undefined
        ? error.retryAfterMs
        : Math.min(30_000, (isTemporaryUnavailableError(error) ? 3_000 : 1_000) * 2 ** (attempt - 1))
      const delayMs = baseDelay + Math.floor(Math.random() * 500)

      if (isTemporaryUnavailableError(error))
        extendCooldown(delayMs)

      console.warn(`Повтор ${attempt}/${maxAttempts - 1} для ${task.key} (${task.character.char}) через ${(delayMs / 1000).toFixed(1)}с: ${error instanceof Error ? error.message : String(error)}`)

      await sleep(delayMs, signal)
    }
  }

  throw new Error(`Не удалось получить аудио для ${task.key}`)
}

async function saveMp3(audio: SpeechAudio, destination: string) {
  const temporary = `${destination}.${randomUUID()}.tmp`

  try {
    const encoder = Bun.spawn([
      'ffmpeg',
      '-hide_banner',
      '-loglevel',
      'error',
      '-xerror',
      '-abort_on',
      'empty_output',
      ...audio.ffmpegInputArgs,
      '-i',
      'pipe:0',
      '-ac',
      '1',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '64k',
      '-f',
      'mp3',
      temporary,
    ], { stdin: audio.bytes, stdout: 'ignore', stderr: 'inherit' })

    if (await encoder.exited !== 0)
      throw new Error('ffmpeg не смог записать аудио из ответа AIHubMix')

    // Готовый файл появляется целиком. Если его уже добавили, сохраняем существующую запись.
    await link(temporary, destination)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST')
      throw error
  }
  finally {
    await rm(temporary, { force: true })
  }
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60

  return minutes > 0 ? `${minutes}м ${seconds}с` : `${seconds}с`
}

function buildReadingCatalog(): {
  byChar: Map<string, string>
  byKey: Map<string, CharacterData>
} {
  const groups = new Map<string, [CharacterData, ...CharacterData[]]>()
  const byChar = new Map<string, string>()

  for (const character of allCharacters) {
    const key = getPronunciationKey(character)
    byChar.set(character.char, key)

    const existing = groups.get(key)

    if (existing)
      existing.push(character)
    else
      groups.set(key, [character])
  }

  const byKey = new Map<string, CharacterData>()

  for (const [key, characters] of groups)
    byKey.set(key, pickRepresentativeCharacter(characters))

  return { byChar, byKey }
}

async function main() {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      'concurrency': { type: 'string', short: 'c' },
      'dry-run': { type: 'boolean' },
      'help': { type: 'boolean' },
      'model': { type: 'string', short: 'm' },
    },
    allowPositionals: true,
  })

  if (values.help) {
    console.log('bun run generate:pronunciations [--dry-run] [-c|--concurrency 6] [-m|--model gemini-3.8-flash-tts] [水 日 月 | mu4 …]')

    return
  }

  const model = values.model?.trim() || process.env.AIHUBMIX_TTS_MODEL?.trim() || defaultModel
  const concurrency = parseConcurrency(values.concurrency)
  const { byChar, byKey } = buildReadingCatalog()
  const selectedKeys = new Set<string>()

  if (positionals.length > 0) {
    for (const token of positionals) {
      const normalized = token.trim()
      const key = byChar.get(normalized) ?? (byKey.has(normalized) ? normalized : undefined)

      if (!key)
        throw new Error(`Знака или чтения «${token}» нет в каталоге игры`)

      selectedKeys.add(key)
    }
  }
  else {
    for (const key of byKey.keys())
      selectedKeys.add(key)
  }

  const pending: PronunciationTask[] = []

  for (const key of selectedKeys) {
    const character = byKey.get(key)!
    const destination = join(outputDirectory, `${key}.mp3`)

    if (!await Bun.file(destination).exists())
      pending.push({ key, character, destination })
  }

  console.log(`Недостающих чтений: ${pending.length} из ${selectedKeys.size} (модель: ${model}, параллельность: ${concurrency})`)

  if (values['dry-run']) {
    for (const { key, character } of pending)
      console.log(`${key}\t${character.char}\t${character.pinyin}`)

    return
  }

  if (pending.length === 0)
    return

  const apiKey = process.env.AIHUBMIX_API_KEY?.trim()

  if (!apiKey)
    throw new Error('Укажите AIHUBMIX_API_KEY в окружении или корневом .env')

  if (!Bun.which('ffmpeg'))
    throw new Error('Для записи MP3 нужен ffmpeg с кодировщиком libmp3lame')

  await mkdir(outputDirectory, { recursive: true })

  const startedAt = performance.now()
  const batchAbort = new AbortController()
  const failures: { task: PronunciationTask, message: string }[] = []
  let nextIndex = 0
  let completed = 0
  let cooldownUntil = 0
  let consecutiveUnavailable = 0
  let fatalError: Error | undefined

  function extendCooldown(delayMs: number) {
    cooldownUntil = Math.max(cooldownUntil, Date.now() + delayMs)
  }

  async function waitForCooldown() {
    while (!batchAbort.signal.aborted) {
      const waitMs = cooldownUntil - Date.now()

      if (waitMs <= 0)
        return

      await sleep(waitMs, batchAbort.signal)
    }
  }

  const requestContext: SpeechRequestContext = {
    model,
    apiKey,
    signal: batchAbort.signal,
    waitForCooldown,
    extendCooldown,
  }

  async function worker() {
    while (!batchAbort.signal.aborted) {
      const current = nextIndex++

      if (current >= pending.length)
        return

      const task = pending[current]!

      try {
        const audio = await requestSpeechWithRetry(task, requestContext)
        await saveMp3(audio, task.destination)
        consecutiveUnavailable = 0
        completed++

        const elapsedMs = performance.now() - startedAt
        const remaining = pending.length - completed
        const etaMs = remaining > 0 ? (elapsedMs / completed) * remaining : 0
        const etaLabel = remaining > 0 ? `, осталось ~${formatDuration(etaMs)}` : ''

        console.log(`[${completed}/${pending.length}] ${task.key} (${task.character.char})${etaLabel}`)
      }
      catch (error) {
        if (batchAbort.signal.aborted)
          return

        const message = error instanceof Error ? error.message : String(error)

        if (error instanceof HttpStatusError && fatalStatuses.has(error.status)) {
          fatalError = error
          batchAbort.abort()

          return
        }

        failures.push({ task, message })
        console.error(`Ошибка для ${task.key} (${task.character.char}): ${message}`)

        if (isTemporaryUnavailableError(error)) {
          consecutiveUnavailable++

          if (consecutiveUnavailable >= maxConsecutiveUnavailable) {
            fatalError = new Error(`Модель ${model} временно недоступна на AIHubMix после нескольких повторов. `
              + 'Попробуйте повторить позже или запустить с другой моделью: bun run generate:pronunciations -m gemini-3.8-flash-lite-tts')
            batchAbort.abort()

            return
          }
        }
      }
    }
  }

  const workerCount = Math.min(concurrency, pending.length)
  await Promise.all(Array.from({ length: workerCount }, () => worker()))

  const totalElapsed = formatDuration(performance.now() - startedAt)
  console.log(`Готово: ${completed}/${pending.length} за ${totalElapsed}`)

  if (fatalError)
    throw fatalError

  if (failures.length > 0) {
    console.error(`Не удалось сгенерировать (${failures.length}): ${failures.map(f => f.task.key).join(', ')}`)
    console.error('Перезапустите команду — готовые файлы будут пропущены.')
    process.exitCode = 1
  }
}

await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
