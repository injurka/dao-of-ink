import type { CharacterData, LexemeData } from '@dao-of-ink/data'
import type { SpellFormulaDefinition, SpellFormulaSlot } from '../entities/amulet'
import type { FormulaGuide, SlotFill, SlotGuide, SlotSuggestion } from '../entities/grammar'
import { constructionLessons, customers, practiceSentences } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data/characters'
import { lexicon } from '@dao-of-ink/data/grammar'
import { getCharacterByGlyph, getLexemeCharacters, resolveCharacterLexeme } from './lexicon-service'
import { evaluateFormula, evaluateStencil, slotMaxWidth, slotMinWidth } from './parser'
import { describeQuery, frameQuery, matchesQuery, parseBinds } from './unification'

const byId = new Map(allCharacters.map(character => [character.id, character]))
const charactersByGlyph = new Map(allCharacters.map(character => [character.char, character]))
const curatedPhrasesCache = new Map<string, CuratedPhrase[]>()
const HAN_TEXT = /^\p{Script=Han}+$/u
const queryLexemesCache = new Map<string, LexemeData[]>()

function queryLexemes(query: SpellFormulaSlot['query']): LexemeData[] {
  const key = JSON.stringify(query ?? null)
  const cached = queryLexemesCache.get(key)

  if (cached)
    return cached

  const matched = lexicon.filter(lexeme => !lexeme.bound && matchesQuery(lexeme, query))
  queryLexemesCache.set(key, matched)

  return matched
}

interface SlotWord {
  lexeme?: LexemeData
  characters: CharacterData[]
}

function slotRanges(formula: SpellFormulaDefinition) {
  let start = 0

  return formula.slots.map((slot) => {
    const range = { slot, start, width: slotMaxWidth(slot) }

    start += range.width

    return range
  })
}

function slotWords(slot: SpellFormulaSlot, known: ReadonlySet<string> | null): SlotWord[] {
  if (slot.fixedForm) {
    const character = getCharacterByGlyph(slot.fixedForm, known)

    return character
      ? [{ characters: [character], lexeme: resolveCharacterLexeme(character) ?? undefined }]
      : []
  }

  return queryLexemes(slot.query).flatMap((lexeme) => {
    const characters = getLexemeCharacters(lexeme, known)

    return characters && characters.length >= slotMinWidth(slot) && characters.length <= slotMaxWidth(slot)
      ? [{ lexeme, characters }]
      : []
  })
}

function resolveDraft(draft: readonly (string | null)[]) {
  return draft.map(id => id ? byId.get(id) ?? null : null)
}

function writeSlot(
  cells: (CharacterData | null)[],
  start: number,
  width: number,
  characters: readonly CharacterData[],
) {
  for (let offset = 0; offset < width; offset++)
    cells[start + offset] = characters[offset] ?? null
}

/** Подстановка должна сохранить корректность уже заполненных гнёзд. */
export function suggestSlotLexemes(
  formula: SpellFormulaDefinition,
  slotIndex: number,
  draft: readonly (string | null)[],
  knownCharacterIds?: readonly string[],
  limit = 4,
): SlotSuggestion[] {
  const range = slotRanges(formula)[slotIndex]

  if (!range || range.slot.fixedForm)
    return []

  const cells = resolveDraft(draft)
  const before = evaluateStencil(cells, formula)
  const known = knownCharacterIds ? new Set(knownCharacterIds) : null
  const suggestions: SlotSuggestion[] = []

  for (const { characters, lexeme } of slotWords(range.slot, known)) {
    if (!lexeme)
      continue

    writeSlot(
      cells,
      range.start,
      range.width,
      characters,
    )
    const { fills } = evaluateStencil(cells, formula)

    if (!fills[slotIndex]?.valid || fills.some((fill, index) => {
      const previous = before.fills[index]

      return previous?.character && previous.valid && !fill.valid
    })) {
      continue
    }

    suggestions.push({
      lexemeId: lexeme.id,
      form: lexeme.form,
      pinyin: lexeme.pinyin,
      translation: lexeme.gloss.lemma,
    })

    if (suggestions.length >= limit)
      break
  }

  return suggestions
}

