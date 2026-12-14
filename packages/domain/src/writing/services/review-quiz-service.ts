import type { CharacterData, LexemeData } from '@dao-of-ink/data'

export type ReviewQuizMode
  = | 'char-to-meaning'
    | 'meaning-to-char'
    | 'char-to-pinyin'
    | 'pinyin-to-char'

export interface ReviewQuizItem {
  id: string
  char: string
  pinyin: string
  translation: string
  isWord: boolean
  characterIds: readonly string[]
  components?: readonly string[]
  themeGroupId?: string
  strokeCount?: number
  hskLevel?: number | null
}

export interface ReviewQuizQuestion {
  mode: ReviewQuizMode
  item: ReviewQuizItem
  prompt: string
  promptLang: 'zh' | 'ru' | 'zh-Latn-pinyin'
  choiceLang: 'zh' | 'ru' | 'zh-Latn-pinyin'
  choices: string[]
  correctChoice: string
}

export interface BuildReviewQuizInput {
  target: ReviewQuizItem
  learnedPool: readonly ReviewQuizItem[]
  fallbackCatalog: readonly ReviewQuizItem[]
  reviewIndex: number
  seed: number
  choiceCount?: number
}

const QUIZ_MODES: readonly ReviewQuizMode[] = [
  'char-to-meaning',
  'char-to-pinyin',
  'meaning-to-char',
  'pinyin-to-char',
]

const TONES = ['1', '2', '3', '4'] as const

function nextSeed(seed: number): number {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0
}

export function seededShuffle<T>(items: readonly T[], initialSeed: number): T[] {
  const result = [...items]
  let seed = initialSeed >>> 0

  for (let index = result.length - 1; index > 0; index--) {
    seed = nextSeed(seed)
    const other = Math.floor((seed / 0x100000000) * (index + 1))
    const current = result[index]!
    result[index] = result[other]!
    result[other] = current
  }

  return result
}

function stripTones(pinyin: string): string {
  return pinyin.toLowerCase().replace(/[0-5\s]/g, '')
}

function normalizePinyinKey(pinyin: string): string {
  return pinyin.toLowerCase().replace(/\s+/g, '')
}

export function characterToQuizItem(character: CharacterData): ReviewQuizItem {
  return {
    id: character.id,
    char: character.char,
    pinyin: character.pinyin,
    translation: character.translation,
    isWord: false,
    characterIds: [character.id],
    components: character.components,
    themeGroupId: character.themeGroupId,
    strokeCount: character.strokeCount,
    hskLevel: character.hskLevel,
  }
}

export function getUnlockedCompoundLexemes(unlockedIds: readonly string[], lexiconEntries: readonly LexemeData[]): ReviewQuizItem[] {
  const unlockedSet = new Set(unlockedIds)
  const items: ReviewQuizItem[] = []

  for (const lexeme of lexiconEntries) {
    if (!lexeme.characters || lexeme.characters.length < 2)
      continue

    if (!lexeme.characters.every(id => unlockedSet.has(id)))
      continue

    items.push({
      id: lexeme.id,
      char: lexeme.form,
      pinyin: lexeme.pinyin,
      translation: lexeme.gloss.lemma,
      isWord: true,
      characterIds: lexeme.characters,
    })
  }

  return items
}

interface ParsedSyllable {
  base: string
  tone: string
  start: number
  end: number
}

function extractSyllables(pinyin: string): ParsedSyllable[] {
  const regex = /([a-zü:]+)([1-5])/gi
  const list: ParsedSyllable[] = []
  let match = regex.exec(pinyin)

  while (match) {
    list.push({
      base: match[1]!,
      tone: match[2]!,
      start: match.index,
      end: match.index + match[0].length,
    })
    match = regex.exec(pinyin)
  }

  return list
}

function replaceSyllableTone(pinyin: string, syllable: ParsedSyllable, newTone: string): string {
  return `${pinyin.slice(0, syllable.start)}${syllable.base}${newTone}${pinyin.slice(syllable.end)}`
}

/**
 * Генерирует ложные варианты пиньиня с тем же слогом, но другими тонами,
 * чтобы ученик активно вспоминал именно тон чтения.
 */
export function generateToneDistractors(pinyin: string, seed: number): string[] {
  const clean = pinyin.trim()
  const syllables = extractSyllables(clean)

  if (syllables.length === 0)
    return []

  if (syllables.length === 1) {
    const first = syllables[0]!
    const alternatives = TONES
      .filter(tone => tone !== first.tone)
      .map(tone => replaceSyllableTone(clean, first, tone))

    return seededShuffle(alternatives, seed)
  }

  const variants = new Set<string>()
  const normalizedTarget = normalizePinyinKey(clean)

  for (const syllable of syllables) {
    for (const tone of TONES) {
      if (tone === syllable.tone)
        continue

      const candidate = replaceSyllableTone(clean, syllable, tone)

      if (normalizePinyinKey(candidate) !== normalizedTarget)
        variants.add(candidate)
    }
  }

  return seededShuffle([...variants], seed).slice(0, 3)
}

