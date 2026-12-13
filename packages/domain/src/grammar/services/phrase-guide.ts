import type { CharacterData, LexemeData } from '@dao-of-ink/data'
import type { SpellFormulaDefinition } from '../entities/amulet'
import type { FormulaGuide, SlotGuide, SlotSuggestion } from '../entities/grammar'
import { allCharacters, lexicon } from '@dao-of-ink/data'
import { resolveCharacterLexeme } from './lexicon-service'
import { evaluateFormula } from './parser'
import { describeQuery, frameQuery, parseBinds } from './unification'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const byId = new Map(allCharacters.map(character => [character.id, character]))

function knownSet(knownCharacterIds?: readonly string[]): Set<string> | null {
  return knownCharacterIds ? new Set(knownCharacterIds) : null
}

function lexemeCharacter(lexeme: LexemeData): CharacterData | null {
  return byGlyph.get(lexeme.form) ?? null
}

function isKnown(lexeme: LexemeData, known: Set<string> | null): boolean {
  const character = lexemeCharacter(lexeme)

  return Boolean(character && (!known || known.has(character.id)))
}

function resolveDraftLexeme(draft: readonly (string | null)[], slotIndex: number): LexemeData | null {
  const id = draft[slotIndex]

  if (!id)
    return null

  const character = byId.get(id)

  return character ? resolveCharacterLexeme(character) : null
}

/**
 * Слова, которые можно поставить в слот при текущей раскладке.
 * Для трафарета показываем только односложные лексемы: UI рисует один знак
 * на гнездо.
 */
export function suggestSlotLexemes(
  formula: SpellFormulaDefinition,
  slotIndex: number,
  draft: readonly (string | null)[],
  knownCharacterIds?: readonly string[],
  limit = 4,
): SlotSuggestion[] {
  const slot = formula.slots[slotIndex]

  if (!slot || slot.fixedForm || (slot.width ?? 1) > 1)
    return []

  const known = knownSet(knownCharacterIds)
  const cells = formula.slots.map((_, index) => draft[index] ?? null)
  const suggestions: SlotSuggestion[] = []

  for (const lexeme of lexicon) {
    if ([...lexeme.form].length !== 1 || !isKnown(lexeme, known))
      continue

    const character = lexemeCharacter(lexeme)

    if (!character)
      continue

    const candidate = cells.slice()
    candidate[slotIndex] = character.id

    const parse = evaluateFormula(candidate.map(id => id ? byId.get(id) ?? null : null), formula)
    const fill = parse.fills[slotIndex]

    if (!fill?.valid || fill.character?.id !== character.id)
      continue

    if (suggestions.some(item => item.form === lexeme.form))
      continue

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

    for (const target of parseBinds(slot.bind)) {
      const targetIndex = formula.slots.findIndex(item => item.role === target.role)
      const targetLexeme = targetIndex >= 0 ? resolveDraftLexeme(draft, targetIndex) : null
      const frame = targetLexeme ? frameQuery(targetLexeme, target.frameRole) : undefined
      const targetLabel = targetIndex >= 0 ? formula.slots[targetIndex]!.label : target.role

      requirements.push(frame
        ? `к «${targetLexeme!.form}»: ${describeQuery(frame)}`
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

export interface FormulaGuideOptions {
  knownCharacterIds?: readonly string[]
  phraseLimit?: number
}

/**
 * Книга фраз: роли конструкции, требования к гнёздам и примеры, которые
 * действительно проходят проверку на текущем словаре.
 */
export function buildFormulaGuide(formula: SpellFormulaDefinition, options: FormulaGuideOptions = {}): FormulaGuide {
  const known = knownSet(options.knownCharacterIds)
  const draft: (string | null)[] = formula.slots.map((slot) => {
    if (!slot.fixedForm)
      return null

    return byGlyph.get(slot.fixedForm)?.id ?? null
  })

  const slots = formula.slots.map((_, index) =>
    slotGuide(
      formula,
      index,
      draft,
      options.knownCharacterIds,
    ))

  return {
    formulaId: formula.id,
    title: formula.title,
    chineseTitle: formula.chineseTitle,
    example: {
      text: formula.exampleChinese,
      pinyin: formula.examplePinyin,
      translation: formula.exampleTranslation,
    },
    slots,
    phrases: buildPhrases(formula, known, options.phraseLimit ?? 3),
  }
}

function buildPhrases(formula: SpellFormulaDefinition, known: Set<string> | null, limit: number): FormulaGuide['phrases'] {
  const cells: (string | null)[] = formula.slots.map((slot) => {
    if (!slot.fixedForm)
      return null

    return byGlyph.get(slot.fixedForm)?.id ?? null
  })
  const phrases: FormulaGuide['phrases'] = []
  const firstVariableIndex = formula.slots.findIndex(slot => !slot.fixedForm)

  if (firstVariableIndex < 0)
    return phrases

  const firstOptions = suggestSlotLexemes(
    formula,
    firstVariableIndex,
    cells,
    known ? [...known] : undefined,
    limit,
  )

  for (const option of firstOptions) {
    const character = byGlyph.get(option.form)

    if (!character)
      continue

    cells[firstVariableIndex] = character.id

    // Дальше идём жадно: первый подходящий вариант на каждое гнездо.
    for (let index = 0; index < formula.slots.length; index++) {
      if (formula.slots[index]!.fixedForm || index === firstVariableIndex)
        continue

      const [next] = suggestSlotLexemes(
        formula,
        index,
        cells,
        known ? [...known] : undefined,
        1,
      )

      if (!next)
        break

      const nextCharacter = byGlyph.get(next.form)

      if (!nextCharacter)
        break

      cells[index] = nextCharacter.id
    }

    const parse = evaluateFormula(cells.map(id => id ? byId.get(id) ?? null : null), formula)

    if (parse.valid && !phrases.some(item => item.text === parse.text)) {
      phrases.push({
        text: parse.text,
        pinyin: parse.pinyin,
        translation: parse.translation,
      })
    }

    // Возвращаем гнёзда, кроме первого, чтобы следующий вариант начал с чистого листа.
    for (let index = 0; index < formula.slots.length; index++) {
      if (index !== firstVariableIndex && !formula.slots[index]!.fixedForm)
        cells[index] = null
    }

    if (phrases.length >= limit)
      break
  }

  cells[firstVariableIndex] = null

  return phrases
}
