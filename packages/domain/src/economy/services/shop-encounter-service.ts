import type {
  CharacterData,
  CustomerData,
  DictionaryNote,
  LexemeData,
} from '@dao-of-ink/data'
import type { CalligraphyExamVisitor, UrgentCourierOrder } from '../../writing/services/calligraphy-challenge-service'
import type { CustomerMemoryContext, CustomerMemoryMap } from './customer-memory-service'
import type { ShopVisitor } from './trade-service'
import { dictionaryNotes as defaultDictionaryNotes } from '@dao-of-ink/data/book'
import { allCharacters } from '@dao-of-ink/data/characters'
import { lexicon as defaultLexicon } from '@dao-of-ink/data/grammar'
import { COLLOCATION_BANK, SCRAMBLED_AMULET_TEMPLATES, VISUAL_LOOKALIKE_PAIRS } from '@dao-of-ink/data/shop'
import { writableCharacterIds as defaultWritableCharacterIds } from '@dao-of-ink/data/strokes/ids'
import {
  applyMasterSealBonus,
  buildCalligraphyExam,
  buildUrgentCourierOrder,
  isCalligraphyExamDay,
  isUrgentCourierDay,
  MASTER_SEAL_BONUS_PERCENT,
} from '../../writing/services/calligraphy-challenge-service'
import { seededShuffle } from '../../writing/services/review-quiz-service'
import { resolveCustomerMemoryContext } from './customer-memory-service'

// ---------------------------------------------------------------------------
// 1. «А как это вообще читается?» — Разнообразные проверки компетенции
// ---------------------------------------------------------------------------

export type ToneCheckKind = 'reading' | 'tone-contour' | 'collocation' | 'meaning'

export interface ToneCheckOption {
  id: string
  label: string
  /** Единообразная метка на всех 4 кнопках (например, номер тона), либо отсутствует у всех. */
  badge?: string
  /** Пояснение/перевод, отображается у ВСЕХ 4 вариантов после ответа. */
  revealNote: string
  /** Форматировать ли label через formatPinyin. */
  isPinyin?: boolean
}

export interface ToneCheckChallenge {
  kind: ToneCheckKind
  categoryTitle: string
  characterId: string
  char: string
  translation: string
  promptDialogue: string
  correctOptionId: string
  correctPinyin: string
  /** Слово или знак для озвучки правильного ответа после выбора. */
  revealAudioText: string
  revealSummary: string
  options: ToneCheckOption[]
  strictOfficial: boolean
}

export interface ToneCheckResolution {
  passed: boolean
  aborted: boolean
  copperReward: number
  reputationReward: number
  bonusLabel: string | null
  dialogue: string
}

export const AUDIO_GUEST_BONUS_REPUTATION = 1
export const TONE_CHECK_BONUS_REPUTATION = 1

const SINGLE_SYLLABLE_RE = /^([a-zü:]+)([1-4])$/i

const TONE_CONTOURS = [
  {
    tone: 1,
    id: 'tone-1',
    label: '1-й тон · ровный',
    badge: '→',
    desc: 'Высокий ровный (ˉ)',
  },
  {
    tone: 2,
    id: 'tone-2',
    label: '2-й тон · вверх',
    badge: '↗',
    desc: 'Восходящий (ˊ)',
  },
  {
    tone: 3,
    id: 'tone-3',
    label: '3-й тон · дуга',
    badge: '↘↗',
    desc: 'Нисходяще-восходящий (ˇ)',
  },
  {
    tone: 4,
    id: 'tone-4',
    label: '4-й тон · вниз',
    badge: '↘',
    desc: 'Резкий нисходящий (ˋ)',
  },
] as const

function parseSingleSyllable(pinyin: string): { base: string, tone: number } | null {
  const match = pinyin.trim().toLowerCase().match(SINGLE_SYLLABLE_RE)

  if (!match)
    return null

  return { base: match[1]!, tone: Number(match[2]) }
}

function shortGloss(translation: string): string {
  const first = translation.split(/[;,]/)[0]?.trim() ?? translation.trim()

  return first.length > 26 ? `${first.slice(0, 25)}…` : first
}

function hskPriority(character: CharacterData): number {
  return character.hskLevel && character.hskLevel > 0 ? character.hskLevel : 99
}

function deterministicFloat(seed: number): number {
  let a = (seed | 0) + 0x6D2B79F5
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  a = t ^ (t >>> 14)

  return (a >>> 0) / 4294967296
}

interface CollocationRecord {
  word: string
  translation: string
}

function collectAllCollocations(lexicon: readonly LexemeData[], notes: Readonly<Record<string, DictionaryNote | undefined>>): CollocationRecord[] {
  const map = new Map<string, CollocationRecord>()

  for (const entry of COLLOCATION_BANK)
    map.set(entry.word, { word: entry.word, translation: entry.translation })

  for (const lex of lexicon) {
    if (lex.form.length === 2 && !map.has(lex.form))
      map.set(lex.form, { word: lex.form, translation: shortGloss(lex.gloss.lemma) })
  }

  for (const note of Object.values(notes)) {
    for (const ex of note?.examples ?? []) {
      if (ex.chinese.length === 2 && !map.has(ex.chinese))
        map.set(ex.chinese, { word: ex.chinese, translation: shortGloss(ex.translation) })
    }
  }

  return [...map.values()]
}

