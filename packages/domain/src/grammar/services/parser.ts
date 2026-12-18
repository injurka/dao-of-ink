import type { CharacterData, LexemeData } from '@dao-of-ink/data'
import type { AmuletSlotDiagnostic, SpellFormulaDefinition } from '../entities/amulet'
import type { SentenceParse, SlotFill } from '../entities/grammar'
import { glossSentence } from './glosser'
import { allLexemes, resolveCharacterLexeme, resolveWordLexeme } from './lexicon-service'
import { realizeSentence } from './realizer'
import {
  frameQuery,
  matchesQuery,
  parseBinds,
  queryFailure,
} from './unification'

export function slotMaxWidth(slot: SpellFormulaDefinition['slots'][number]): number {
  return Math.max(1, Math.floor(slot.width ?? 1))
}

export function slotMinWidth(slot: SpellFormulaDefinition['slots'][number]): number {
  return Math.min(slotMaxWidth(slot), Math.max(1, Math.floor(slot.minWidth ?? 1)))
}

function widthOptions(slot: SpellFormulaDefinition['slots'][number]): number[] {
  const options: number[] = []

  for (let width = slotMaxWidth(slot); width >= slotMinWidth(slot); width--)
    options.push(width)

  if (slot.optional)
    options.push(0)

  return options
}

const MAX_WIDTH_COMBINATIONS = 64

const WHOLE_WORDS = allLexemes
  .filter(lexeme => lexeme.preferWhole && [...lexeme.form].length > 1)
  .map(lexeme => ({ lexeme, form: lexeme.form, glyphs: [...lexeme.form] }))

function widthCombinations(formula: SpellFormulaDefinition): number[][] {
  let combinations: number[][] = [[]]

  for (const slot of formula.slots) {
    const next: number[][] = []

    for (const combination of combinations) {
      for (const width of widthOptions(slot)) {
        next.push([...combination, width])

        if (next.length >= MAX_WIDTH_COMBINATIONS)
          break
      }

      if (next.length >= MAX_WIDTH_COMBINATIONS)
        break
    }

    combinations = next
  }

  return combinations.length > 0 ? combinations : [[]]
}

function makeDiagnostic(
  formula: SpellFormulaDefinition,
  slotIndex: number,
  characterId: string | null,
  valid: boolean,
  message: string | null,
): AmuletSlotDiagnostic {
  return {
    slotIndex,
    expectedLabel: formula.slots[slotIndex]?.label ?? `Слот ${slotIndex + 1}`,
    characterId,
    valid,
    message,
  }
}

function invalidate(fill: SlotFill, message: string): void {
  fill.valid = false
  fill.message = fill.message ?? message
}

function resolveFill(formula: SpellFormulaDefinition, slotIndex: number, chunk: readonly (CharacterData | null)[]): SlotFill {
  const slot = formula.slots[slotIndex]!
  const filled = chunk.filter((character): character is CharacterData => character !== null)
  const character = filled[0] ?? null

  if (filled.length === 0) {
    const message = slot.optional
      ? null
      : `Слот ${slotIndex + 1} пуст: требуется «${slot.label}».`

    return {
      slot,
      character: null,
      characters: [],
      lexeme: null,
      valid: Boolean(slot.optional),
      message,
    }
  }

  if (filled.length !== chunk.length || filled.length < slotMinWidth(slot)) {
    return {
      slot,
      character,
      characters: filled,
      lexeme: null,
      valid: false,
      message: `Слот ${slotIndex + 1}: слово собрано не полностью.`,
    }
  }

  if (slot.fixedForm) {
    const valid = filled.length === 1 && character?.char === slot.fixedForm

    return {
      slot,
      character,
      characters: filled,
      lexeme: character ? resolveCharacterLexeme(character) : null,
      valid,
      message: valid
        ? null
        : `В слоте ${slotIndex + 1} нужен знак «${slot.fixedForm}», а стоит «${filled.map(item => item.char).join('')}».`,
    }
  }

  const lexeme = resolveWordLexeme(filled)

  if (!lexeme) {
    const phrase = filled.map(item => item.char).join('')

    return {
      slot,
      character,
      characters: filled,
      lexeme: null,
      valid: false,
      message: filled.length === 1
        ? `Слот ${slotIndex + 1}: знак «${phrase}» не описан для фраз.`
        : `Слот ${slotIndex + 1}: сочетание «${phrase}» не является известным словом.`,
    }
  }

  if (lexeme.bound) {
    return {
      slot,
      character,
      characters: filled,
      lexeme,
      valid: false,
      message: `Слот ${slotIndex + 1}: знак «${lexeme.form}» употребляется только в составе слова.`,
    }
  }

  const failure = queryFailure(lexeme, slot.query)

  return {
    slot,
    character,
    characters: filled,
    lexeme,
    valid: !failure,
    message: failure
      ? `Поток в слоте ${slotIndex + 1} нарушен: «${character?.char ?? lexeme.form}» не подходит для роли «${slot.label}» — ${failure}.`
      : null,
  }
}