/** Человекочитаемое требование к слоту и примеры подходящих слов. */
export function slotGuide(
  formula: SpellFormulaDefinition,
  slotIndex: number,
  draft: readonly (string | null)[],
  knownCharacterIds?: readonly string[],
): SlotGuide {
  const slot = formula.slots[slotIndex]!
  const requirements: string[] = []

  if (slot.fixedForm) {
    requirements.push(`Нужен знак «${slot.fixedForm}»`)
  }
  else {
    requirements.push(describeQuery(slot.query))

    const { fills } = evaluateStencil(resolveDraft(draft), formula)

    for (const target of parseBinds(slot.bind)) {
      const targetFill = fills.find(fill => fill.slot.role === target.role)
      const lexeme = targetFill?.lexeme
      const frame = lexeme && frameQuery(lexeme, target.frameRole)
      const targetLabel = targetFill?.slot.label ?? target.role

      requirements.push(frame
        ? `к «${lexeme.form}»: ${describeQuery(frame)}`
        : `сначала «${targetLabel}»`)
    }
  }

  return {
    slotIndex,
    label: slot.label,
    requirement: requirements.filter(Boolean).join('; '),
    suggestions: suggestSlotLexemes(
      formula,
      slotIndex,
      draft,
      knownCharacterIds,
    ),
  }
}

interface PhraseSearchOptions {
  knownCharacterIds?: readonly string[]
  limit: number
  matchesSlot?: (slot: SpellFormulaSlot, lexeme: LexemeData | undefined) => boolean
  minMatches?: number
}

interface CuratedPhrase {
  text: string
  pinyin: string
  translation: string
  fills: readonly SlotFill[]
}

/** Авторские фразы конструкции: пример, уроки, практика и заказы жителей. */
function authoredPhraseTexts(formula: SpellFormulaDefinition): string[] {
  const texts: string[] = [formula.exampleChinese]

  for (const example of constructionLessons[formula.id]?.examples ?? []) {
    if (!example.referenceOnly)
      texts.push(example.chinese)
  }

  for (const sentence of practiceSentences) {
    if (sentence.formulaId === formula.id)
      texts.push(sentence.chinese)
  }

  for (const customer of customers) {
    if (customer.requestKind === 'amulet' && customer.requiredFormulaId === formula.id && customer.studyLine)
      texts.push(customer.studyLine.target)
  }

  return texts
}

/**
 * Книга фраз показывает только проверенные авторские строки конструкции:
 * произвольная перестановка лексем из словаря давала неестественный китайский
 * (голые 山/桥, 一个风, 我的天气, повтор одного действия).
 */
function curatedPhrasesFor(formula: SpellFormulaDefinition): CuratedPhrase[] {
  const cached = curatedPhrasesCache.get(formula.id)

  if (cached)
    return cached

  const phrases: CuratedPhrase[] = []
  const seen = new Set<string>()

  for (const text of authoredPhraseTexts(formula)) {
    if (seen.has(text) || !HAN_TEXT.test(text))
      continue

    seen.add(text)
    const cells = [...text].map(glyph => charactersByGlyph.get(glyph) ?? null)

    if (cells.some(cell => !cell))
      continue

    const parse = evaluateFormula(cells, formula)

    if (!parse.valid || parse.text !== text)
      continue

    phrases.push({
      text: parse.text,
      pinyin: parse.pinyin,
      translation: parse.translation,
      fills: parse.fills,
    })
  }

  curatedPhrasesCache.set(formula.id, phrases)

  return phrases
}

function phraseAvailableWith(phrase: CuratedPhrase, known: ReadonlySet<string>): boolean {
  return phrase.fills.every((fill) => {
    if (!fill.character)
      return true

    if (fill.slot.fixedForm)
      return Boolean(getCharacterByGlyph(fill.slot.fixedForm, known))

    return Boolean(fill.lexeme && getLexemeCharacters(fill.lexeme, known))
  })
}