/**
 * Подбирает 4 РЕАЛЬНЫХ слога мандарина из каталога:
 * сначала настоящие тоны того же слога (от младших HSK), затем фонетически близкие реальные слоги.
 * Никогда не генерирует несуществующие слоги вроде yuě / rī.
 */
function buildRealSyllableOptions(character: CharacterData, seed: number, catalog: readonly CharacterData[]): { options: ToneCheckOption[], contrastChar?: CharacterData } {
  const correctPinyin = character.pinyin.trim().toLowerCase()
  const parsed = parseSingleSyllable(correctPinyin)

  // Группируем каталог по пиньиню, выбирая самый простой/понятный знак (младший HSK)
  const bestByPinyin = new Map<string, CharacterData>()

  for (const item of catalog) {
    const key = item.pinyin.trim().toLowerCase()

    if (!key || !item.translation.trim())
      continue

    const prev = bestByPinyin.get(key)

    if (!prev || hskPriority(item) < hskPriority(prev))
      bestByPinyin.set(key, item)
  }

  const picked: { pinyin: string, tone: number | null, sample: CharacterData }[] = [
    { pinyin: correctPinyin, tone: parsed?.tone ?? null, sample: character },
  ]
  const usedPinyin = new Set([correctPinyin])
  let contrastChar: CharacterData | undefined

  // 1. Реальные тоны того же слога
  if (parsed) {
    for (const tone of [1, 2, 3, 4]) {
      const variant = `${parsed.base}${tone}`

      if (usedPinyin.has(variant))
        continue

      const sample = bestByPinyin.get(variant)

      if (sample && sample.char !== character.char) {
        usedPinyin.add(variant)
        picked.push({ pinyin: variant, tone, sample })

        if (!contrastChar && hskPriority(sample) <= 3)
          contrastChar = sample
      }
    }
  }

  // 2. Фонетически близкие реальные слоги из младших HSK (та же начальная буква или гласная)
  if (picked.length < 4) {
    const initial = parsed?.base[0] ?? correctPinyin[0] ?? ''
    const allEntries = [...bestByPinyin.entries()]
      .filter(([py, sample]) => !usedPinyin.has(py) && sample.char !== character.char && SINGLE_SYLLABLE_RE.test(py))

    const sameInitial = seededShuffle(allEntries.filter(([py, sample]) => py.startsWith(initial) && hskPriority(sample) <= 3), seed + 19)
    const generalHsk = seededShuffle(allEntries.filter(([, sample]) => hskPriority(sample) <= 3), seed + 29)
    const fallbackAll = seededShuffle(allEntries, seed + 37)

    for (const [py, sample] of [...sameInitial, ...generalHsk, ...fallbackAll]) {
      if (picked.length >= 4)
        break

      if (usedPinyin.has(py))
        continue

      usedPinyin.add(py)
      const p = parseSingleSyllable(py)
      picked.push({ pinyin: py, tone: p?.tone ?? null, sample })
    }
  }

  const allHaveTones = picked.every(item => item.tone !== null)
  const options: ToneCheckOption[] = picked.slice(0, 4).map(item => ({
    id: item.pinyin,
    label: item.pinyin,
    badge: allHaveTones && item.tone !== null ? `${item.tone}-й` : undefined,
    revealNote: `${item.sample.char} — ${shortGloss(item.sample.translation)}`,
    isPinyin: true,
  }))

  return { options: seededShuffle(options, seed), contrastChar }
}

/**
 * Подбирает задачу с пропуском: «В какое слово встанет знак X?»
 * Все 4 варианта — настоящие двусложные слова с полным переводом после ответа.
 */
function buildCollocationBlankOptions(
  character: CharacterData,
  seed: number,
  lexicon: readonly LexemeData[],
  notes: Readonly<Record<string, DictionaryNote | undefined>>,
): { options: ToneCheckOption[], correctId: string, correctWord: CollocationRecord } | null {
  const allWords = collectAllCollocations(lexicon, notes)
  const allWordSet = new Set(allWords.map(w => w.word))
  const matching = allWords.filter(w => w.word.length === 2 && w.word.includes(character.char))

  if (matching.length === 0)
    return null

  const target = matching[Math.floor(deterministicFloat(seed + 41) * matching.length)]!
  const targetPos = target.word[0] === character.char ? 0 : 1
  const maskWord = (word: string, pos: 0 | 1) => pos === 0 ? `＿${word[1]}` : `${word[0]}＿`
  const targetMasked = maskWord(target.word, targetPos)

  // Подбираем 3 реальных слова-дистрактора, в которых подстановка character.char НЕ образует другое реальное слово
  const distractors: { masked: string, record: CollocationRecord }[] = []
  const usedMasked = new Set([targetMasked])

  for (const candidate of seededShuffle(allWords, seed + 53)) {
    if (distractors.length >= 3)
      break

    if (candidate.word.length !== 2 || candidate.word.includes(character.char))
      continue

    const masked = maskWord(candidate.word, targetPos)

    if (usedMasked.has(masked))
      continue

    const filledWithTarget = targetPos === 0
      ? `${character.char}${candidate.word[1]}`
      : `${candidate.word[0]}${character.char}`

    if (allWordSet.has(filledWithTarget))
      continue

    usedMasked.add(masked)
    distractors.push({ masked, record: candidate })
  }

  if (distractors.length < 3)
    return null

  const options: ToneCheckOption[] = [
    {
      id: target.word,
      label: targetMasked,
      revealNote: `${target.word} — ${target.translation}`,
    },
    ...distractors.map(d => ({
      id: d.record.word,
      label: d.masked,
      revealNote: `${d.record.word} — ${d.record.translation}`,
    })),
  ]

  return {
    options: seededShuffle(options, seed + 61),
    correctId: target.word,
    correctWord: target,
  }
}