function applyDistinctness(fills: SlotFill[], slotIndex: number): void {
  const fill = fills[slotIndex]!

  if (!fill.lexeme || !fill.slot.distinctFrom)
    return

  const roles = Array.isArray(fill.slot.distinctFrom)
    ? fill.slot.distinctFrom
    : [fill.slot.distinctFrom]

  for (const role of roles) {
    const other = fills.find(item => item.slot.role === role)

    if (other?.lexeme?.id === fill.lexeme.id) {
      invalidate(fill, `В слоте ${slotIndex + 1} должно быть другое слово, чем в «${other.slot.label}».`)

      return
    }
  }
}

function applyBindings(fills: SlotFill[], slotIndex: number, formula: SpellFormulaDefinition): void {
  const fill = fills[slotIndex]!

  if (!fill.lexeme || !fill.valid)
    return

  for (const target of parseBinds(fill.slot.bind)) {
    const targetFill = fills.find(item => item.slot.role === target.role)

    // Если опорный слот пуст или в нём неизвестное слово, ошибка принадлежит
    // ему, а не зависимому слоту.
    if (!targetFill?.lexeme || !targetFill.valid)
      continue

    const requirement = frameQuery(targetFill.lexeme, target.frameRole)

    if (!requirement) {
      if (!target.optional)
        invalidate(fill, `Поток в слоте ${slotIndex + 1} нарушен: «${targetFill.lexeme.form}» не открывает роль «${target.frameRole}».`)

      continue
    }

    if (!matchesQuery(fill.lexeme, requirement)) {
      invalidate(fill, `Поток в слоте ${slotIndex + 1} нарушен: «${fill.character?.char ?? fill.lexeme.form}» не подходит к «${targetFill.lexeme.form}» — ${queryFailure(fill.lexeme, requirement)}.`)
    }

    if (target.frameRole === 'patient' && fill.valid) {
      // Контекстный смысл иногда требует конкретный тип субъекта
      // (开花 «цвести» — растение, а не человек) и не позволяет вынести
      // часть глагольного выражения в позицию самостоятельного объекта.
      const sense = targetFill.lexeme.senses?.find(item => !item.bySubject && matchesQuery(fill.lexeme!, item.when))

      if (sense?.subjectWhen) {
        const subject = fills.find(item => item.slot.role === 'agent' || item.slot.role === 'subject')?.lexeme

        if (subject && !matchesQuery(subject, sense.subjectWhen))
          invalidate(fill, `«${targetFill.lexeme.form}${fill.lexeme.form}» требует другой субъект: ${queryFailure(subject, sense.subjectWhen)}.`)
      }

      if (sense?.nonReferentialObject && (formula.id === 'F-ba' || formula.id === 'F-bei'))
        invalidate(fill, `«${fill.lexeme.form}» в выражении «${targetFill.lexeme.form}${fill.lexeme.form}» не является самостоятельным объектом.`)
    }
  }
}

/**
 * Целевые слова (开车, 开心, 关心…) нельзя дробить между гнёздами формулы:
 * иначе F-svo с тремя односложными слотами получает лишний балл и выдаёт
 * неверный перевод. Слово внутри одного слота (F-long-degree: 很开心) допустимо.
 *
 * Совпадение глифов через границу слов (有 + 名字, 找 + 钱包) не является
 * дроблением: слово учитывается только когда гнёзда покрывают его отрезки
 * целиком. Дробление в конструкции с грамматическим маркером (在, 吗…)
 * разрешено, если у глагола есть контекстный смысл для объекта и слово
 * допускает такого субъекта (在找钱 → искать деньги, но не 在开花).
 */