/** Ищет реальные фразы из доступных знаков с учётом всех зависимостей между гнёздами. */
export function findFormulaPhrases(formula: SpellFormulaDefinition, options: PhraseSearchOptions): FormulaGuide['phrases'] {
  const known = options.knownCharacterIds ? new Set(options.knownCharacterIds) : null

  if (!options.matchesSlot) {
    return curatedPhrasesFor(formula)
      .filter(phrase => !known || phraseAvailableWith(phrase, known))
      .slice(0, options.limit)
      .map(({ text, pinyin, translation }) => ({ text, pinyin, translation }))
  }

  const ranges = slotRanges(formula).map((range) => {
    const candidates = slotWords(range.slot, known)

    if (range.slot.optional)
      candidates.push({ characters: [] })

    return {
      ...range,
      candidates: candidates.map(word => ({
        ...word,
        matches: Boolean(options.matchesSlot?.(range.slot, word.lexeme)),
      })).sort((a, b) => Number(b.matches) - Number(a.matches)),
    }
  }).sort((a, b) => {
    const aMatched = a.candidates.filter(word => word.matches).length
    const bMatched = b.candidates.filter(word => word.matches).length

    if (aMatched > 0 && bMatched > 0)
      return aMatched - bMatched || a.candidates.length - b.candidates.length

    if (aMatched > 0)
      return -1

    if (bMatched > 0)
      return 1

    return a.candidates.length - b.candidates.length
  })
  const minMatches = options.minMatches ?? 0
  const remainingMatches = ranges.map((_, index) =>
    ranges.slice(index).filter(range => range.candidates.some(word => word.matches)).length)
  const cells: (CharacterData | null)[] = []
  const phrases: FormulaGuide['phrases'] = []

  function search(index: number, count: number) {
    if (phrases.length >= options.limit || count + (remainingMatches[index] ?? 0) < minMatches)
      return

    const range = ranges[index]

    if (!range) {
      const parse = evaluateStencil(cells, formula)

      if (parse.valid && !phrases.some(phrase => phrase.text === parse.text))
        phrases.push({ text: parse.text, pinyin: parse.pinyin, translation: parse.translation })

      return
    }

    for (const word of range.candidates) {
      writeSlot(
        cells,
        range.start,
        range.width,
        word.characters,
      )

      const { fills } = evaluateStencil(cells, formula)

      if (fills.every(fill => !fill.character || fill.valid))
        search(index + 1, count + Number(word.matches))

      if (phrases.length >= options.limit)
        break
    }

    writeSlot(
      cells,
      range.start,
      range.width,
      [],
    )
  }

  // Разреженные массивы недопустимы для разбора многоклеточного гнезда.
  for (const { start, width } of ranges) {
    writeSlot(
      cells,
      start,
      width,
      [],
    )
  }

  search(0, 0)

  return phrases
}

export interface FormulaGuideOptions {
  knownCharacterIds?: readonly string[]
  phraseLimit?: number
}

export function buildFormulaGuide(formula: SpellFormulaDefinition, options: FormulaGuideOptions = {}): FormulaGuide {
  const known = options.knownCharacterIds ? new Set(options.knownCharacterIds) : null
  const phraseLimit = options.phraseLimit ?? 3
  const draft: (string | null)[] = []
  const phrases = findFormulaPhrases(formula, {
    knownCharacterIds: options.knownCharacterIds,
    limit: phraseLimit + 1,
  })
  const example = [...formula.exampleChinese].every(glyph => getCharacterByGlyph(glyph, known))
    ? { text: formula.exampleChinese, pinyin: formula.examplePinyin, translation: formula.exampleTranslation }
    : phrases.shift() ?? null

  for (const { slot, start, width } of slotRanges(formula)) {
    draft[start] = slot.fixedForm ? getCharacterByGlyph(slot.fixedForm)?.id ?? null : null

    for (let offset = 1; offset < width; offset++)
      draft[start + offset] = null
  }

  return {
    formulaId: formula.id,
    title: formula.title,
    chineseTitle: formula.chineseTitle,
    example,
    slots: formula.slots.map(slot => slotGuide(
      formula,
      slot.index,
      draft,
      options.knownCharacterIds,
    )),
    phrases: phrases.filter(phrase => phrase.text !== example?.text).slice(0, phraseLimit),
  }
}