export function shouldTriggerToneCheck(
  day: number,
  visitorIndex: number,
  customer: CustomerData,
  isTutorial: boolean,
): boolean {
  if (isTutorial || day < 2 || customer.campaign || customer.studyLine || customer.requestKind === 'amulet')
    return false

  // Детерминированно: примерно каждый 2-й или 3-й обычный/особый гость проверяет знание знака.
  const hash = deterministicFloat(day * 2657 + visitorIndex * 911 + customer.id.length * 37)

  return customer.kind === 'special' ? hash < 0.55 : hash < 0.42
}

export function buildToneCheckChallenge(
  character: CharacterData,
  customer: CustomerData,
  seed: number,
  catalog: readonly CharacterData[] = allCharacters,
  lexicon: readonly LexemeData[] = defaultLexicon,
  notes: Readonly<Record<string, DictionaryNote | undefined>> = defaultDictionaryNotes,
): ToneCheckChallenge {
  const correctPinyin = character.pinyin.trim().toLowerCase()
  const parsed = parseSingleSyllable(correctPinyin)
  const strictOfficial = customer.kind === 'special'
  const gloss = shortGloss(character.translation)

  // Собираем пул всех подходящих типов проверок, чтобы визиты одного гостя не повторялись
  const builders: (() => ToneCheckChallenge)[] = []

  // Тип 1: Реальные слоги и чтение (без выдуманных слогов и асимметричной озвучки)
  builders.push(() => {
    const { options, contrastChar } = buildRealSyllableOptions(character, seed, catalog)
    const promptDialogue = contrastChar
      ? `Погоди-ка, мастер… Ты мне точно «${gloss}» (${character.char}) подаёшь, а не «${shortGloss(contrastChar.translation)}» (${contrastChar.char})? Как именно читается «${character.char}»?`
      : `Постой, я плохо разбираю почерк на табличке «${character.char}». Как именно читается этот знак?`

    return {
      kind: 'reading',
      categoryTitle: 'Проверка компетенции · Чтение и тон',
      characterId: character.id,
      char: character.char,
      translation: gloss,
      promptDialogue,
      correctOptionId: correctPinyin,
      correctPinyin,
      revealAudioText: character.char,
      revealSummary: `«${character.char}» (${gloss}) читается ${correctPinyin}`,
      options,
      strictOfficial,
    }
  })

  // Тип 2: Определение номера и контура тона по открытому слогу
  if (parsed) {
    builders.push(() => {
      const options: ToneCheckOption[] = TONE_CONTOURS.map(item => ({
        id: item.id,
        label: item.label,
        badge: item.badge,
        revealNote: `${parsed.base}${item.tone} · ${item.desc}`,
      }))

      return {
        kind: 'tone-contour',
        categoryTitle: 'Проверка компетенции · Интонация тона',
        characterId: character.id,
        char: character.char,
        translation: gloss,
        promptDialogue: `Слог у «${character.char}» — «${parsed.base}», это я помню. А вот куда идёт голос — какой здесь тон?`,
        correctOptionId: `tone-${parsed.tone}`,
        correctPinyin,
        revealAudioText: character.char,
        revealSummary: `«${character.char}» звучит ${parsed.tone}-м тоном (${correctPinyin})`,
        options: seededShuffle(options, seed + 11),
        strictOfficial,
      }
    })
  }

  // Тип 3: Подстановка знака в живое двусложное слово
  const collocation = buildCollocationBlankOptions(
    character,
    seed + 17,
    lexicon,
    notes,
  )

  if (collocation) {
    builders.push(() => ({
      kind: 'collocation',
      categoryTitle: 'Проверка компетенции · Слово в речи',
      characterId: character.id,
      char: character.char,
      translation: gloss,
      promptDialogue: `Проверим, знаешь ли ты живой язык! В какое из этих слов гармонично встанет знак «${character.char}»?`,
      correctOptionId: collocation.correctId,
      correctPinyin,
      revealAudioText: collocation.correctWord.word,
      revealSummary: `${collocation.correctWord.word} — «${collocation.correctWord.translation}»`,
      options: collocation.options,
      strictOfficial,
    }))
  }

  // Тип 4: Точное значение знака (из знакомых/базовых HSK 1–2 знаков)
  const meaningDistractors = seededShuffle(catalog.filter(c =>
    c.id !== character.id
    && hskPriority(c) <= 2
    && shortGloss(c.translation).toLowerCase() !== gloss.toLowerCase()), seed + 71).slice(0, 3)

  if (meaningDistractors.length === 3) {
    builders.push(() => {
      const options: ToneCheckOption[] = [
        { id: character.id, label: gloss, revealNote: `${character.char} (${correctPinyin})` },
        ...meaningDistractors.map(d => ({
          id: d.id,
          label: shortGloss(d.translation),
          revealNote: `${d.char} (${d.pinyin.trim().toLowerCase()})`,
        })),
      ]

      return {
        kind: 'meaning',
        categoryTitle: 'Проверка компетенции · Смысл знака',
        characterId: character.id,
        char: character.char,
        translation: gloss,
        promptDialogue: `Напомни-ка перед расчётом: что именно означает знак «${character.char}»? Хочу убедиться, что мы поняли друг друга.`,
        correctOptionId: character.id,
        correctPinyin,
        revealAudioText: character.char,
        revealSummary: `«${character.char}» (${correctPinyin}) означает «${gloss}»`,
        options: seededShuffle(options, seed + 79),
        strictOfficial,
      }
    })
  }

  const pickIndex = Math.floor(deterministicFloat(seed + 5) * builders.length)

  return builders[pickIndex]!()
}