function invalidateSplitWords(
  formula: SpellFormulaDefinition,
  cells: readonly (CharacterData | null)[],
  widths: readonly number[],
  fills: SlotFill[],
): void {
  const placed: { cellIndex: number, slotIndex: number, glyph: string }[] = []
  let cursor = 0

  widths.forEach((width, slotIndex) => {
    for (let offset = 0; offset < width; offset++) {
      const cell = cells[cursor + offset]

      if (cell)
        placed.push({ cellIndex: cursor + offset, slotIndex, glyph: cell.char })
    }

    cursor += width
  })

  const hasFixedMarker = formula.slots.some(slot => Boolean(slot.fixedForm))
  const agentLexeme = fills.find(fill => fill.slot.role === 'agent')?.lexeme

  for (const { lexeme, form, glyphs } of WHOLE_WORDS) {
    for (let start = 0; start + glyphs.length <= placed.length; start++) {
      const matches = glyphs.every((glyph, offset) => {
        const item = placed[start + offset]
        const previous = offset > 0 ? placed[start + offset - 1] : undefined

        return Boolean(item)
          && item.glyph === glyph
          && (offset === 0 || item.cellIndex === (previous?.cellIndex ?? -2) + 1)
      })

      if (!matches)
        continue

      const first = placed[start]!
      const last = placed[start + glyphs.length - 1]!

      if (first.slotIndex === last.slotIndex)
        continue

      const occurrence = placed.slice(start, start + glyphs.length)
      const segments: { slotIndex: number }[] = []

      for (const item of occurrence) {
        if (segments[segments.length - 1]?.slotIndex !== item.slotIndex)
          segments.push({ slotIndex: item.slotIndex })
      }

      const aligned = segments.every((segment) => {
        const segmentGlyphs = occurrence
          .filter(item => item.slotIndex === segment.slotIndex)
          .map(item => item.glyph)
          .join('')
        const fill = fills[segment.slotIndex]

        return Boolean(fill?.lexeme && fill.lexeme.form === segmentGlyphs)
      })

      if (!aligned)
        continue

      const firstLexeme = fills[segments[0]!.slotIndex]!.lexeme!
      const secondLexeme = fills[segments[1]!.slotIndex]!.lexeme!
      const agentFrame = lexeme.frame?.roles.agent
      const agentAllowed = !agentFrame
        || !agentLexeme
        || matchesQuery(agentLexeme, agentFrame)
      const licensed = hasFixedMarker
        && agentAllowed
        && Boolean(firstLexeme.senses?.some(sense => !sense.bySubject && matchesQuery(secondLexeme, sense.when)))

      if (!licensed)
        invalidate(fills[first.slotIndex]!, `Слово «${form}» должно целиком помещаться в одном слоте.`)
    }
  }
}

function evaluateFills(fills: SlotFill[], formula: SpellFormulaDefinition, overflowError: string | null): SentenceParse {
  for (let index = 0; index < fills.length; index++) {
    applyBindings(fills, index, formula)
    applyDistinctness(fills, index)
  }

  const diagnostics = fills.map((fill, index) =>
    makeDiagnostic(
      formula,
      index,
      fill.character?.id ?? null,
      fill.valid,
      fill.message,
    ))

  const firstInvalid = fills.findIndex(fill => !fill.valid)
  const firstError = overflowError ?? (firstInvalid >= 0
    ? (fills[firstInvalid]!.message ?? 'Порядок иероглифов противоречит формуле.')
    : null)

  const realized = realizeSentence(fills)
  const gloss = glossSentence(formula, fills)
  const validFilled = fills.filter(fill => fill.character && fill.valid).length
  const fixedMatched = fills.filter(fill => fill.slot.fixedForm && fill.valid).length
  const invalidFilled = fills.filter(fill => fill.character && !fill.valid).length
  const emptyRequired = fills.filter(fill => !fill.character && !fill.slot.optional).length
  const valid = !overflowError && fills.every(fill => fill.valid)

  return {
    formula,
    fills,
    text: realized.text,
    pinyin: realized.pinyin,
    translation: gloss.translation,
    translationSource: 'construction',
    valid,
    diagnostics,
    firstError,
    score: (valid ? 1000 : 0) + validFilled * 4 + fixedMatched * 2 - invalidFilled * 3 - emptyRequired - (overflowError ? 10 : 0),
    degradedGloss: gloss.degraded,
    overflow: Boolean(overflowError),
  }
}

