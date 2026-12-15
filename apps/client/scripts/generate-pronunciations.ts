import type { CharacterData } from '@dao-of-ink/data'
import { randomUUID } from 'node:crypto'
import { link, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { allCharacters } from '@dao-of-ink/data'

const outputDirectory = fileURLToPath(new URL('../public/audio/pronunciation/', import.meta.url))
const speechUrl = 'https://aihubmix.com/v1/audio/speech'
const model = process.env.AIHUBMIX_TTS_MODEL?.trim() || 'gemini-3.8-flash-tts'
const voice = process.env.AIHUBMIX_TTS_VOICE?.trim() || 'Kore'

async function requestSpeech(character: CharacterData, apiKey: string): Promise<Blob> {
  const reading = character.pinyin.split('/')[0]!.trim()
  const response = await fetch(speechUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      voice,
      input: `${character.char}。`,
      instructions: `Pronounce the character once in Standard Mandarin using the pinyin reading "${reading}". Speak only that syllable.`,
      response_format: 'wav',
    }),
    signal: AbortSignal.timeout(60_000),
  })

  if (!response.ok)
    throw new Error(`AIHubMix HTTP ${response.status} ${response.statusText}`)

  return response.blob()
}

async function saveMp3(wav: Blob, destination: string) {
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
      '-f',
      'wav',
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
    ], { stdin: wav, stdout: 'ignore', stderr: 'inherit' })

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

async function main() {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: { 'dry-run': { type: 'boolean' }, 'help': { type: 'boolean' } },
    allowPositionals: true,
  })

  if (values.help) {
    console.log('bun run generate:pronunciations [--dry-run] [水 日 月 …]')

    return
  }

  const catalog = new Map(allCharacters.map(character => [character.char, character]))
  const glyphs = positionals.length > 0 ? new Set(positionals) : catalog.keys()
  const pending: { character: CharacterData, destination: string }[] = []

  for (const glyph of glyphs) {
    const character = catalog.get(glyph)

    if (!character)
      throw new Error(`Знака «${glyph}» нет в каталоге игры`)

    const destination = join(outputDirectory, `${glyph}.mp3`)

    if (!await Bun.file(destination).exists())
      pending.push({ character, destination })
  }

  console.log(`Недостающих записей: ${pending.length}`)

  if (values['dry-run']) {
    for (const { character } of pending)
      console.log(`${character.char}\t${character.pinyin}`)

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

  for (const [index, { character, destination }] of pending.entries()) {
    console.log(`[${index + 1}/${pending.length}] ${character.char} (${character.pinyin})`)
    const wav = await requestSpeech(character, apiKey)
    await saveMp3(wav, destination)
  }
}

await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