export function evaluateToneCheckAnswer(
  challenge: ToneCheckChallenge,
  selectedOptionId: string,
  baseCopper: number,
  baseReputation: number,
): ToneCheckResolution {
  const isCorrect = selectedOptionId.trim().toLowerCase() === challenge.correctOptionId.trim().toLowerCase()

  if (isCorrect) {
    return {
      passed: true,
      aborted: false,
      copperReward: Math.round(baseCopper * 1.25),
      reputationReward: baseReputation + TONE_CHECK_BONUS_REPUTATION,
      bonusLabel: 'Уверенное знание +25%',
      dialogue: 'Верно! Сразу видно настоящего знатока — держи щедрые чаевые за безупречный ответ!',
    }
  }

  if (challenge.strictOfficial) {
    return {
      passed: false,
      aborted: true,
      copperReward: 0,
      reputationReward: -1,
      bonusLabel: null,
      dialogue: `Хмф! Даже про собственный знак «${challenge.char}» ответить не смог… Пойду поищу более сведущего мастера.`,
    }
  }

  return {
    passed: false,
    aborted: false,
    copperReward: Math.max(4, Math.round(baseCopper * 0.7)),
    reputationReward: Math.max(0, baseReputation - 1),
    bonusLabel: 'Сомнение гостя −30%',
    dialogue: `Что-то ты засомневался… Ладно, табличку «${challenge.char}» заберу, но заплачу меньше, чем договаривались.`,
  }
}

// ---------------------------------------------------------------------------
// 2. «У меня в кармане только обрывок…» — Гость на слух
// ---------------------------------------------------------------------------

export interface AudioGuestChallenge {
  guestName: string
  guestRole: string
  targetCharacterId: string
  spokenChar: string
  spokenPinyin: string
  maxRepeats: number
  bonusCopperMultiplier: number
  bonusReputation: number
  dialogue: string
}

export function buildAudioGuestChallenge(customer: CustomerData, unlockedIds: readonly string[], catalog: readonly CharacterData[] = allCharacters): AudioGuestChallenge | null {
  if (customer.campaign || customer.studyLine || customer.requestKind === 'amulet' || customer.acceptedItemIds.length !== 1)
    return null

  const unlockedSet = new Set(unlockedIds)
  const targetId = customer.acceptedItemIds.find(id => unlockedSet.has(id))

  if (!targetId)
    return null

  const charData = catalog.find(c => c.id === targetId)

  if (!charData)
    return null

  return {
    guestName: customer.name,
    guestRole: customer.role,
    targetCharacterId: charData.id,
    spokenChar: charData.char,
    spokenPinyin: charData.pinyin,
    maxRepeats: 2,
    bonusCopperMultiplier: 1.2,
    bonusReputation: AUDIO_GUEST_BONUS_REPUTATION,
    dialogue: 'Я помню нужный знак по звучанию. Послушай и подбери табличку.',
  }
}

// ---------------------------------------------------------------------------
// 3. «Подделка и хитрые двойники» — Осмотр чужих табличек и амулетов
// ---------------------------------------------------------------------------

export interface LookalikeInspectionVisitor {
  id: string
  mode: 'lookalike'
  visitorName: string
  visitorRole: string
  dialogue: string
  expectedMeaning: string
  /** Отображаемая табличка (1 или несколько знаков; дефект находится в defectIndex). */
  presentedChars: string[]
  defectIndex: number
  fakeChar: string
  authenticChar: string
  authenticCharacterId: string
  correctionChoices: string[]
  explanation: string
  rewardCopper: number
  rewardReputation: number
}

export interface ScrambledAmuletInspectionVisitor {
  id: string
  mode: 'scrambled-amulet'
  visitorName: string
  visitorRole: string
  dialogue: string
  expectedMeaning: string
  scrambledChars: string[]
  correctChars: string[]
  swapIndices: [number, number]
  explanation: string
  rewardCopper: number
  rewardReputation: number
}

export type CounterfeitInspectionVisitor = LookalikeInspectionVisitor | ScrambledAmuletInspectionVisitor