function similarityScore(target: ReviewQuizItem, candidate: ReviewQuizItem): number {
  let score = 0

  if (candidate.isWord === target.isWord)
    score += 4

  if (stripTones(candidate.pinyin) === stripTones(target.pinyin))
    score += 4

  const targetParts = new Set([...(target.components ?? []), ...target.characterIds])
  const candidateParts = [...(candidate.components ?? []), ...candidate.characterIds]

  if (candidateParts.some(part => targetParts.has(part)))
    score += 5

  if (target.themeGroupId && candidate.themeGroupId === target.themeGroupId)
    score += 2

  if (
    target.strokeCount !== undefined
    && candidate.strokeCount !== undefined
    && Math.abs(target.strokeCount - candidate.strokeCount) <= 2
  ) {
    score += 2
  }

  return score
}

function isDistinctCandidate(
  target: ReviewQuizItem,
  candidate: ReviewQuizItem,
  seenChars: ReadonlySet<string>,
  seenTranslations: ReadonlySet<string>,
  seenPinyins: ReadonlySet<string>,
): boolean {
  if (candidate.id === target.id || !candidate.translation.trim() || !candidate.pinyin.trim())
    return false

  if (seenChars.has(candidate.char) || seenTranslations.has(candidate.translation))
    return false

  if (seenPinyins.has(normalizePinyinKey(candidate.pinyin)))
    return false

  return true
}

function rankPool(
  target: ReviewQuizItem,
  pool: readonly ReviewQuizItem[],
  seed: number,
  preferHsk1 = false,
): ReviewQuizItem[] {
  const shuffled = seededShuffle(pool, seed)

  return shuffled.sort((a, b) => {
    const scoreA = similarityScore(target, a) + (preferHsk1 && a.hskLevel === 1 ? 3 : 0)
    const scoreB = similarityScore(target, b) + (preferHsk1 && b.hskLevel === 1 ? 3 : 0)

    return scoreB - scoreA
  })
}

/**
 * Подбирает дистракторы сначала среди уже изученных знаков/слов (учитывая похожие
 * компоненты, слог и тему), и только при нехватке обращается к базовому каталогу.
 */
export function pickSmartDistractors(
  target: ReviewQuizItem,
  learnedPool: readonly ReviewQuizItem[],
  fallbackCatalog: readonly ReviewQuizItem[],
  count: number,
  seed: number,
): ReviewQuizItem[] {
  const chosen: ReviewQuizItem[] = []
  const seenChars = new Set([target.char])
  const seenTranslations = new Set([target.translation])
  const seenPinyins = new Set([normalizePinyinKey(target.pinyin)])

  const tryPick = (candidates: readonly ReviewQuizItem[]) => {
    for (const candidate of candidates) {
      if (chosen.length >= count)
        break

      if (!isDistinctCandidate(
        target,
        candidate,
        seenChars,
        seenTranslations,
        seenPinyins,
      )) {
        continue
      }

      seenChars.add(candidate.char)
      seenTranslations.add(candidate.translation)
      seenPinyins.add(normalizePinyinKey(candidate.pinyin))
      chosen.push(candidate)
    }
  }

  tryPick(rankPool(target, learnedPool, seed))

  if (chosen.length < count) {
    tryPick(rankPool(
      target,
      fallbackCatalog,
      seed + 17,
      true,
    ))
  }

  return chosen
}

export function buildReviewQuizQuestion(input: BuildReviewQuizInput): ReviewQuizQuestion {
  const choiceCount = Math.max(2, input.choiceCount ?? 4)
  const distractorCount = choiceCount - 1
  const mode = QUIZ_MODES[((input.reviewIndex % QUIZ_MODES.length) + QUIZ_MODES.length) % QUIZ_MODES.length]!
  const { target, learnedPool, fallbackCatalog, seed } = input

  if (mode === 'char-to-pinyin') {
    const toneChoices = generateToneDistractors(target.pinyin, seed)
    const unique = new Set<string>([target.pinyin])

    for (const variant of toneChoices) {
      if (unique.size < choiceCount)
        unique.add(variant)
    }

    if (unique.size < choiceCount) {
      const extra = pickSmartDistractors(
        target,
        learnedPool,
        fallbackCatalog,
        choiceCount - unique.size,
        seed + 31,
      )

      for (const item of extra) {
        if (unique.size < choiceCount)
          unique.add(item.pinyin)
      }
    }

    return {
      mode,
      item: target,
      prompt: target.char,
      promptLang: 'zh',
      choiceLang: 'zh-Latn-pinyin',
      choices: seededShuffle([...unique], seed + 7),
      correctChoice: target.pinyin,
    }
  }

  const distractors = pickSmartDistractors(
    target,
    learnedPool,
    fallbackCatalog,
    distractorCount,
    seed,
  )

  if (mode === 'char-to-meaning') {
    const choices = [target.translation, ...distractors.map(item => item.translation)]

    return {
      mode,
      item: target,
      prompt: target.char,
      promptLang: 'zh',
      choiceLang: 'ru',
      choices: seededShuffle(choices, seed + 7),
      correctChoice: target.translation,
    }
  }

  if (mode === 'meaning-to-char') {
    const choices = [target.char, ...distractors.map(item => item.char)]

    return {
      mode,
      item: target,
      prompt: target.translation,
      promptLang: 'ru',
      choiceLang: 'zh',
      choices: seededShuffle(choices, seed + 7),
      correctChoice: target.char,
    }
  }

  const choices = [target.char, ...distractors.map(item => item.char)]

  return {
    mode: 'pinyin-to-char',
    item: target,
    prompt: target.pinyin,
    promptLang: 'zh-Latn-pinyin',
    choiceLang: 'zh',
    choices: seededShuffle(choices, seed + 7),
    correctChoice: target.char,
  }
}