function evaluateWithWidths(
  cells: readonly (CharacterData | null)[],
  formula: SpellFormulaDefinition,
  widths: readonly number[],
  stencil = false,
): SentenceParse {
  let cursor = 0
  const fills = widths.map((width, index) => {
    let chunk = cells.slice(cursor, cursor + width)

    cursor += width

    if (stencil)
      chunk = chunk.slice(0, chunk.findLastIndex(Boolean) + 1)

    return resolveFill(formula, index, chunk)
  })
  const overflow = cells.length > cursor
    ? `Для формулы «${formula.title}» нужно не больше ${cursor} знаков (сейчас ${cells.length}).`
    : null

  invalidateSplitWords(
    formula,
    cells,
    widths,
    fills,
  )

  return evaluateFills(fills, formula, overflow)
}

/** У трафарета клетки закреплены за гнёздами, включая пустую вторую клетку слова. */
export function evaluateStencil(cells: readonly (CharacterData | null)[], formula: SpellFormulaDefinition): SentenceParse {
  return evaluateWithWidths(
    cells,
    formula,
    formula.slots.map(slotMaxWidth),
    true,
  )
}

/**
 * Разбор последовательности клеток против конструкции. Если слот допускает
 * несколько ширин (今 / 今天), перебираются все варианты и выбирается лучший.
 */
export function evaluateFormula(cells: readonly (CharacterData | null)[], formula: SpellFormulaDefinition): SentenceParse {
  const parses = widthCombinations(formula)
    .map(widths => evaluateWithWidths(cells, formula, widths))
    .sort((left, right) => right.score - left.score)

  return parses[0]!
}

/** Насколько слот сужает выбор слова: точные знаки и явные списки важнее общих запросов. */
function slotSpecificity(slot: SpellFormulaDefinition['slots'][number]): number {
  if (slot.fixedForm)
    return 4

  let weight = 0

  if (slot.query?.lexemeIds?.length)
    weight += 3

  if (slot.query?.forms?.length)
    weight += 2

  if (slot.query?.requiresGloss?.length)
    weight += 1

  if (slot.query?.excludeSem?.length)
    weight += 1

  return weight
}

function formulaSpecificity(formula: SpellFormulaDefinition): number {
  return formula.slots.reduce((sum, slot) => sum + slotSpecificity(slot), 0)
}

function formulaWidthBudget(formula: SpellFormulaDefinition): number {
  return formula.slots.reduce((sum, slot) => sum + slotMaxWidth(slot), 0)
}

/**
 * При равном счёте выбирает более узкую конструкцию: сначала по числу
 * ограниченных слотов, затем по суммарной ширине гнёзд. Порядок каталога
 * не должен решать, какая формула победит в свободном разборе.
 */
function compareParses(left: SentenceParse, right: SentenceParse): number {
  if (right.score !== left.score)
    return right.score - left.score

  const specificity = formulaSpecificity(right.formula) - formulaSpecificity(left.formula)

  if (specificity !== 0)
    return specificity

  const widthBudget = formulaWidthBudget(left.formula) - formulaWidthBudget(right.formula)

  if (widthBudget !== 0)
    return widthBudget

  return left.formula.id.localeCompare(right.formula.id)
}

/** Все разборы, отсортированные от самого точного. */
export function parseFormulaSet(cells: readonly (CharacterData | null)[], formulas: readonly SpellFormulaDefinition[]): SentenceParse[] {
  return formulas
    .map(formula => evaluateFormula(cells, formula))
    .sort(compareParses)
}

/** Лучший разбор: сначала валидный, иначе самый близкий к валидному. */
export function pickBestParse(parses: readonly SentenceParse[]): SentenceParse | null {
  return parses.find(parse => parse.valid) ?? parses[0] ?? null
}

/** Лексема, которая стоит в слоте с данной ролью. */
export function lexemeInRole(parse: SentenceParse, role: string): LexemeData | null {
  return parse.fills.find(fill => fill.slot.role === role)?.lexeme ?? null
}