export function getInspectionReward(mode: CounterfeitInspectionVisitor['mode']) {
  return { rewardCopper: mode === 'scrambled-amulet' ? 13 : 11, rewardReputation: 1 }
}

export type InspectionSubmission
  = | { mode: 'lookalike', chosenChar: string }
    | { mode: 'scrambled-amulet', arrangedChars: string[] }

export interface InspectionEvaluation {
  passed: boolean
  copperReward: number
  reputationDelta: number
  dialogue: string
  explanation: string
}

export function isInspectionDay(day: number): boolean {
  const safeDay = Math.floor(day)

  return safeDay >= 3 && !isCalligraphyExamDay(safeDay) && !isUrgentCourierDay(safeDay)
}

export function generateCounterfeitInspection(
  day: number,
  unlockedIds: readonly string[],
  catalog: readonly CharacterData[] = allCharacters,
  ownedFormulaIds?: readonly string[],
): CounterfeitInspectionVisitor | null {
  const unlockedSet = new Set(unlockedIds)
  const unlockedChars = catalog.filter(c => unlockedSet.has(c.id))
  const unlockedGlyphSet = new Set(unlockedChars.map(c => c.char))
  const byGlyph = new Map(unlockedChars.map(c => [c.char, c]))

  const ownedFormulas = new Set(ownedFormulaIds ?? [])
  const availableAmulets = SCRAMBLED_AMULET_TEMPLATES.filter(tpl =>
    (!tpl.formulaId || ownedFormulas.has(tpl.formulaId))
    && tpl.correctChars.every(glyph => unlockedGlyphSet.has(glyph)))
  const availableLookalikes = VISUAL_LOOKALIKE_PAIRS.filter(pair => unlockedGlyphSet.has(pair.authenticChar))

  const preferAmulet = day % 2 === 1 && availableAmulets.length > 0

  if (preferAmulet) {
    const picked = availableAmulets[Math.floor(deterministicFloat(day * 5231 + 19) * availableAmulets.length)]!

    return {
      id: `inspection-amulet-day-${day}-${picked.id}`,
      mode: 'scrambled-amulet',
      visitorName: 'Растерянный путник',
      visitorRole: 'Купил оберег на базаре',
      dialogue: `Купил на базаре амулет со смыслом «${picked.translation}», а он совсем не работает! Взгляни — кажется, перепутаны знаки. Поправишь порядок?`,
      expectedMeaning: picked.translation,
      scrambledChars: [...picked.scrambledChars],
      correctChars: [...picked.correctChars],
      swapIndices: [picked.swapIndices[0], picked.swapIndices[1]],
      explanation: picked.explanation,
      ...getInspectionReward('scrambled-amulet'),
    }
  }

  if (availableLookalikes.length === 0) {
    if (availableAmulets.length === 0)
      return null

    const picked = availableAmulets[0]!

    return {
      id: `inspection-amulet-day-${day}-${picked.id}`,
      mode: 'scrambled-amulet',
      visitorName: 'Растерянный путник',
      visitorRole: 'Купил оберег на базаре',
      dialogue: `Купил на базаре амулет со смыслом «${picked.translation}», а он совсем не работает! Поправишь порядок знаков?`,
      expectedMeaning: picked.translation,
      scrambledChars: [...picked.scrambledChars],
      correctChars: [...picked.correctChars],
      swapIndices: [picked.swapIndices[0], picked.swapIndices[1]],
      explanation: picked.explanation,
      ...getInspectionReward('scrambled-amulet'),
    }
  }

  const pair = availableLookalikes[Math.floor(deterministicFloat(day * 7109 + 23) * availableLookalikes.length)]!
  const authentic = byGlyph.get(pair.authenticChar)!
  const otherDistractors = seededShuffle(unlockedChars.filter(c => c.char !== pair.authenticChar && c.char !== pair.fakeChar).map(c => c.char), day * 313 + 7).slice(0, 2)
  const choiceSet = new Set([pair.authenticChar, pair.fakeChar, ...otherDistractors])

  for (const fallback of ['木', '火', '土', '山']) {
    if (choiceSet.size >= 4)
      break

    choiceSet.add(fallback)
  }

  return {
    id: `inspection-lookalike-day-${day}-${authentic.id}`,
    mode: 'lookalike',
    visitorName: 'Смущённый купец',
    visitorRole: 'Принёс чужую табличку на осмотр',
    dialogue: `Купил на базаре табличку со значением «${authentic.translation}», а люди надо мной смеются! Не подсунули ли мне подделку? Замени знак на истинный.`,
    expectedMeaning: authentic.translation,
    presentedChars: [pair.fakeChar],
    defectIndex: 0,
    fakeChar: pair.fakeChar,
    authenticChar: pair.authenticChar,
    authenticCharacterId: authentic.id,
    correctionChoices: seededShuffle([...choiceSet], day * 997 + 11),
    explanation: pair.hint,
    ...getInspectionReward('lookalike'),
  }
}

export function evaluateInspectionSubmission(inspection: CounterfeitInspectionVisitor, submission: InspectionSubmission): InspectionEvaluation {
  if (inspection.mode === 'lookalike' && submission.mode === 'lookalike') {
    const passed = submission.chosenChar === inspection.authenticChar

    if (passed) {
      return {
        passed: true,
        copperReward: inspection.rewardCopper,
        reputationDelta: inspection.rewardReputation,
        dialogue: `Точно! На базаре подсунули «${inspection.fakeChar}» вместо настоящего «${inspection.authenticChar}». Глаз настоящего мастера!`,
        explanation: inspection.explanation,
      }
    }

    return {
      passed: false,
      copperReward: 0,
      reputationDelta: -2,
      dialogue: `Увы, подделка «${inspection.fakeChar}» осталась нераскрытой — правильный знак был «${inspection.authenticChar}». Слух о промахе разлетелся по улице.`,
      explanation: inspection.explanation,
    }
  }

  if (inspection.mode === 'scrambled-amulet' && submission.mode === 'scrambled-amulet') {
    const passed = submission.arrangedChars.join('') === inspection.correctChars.join('')

    if (passed) {
      return {
        passed: true,
        copperReward: inspection.rewardCopper,
        reputationDelta: inspection.rewardReputation,
        dialogue: `Амулет «${inspection.correctChars.join('')}» засиял ровным светом! Благодарю за починку, мастер.`,
        explanation: inspection.explanation,
      }
    }

    return {
      passed: false,
      copperReward: 0,
      reputationDelta: -2,
      dialogue: `Порядок всё ещё сбит — верно было «${inspection.correctChars.join('')}». Брак прошёл мимо прилавка.`,
      explanation: inspection.explanation,
    }
  }

  return {
    passed: false,
    copperReward: 0,
    reputationDelta: -2,
    dialogue: 'Проверка не удалась — репутация лавки пострадала.',
    explanation: inspection.explanation,
  }
}

// ---------------------------------------------------------------------------
// 4. «Торг за знание» (Knowledge Haggling)
// ---------------------------------------------------------------------------

export type HaggleQuestionKind = 'components' | 'collocation' | 'tone-contour' | 'stroke-count' | 'reading'

export interface HaggleChoice {
  id: string
  label: string
  badge?: string
  /** Полное пояснение/перевод, отображается на ВСЕХ 4 кнопках после ответа. */
  revealNote: string
  isPinyin?: boolean
}

export interface HaggleChallenge {
  characterId: string
  char: string
  kind: HaggleQuestionKind
  prompt: string
  choices: HaggleChoice[]
  correctChoiceId: string
  /** Текст для озвучки после ответа. */
  revealAudioText: string
  successBonusMultiplier: number
  failPenaltyMultiplier: number
}

export interface HaggleResolution {
  won: boolean
  multiplier: number
  reputationBonus: number
  bonusLabel: string
  dialogue: string
}

function pluralStrokes(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100

  if (mod10 === 1 && mod100 !== 11)
    return `${n} черта`

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14))
    return `${n} черты`

  return `${n} черт`
}

export function buildHaggleChallenge(
  character: CharacterData,
  unlockedIds: readonly string[],
  seed: number,
  catalog: readonly CharacterData[] = allCharacters,
  lexicon: readonly LexemeData[] = defaultLexicon,
  notes: Readonly<Record<string, DictionaryNote | undefined>> = defaultDictionaryNotes,
): HaggleChallenge {
  const byId = new Map(catalog.map(c => [c.id, c]))
  const correctPinyin = character.pinyin.trim().toLowerCase()
  const parsed = parseSingleSyllable(correctPinyin)
  const builders: (() => HaggleChallenge)[] = []

  // Вариант 1: составной знак — ключи/компоненты (все 4 варианта получают перевод частей после ответа)
  const componentChars = character.components
    .map(id => byId.get(id))
    .filter((c): c is CharacterData => c !== undefined)

  if (componentChars.length >= 2) {
    const correctLabel = componentChars.map(c => c.char).join(' + ')
    const correctNote = componentChars.map(c => shortGloss(c.translation)).join(' + ')
    const unlockedPool = seededShuffle(catalog.filter(c => unlockedIds.includes(c.id) && c.id !== character.id), seed + 17)
    const fallbackPool = catalog.filter(c => c.tier === 0 && c.id !== character.id)
    const sourcePool = unlockedPool.length >= 4 ? unlockedPool : [...unlockedPool, ...fallbackPool]
    const seen = new Set([correctLabel])
    const choices: HaggleChoice[] = [{ id: correctLabel, label: correctLabel, revealNote: correctNote }]

    for (let i = 0; i < sourcePool.length - 1 && choices.length < 4; i++) {
      const a = sourcePool[i]!
      const b = sourcePool[(i + 1) % sourcePool.length]!
      const label = `${a.char} + ${b.char}`

      if (seen.has(label))
        continue

      seen.add(label)
      choices.push({ id: label, label, revealNote: `${shortGloss(a.translation)} + ${shortGloss(b.translation)}` })
    }

    if (choices.length === 4) {
      builders.push(() => ({
        characterId: character.id,
        char: character.char,
        kind: 'components',
        prompt: `Из каких ключей складывается знак «${character.char}»? Назовёшь верно — накину 25% сверх цены!`,
        choices: seededShuffle(choices, seed + 23),
        correctChoiceId: correctLabel,
        revealAudioText: character.char,
        successBonusMultiplier: 1.25,
        failPenaltyMultiplier: 0.85,
      }))
    }
  }

  // Вариант 2: подстановка в живое двусложное слово (ВСЕ 4 варианта — настоящие слова с переводом после ответа!)
  const collocation = buildCollocationBlankOptions(
    character,
    seed + 31,
    lexicon,
    notes,
  )

  if (collocation) {
    builders.push(() => ({
      characterId: character.id,
      char: character.char,
      kind: 'collocation',
      prompt: `В какое настоящее слово встанет знак «${character.char}»? Угадаешь — заплачу на четверть больше!`,
      choices: collocation.options.map(opt => ({
        id: opt.id,
        label: opt.label,
        revealNote: opt.revealNote,
      })),
      correctChoiceId: collocation.correctId,
      revealAudioText: collocation.correctWord.word,
      successBonusMultiplier: 1.25,
      failPenaltyMultiplier: 0.85,
    }))
  }

  // Вариант 3: контур тона (если односложный тон 1–4)
  if (parsed) {
    builders.push(() => ({
      characterId: character.id,
      char: character.char,
      kind: 'tone-contour',
      prompt: `Проверим слух: каким тоном звучит «${character.char}» (слог «${parsed.base}»)? Верный ответ — +25% меди!`,
      choices: seededShuffle(TONE_CONTOURS.map(item => ({
        id: item.id,
        label: item.label,
        badge: item.badge,
        revealNote: `${parsed.base}${item.tone} · ${item.desc}`,
      })), seed + 43),
      correctChoiceId: `tone-${parsed.tone}`,
      revealAudioText: character.char,
      successBonusMultiplier: 1.25,
      failPenaltyMultiplier: 0.85,
    }))
  }

  // Вариант 4: точное количество черт (для каллиграфа)
  if (character.strokeCount >= 1) {
    builders.push(() => {
      const targetCount = character.strokeCount
      const candidates = new Set<number>([targetCount])
      const offsets = seededShuffle([-2, -1, 1, 2, 3], seed + 51)

      for (const delta of offsets) {
        if (candidates.size >= 4)
          break

        const val = targetCount + delta

        if (val >= 1)
          candidates.add(val)
      }

      const choices: HaggleChoice[] = [...candidates].sort((a, b) => a - b).map(count => ({
        id: String(count),
        label: pluralStrokes(count),
        revealNote: count === targetCount
          ? `В «${character.char}» ровно ${pluralStrokes(targetCount)}`
          : `Не подходит (в «${character.char}» — ${targetCount})`,
      }))

      return {
        characterId: character.id,
        char: character.char,
        kind: 'stroke-count',
        prompt: `Проверим глаз каллиграфа: сколько точных черт в знаке «${character.char}»? Ответишь — добавлю 25%!`,
        choices,
        correctChoiceId: String(targetCount),
        revealAudioText: character.char,
        successBonusMultiplier: 1.25,
        failPenaltyMultiplier: 0.85,
      }
    })
  }

  // Вариант 5: чтение среди 4 реальных слогов мандарина
  builders.push(() => {
    const { options } = buildRealSyllableOptions(character, seed + 67, catalog)

    return {
      characterId: character.id,
      char: character.char,
      kind: 'reading',
      prompt: `Прочти знак «${character.char}» без шпаргалки! Назовёшь верное чтение — подниму цену на 25%!`,
      choices: options.map(opt => ({
        id: opt.id,
        label: opt.label,
        badge: opt.badge,
        revealNote: opt.revealNote,
        isPinyin: true,
      })),
      correctChoiceId: correctPinyin,
      revealAudioText: character.char,
      successBonusMultiplier: 1.25,
      failPenaltyMultiplier: 0.85,
    }
  })

  const pickIndex = Math.floor(deterministicFloat(seed + 13) * builders.length)

  return builders[pickIndex]!()
}

export function evaluateHaggleAnswer(challenge: HaggleChallenge, selectedChoiceId: string): HaggleResolution {
  const won = selectedChoiceId === challenge.correctChoiceId

  if (won) {
    return {
      won: true,
      multiplier: challenge.successBonusMultiplier,
      reputationBonus: 1,
      bonusLabel: 'Торг за знание +25%',
      dialogue: 'Впечатляет! Спорить с таким мастером бесполезно — готов заплатить на четверть больше!',
    }
  }

  return {
    won: false,
    multiplier: challenge.failPenaltyMultiplier,
    reputationBonus: 0,
    bonusLabel: 'Неудачный торг −15%',
    dialogue: 'Хм, тут ты промахнулся… За такую неуверенность сброшу цену.',
  }
}

// ---------------------------------------------------------------------------
// 5. Оркестрация живой очереди лавки (LiveShopVisitor)
// ---------------------------------------------------------------------------

export interface EnrichedCustomerVisitor {
  type: 'customer'
  customer: CustomerData
  memoryContext?: CustomerMemoryContext | null
  audioChallenge?: AudioGuestChallenge | null
  hasToneCheck?: boolean
}

export type LiveShopVisitor
  = | EnrichedCustomerVisitor
    | Extract<ShopVisitor, { type: 'merchant' }>
    | { type: 'inspection', inspection: CounterfeitInspectionVisitor }
    | { type: 'urgent', order: UrgentCourierOrder }
    | { type: 'exam', exam: CalligraphyExamVisitor }

export interface EnrichShopQueueInput {
  day: number
  isTutorial: boolean
  unlockedCharacterIds: readonly string[]
  ownedFormulaIds?: readonly string[]
  customerMemories: Readonly<CustomerMemoryMap>
  unownedScrollIds?: readonly string[]
  passedExamToday?: boolean
  catalog?: readonly CharacterData[]
  writableCharacterIds?: readonly string[]
}

/**
 * Обогащает базовую очередь лавки живыми игровыми событиями:
 * - Памятью постоянных гостей
 * - Гостями «на слух» (аудирование)
 * - Проверкой тона на прилавке
 * - Осмотром подделок, срочным гонцом и экзаменом каллиграфа
 */
export function enrichDailyShopQueue(baseVisitors: readonly ShopVisitor[], input: EnrichShopQueueInput): LiveShopVisitor[] {
  const catalog = input.catalog ?? allCharacters
  const writableIds = input.writableCharacterIds ?? defaultWritableCharacterIds
  let audioAssignedToday = false

  const enriched: LiveShopVisitor[] = baseVisitors.map((entry, index) => {
    if (entry.type === 'merchant')
      return entry

    const memoryContext = resolveCustomerMemoryContext(entry.customer, input.customerMemories, input.day)
    let audioChallenge: AudioGuestChallenge | null = null

    if (
      !input.isTutorial
      && !audioAssignedToday
      && input.day >= 3
      && input.unlockedCharacterIds.length >= 3
      && entry.customer.kind === 'regular'
      && !entry.customer.campaign
      && !entry.customer.studyLine
      && entry.customer.requestKind !== 'amulet'
      && deterministicFloat(input.day * 1777 + index * 313) < 0.45
    ) {
      audioChallenge = buildAudioGuestChallenge(entry.customer, input.unlockedCharacterIds, catalog)

      if (audioChallenge)
        audioAssignedToday = true
    }

    const hasToneCheck = !audioChallenge && shouldTriggerToneCheck(
      input.day,
      index,
      entry.customer,
      input.isTutorial,
    )

    return {
      type: 'customer',
      customer: entry.customer,
      memoryContext,
      audioChallenge,
      hasToneCheck,
    }
  })

  if (input.isTutorial || input.unlockedCharacterIds.length < 2)
    return enriched

  // Вставляем до 1 особого живого события в смену (экзамен / подделка / срочный гонец)
  let specialEvent: LiveShopVisitor | null = null

  if (isCalligraphyExamDay(input.day) && !input.passedExamToday) {
    const exam = buildCalligraphyExam(
      input.day,
      input.unlockedCharacterIds,
      catalog,
      writableIds,
      input.unownedScrollIds,
    )

    if (exam)
      specialEvent = { type: 'exam', exam }
  }
  else if (isUrgentCourierDay(input.day)) {
    const order = buildUrgentCourierOrder(
      input.day,
      input.unlockedCharacterIds,
      catalog,
      writableIds,
    )

    if (order)
      specialEvent = { type: 'urgent', order }
  }
  else if (isInspectionDay(input.day) && input.unlockedCharacterIds.length >= 3) {
    const inspection = generateCounterfeitInspection(
      input.day,
      input.unlockedCharacterIds,
      catalog,
      input.ownedFormulaIds,
    )

    if (inspection)
      specialEvent = { type: 'inspection', inspection }
  }

  if (specialEvent) {
    const insertAt = Math.min(enriched.length, Math.max(1, Math.floor(enriched.length / 2)))
    enriched.splice(insertAt, 0, specialEvent)
  }

  return enriched
}

/** Shared by the counter quote and settlement. Apply rounding at each bonus. */
export function calculateSaleReward(
  baseCopper: number,
  baseReputation: number,
  existingBonusLabel: string | null,
  entry: EnrichedCustomerVisitor | null,
  haggle: HaggleResolution | null,
  hasSeal: boolean,
) {
  let copper = baseCopper
  let reputation = baseReputation
  const labels: string[] = existingBonusLabel ? [existingBonusLabel] : []

  if (entry?.audioChallenge) {
    copper = Math.round(copper * entry.audioChallenge.bonusCopperMultiplier)
    reputation += entry.audioChallenge.bonusReputation
    labels.push('На слух +20%')
  }

  if (entry?.memoryContext) {
    copper = Math.round(copper * entry.memoryContext.loyaltyBonusMultiplier)
    labels.push(entry.memoryContext.loyaltyLabel)
  }

  if (haggle) {
    copper = Math.max(4, Math.round(copper * haggle.multiplier))
    reputation += haggle.reputationBonus
    labels.push(haggle.bonusLabel)
  }

  if (hasSeal) {
    copper = applyMasterSealBonus(copper, true)
    labels.push(`Печать Мастера +${MASTER_SEAL_BONUS_PERCENT}%`)
  }

  return {
    copper,
    reputation,
    bonusLabel: labels.length > 0 ? labels.join(' · ') : null,
  }
}
