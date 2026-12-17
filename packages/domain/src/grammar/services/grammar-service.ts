import type { CharacterData } from '@dao-of-ink/data'
import type {
  AmuletSlotDiagnostic,
  AmuletValidationOptions,
  AmuletValidationResult,
  CraftedAmulet,
  SpellFormulaDefinition,
  SpellFormulaId,
} from '../entities/amulet'
import { allCharacters } from '@dao-of-ink/data/characters'
import { constructions as SPELL_FORMULAS } from '@dao-of-ink/data/grammar'
import { customers } from '@dao-of-ink/data/shop'
import { evaluateFormula, evaluateStencil, parseFormulaSet, slotMaxWidth } from './parser'
import { roughGloss } from './realizer'

export { SPELL_FORMULAS }

export const MAX_AMULET_SLOTS = Math.max(...SPELL_FORMULAS.map(formula =>
  formula.slots.reduce((sum, slot) => sum + slotMaxWidth(slot), 0)))

const defaultCharactersById = new Map(allCharacters.map(character => [character.id, character]))
const studyReadings = new Map(customers.flatMap(({ studyLine, requestKind }) =>
  studyLine && requestKind === 'amulet' ? [[studyLine.target, studyLine] as const] : []))
const formulaReadings = new Map(SPELL_FORMULAS.map(formula => [formula.exampleChinese, formula]))

export function getSpellFormulaById(id: string): SpellFormulaDefinition | undefined {
  return SPELL_FORMULAS.find(formula => formula.id === id)
}

function estimateAmuletCopperValue(formula: SpellFormulaDefinition, characters: readonly CharacterData[], withoutStencil: boolean): number {
  const tierBonus = characters.reduce((sum, character) => sum + character.tier * 4, 0)
  const value = Math.round((formula.baseValueCopper + tierBonus) * 1.25)

  return withoutStencil ? value * 2 : value
}

export function getCraftedAmuletCopperValue(amulet: CraftedAmulet, catalog: ReadonlyMap<string, CharacterData> = defaultCharactersById): number {
  const formula = getSpellFormulaById(amulet.formulaId)
  const characters = amulet.characterIds.map(id => catalog.get(id))

  if (!formula || !characters.every(character => character !== undefined))
    return amulet.baseValueCopper

  return estimateAmuletCopperValue(formula, characters, amulet.withoutStencil)
}

interface Reading {
  pinyin: string
  translation: string
  source: 'study' | 'formula'
}

function readingFor(text: string): Reading | undefined {
  const study = studyReadings.get(text)

  if (study)
    return { pinyin: study.pinyin, translation: study.translation, source: 'study' }

  const formula = formulaReadings.get(text)

  if (formula)
    return { pinyin: formula.examplePinyin, translation: formula.exampleTranslation, source: 'formula' }

  return undefined
}

function genericDiagnostics(positions: readonly (CharacterData | null)[]): AmuletSlotDiagnostic[] {
  return positions.map((character, index) => ({
    slotIndex: index,
    expectedLabel: `Слот ${index + 1}`,
    characterId: character?.id ?? null,
    valid: false,
    message: null,
  }))
}

/** Проверяет раскладку и применяет бонус ×2 для сборки по памяти. */
export function validateAmuletSentence(
  characterIds: readonly string[],
  selectedFormulaId: SpellFormulaId | null,
  catalog: readonly CharacterData[] = allCharacters,
  knownFormulaIds?: readonly string[],
  options?: AmuletValidationOptions,
): AmuletValidationResult {
  return validateAmuletLayout(
    characterIds,
    selectedFormulaId,
    catalog,
    knownFormulaIds,
    options,
  )
}

function validateAmuletLayoutInternal(
  characterIds: readonly (string | null)[],
  selectedFormulaId: SpellFormulaId | null,
  catalog: readonly CharacterData[] = allCharacters,
  knownFormulaIds?: readonly string[],
  options?: AmuletValidationOptions,
): AmuletValidationResult {
  const catalogById = catalog === allCharacters
    ? defaultCharactersById
    : new Map(catalog.map(character => [character.id, character]))
  const last = characterIds.findLastIndex(id => id !== null)
  const positions = characterIds.slice(0, last + 1).map(id => id === null ? null : catalogById.get(id) ?? null)
  const resolved = positions.filter((item): item is CharacterData => item !== null)

  const text = resolved.map(character => character.char).join('')
  const reading = readingFor(text)
  const fallbackPinyin = resolved.map(character => character.pinyin).join(' ')
  const fallbackTranslation = resolved.map(character => character.translation).join(' · ')
  const withoutStencil = selectedFormulaId === null
  const allowedFormulas = knownFormulaIds === undefined
    ? SPELL_FORMULAS
    : SPELL_FORMULAS.filter(formula => knownFormulaIds.includes(formula.id))
  const selectedFormula = allowedFormulas.find(formula => formula.id === selectedFormulaId)

  if (characterIds.some((id, index) => id !== null && !positions[index])) {
    return {
      valid: false,
      matchedFormula: null,
      withoutStencil,
      slotDiagnostics: [],
      sageFeedback: 'На свитке есть неизвестная табличка.',
      estimatedCopperValue: 0,
      text,
      pinyin: reading?.pinyin ?? fallbackPinyin,
      translation: reading?.translation ?? fallbackTranslation,
      translationSource: reading ? reading.source : 'rough',
    }
  }

  if (resolved.length === 0) {
    const formula = selectedFormula ?? null

    return {
      valid: false,
      matchedFormula: formula,
      withoutStencil,
      slotDiagnostics: formula
        ? formula.slots.map(slot => ({
            slotIndex: slot.index,
            expectedLabel: slot.label,
            characterId: null,
            valid: Boolean(slot.optional),
            message: null,
          }))
        : [],
      sageFeedback: withoutStencil
        ? `Выложите от 3 до ${MAX_AMULET_SLOTS} табличек по памяти. Верная формула удвоит цену амулета (×2).`
        : formula
          ? `Выложите таблички в гнёзда трафарета «${formula.title}».`
          : 'Этот трафарет ещё не изучен.',
      estimatedCopperValue: 0,
      text,
      pinyin: reading?.pinyin ?? fallbackPinyin,
      translation: reading?.translation ?? fallbackTranslation,
      translationSource: reading ? reading.source : 'rough',
    }
  }

  if (selectedFormulaId) {
    const formula = selectedFormula

    if (!formula) {
      return {
        valid: false,
        matchedFormula: null,
        withoutStencil: false,
        slotDiagnostics: [],
        sageFeedback: 'Неизвестный чертёж формулы.',
        estimatedCopperValue: 0,
        text,
        pinyin: reading?.pinyin ?? fallbackPinyin,
        translation: reading?.translation ?? fallbackTranslation,
        translationSource: reading ? reading.source : 'rough',
      }
    }

    const parse = options?.layout === 'stencil' ? evaluateStencil(positions, formula) : evaluateFormula(positions, formula)
    const translation = parse.valid
      ? (reading?.translation ?? parse.translation)
      : (roughGloss(parse.fills) || fallbackTranslation)
    const translationSource = parse.valid
      ? (reading ? reading.source : parse.degradedGloss ? 'rough' : 'construction')
      : 'rough'

    return {
      valid: parse.valid,
      matchedFormula: formula,
      withoutStencil: false,
      slotDiagnostics: parse.diagnostics,
      sageFeedback: parse.valid
        ? `Гармония достигнута! Свиток «${text}» соответствует формуле «${formula.title}» и готов к печати.`
        : parse.firstError ?? 'Порядок иероглифов противоречит формуле.',
      estimatedCopperValue: parse.valid ? estimateAmuletCopperValue(formula, resolved, false) : 0,
      text,
      pinyin: reading?.pinyin ?? parse.pinyin,
      translation,
      translationSource,
    }
  }

  // Режим «Без трафарета»: ищем самый точный разбор среди изученных формул.
  const parses = parseFormulaSet(positions, allowedFormulas)
  const best = parses.find(parse => parse.valid) ?? parses[0] ?? null

  if (best?.valid) {
    return {
      valid: true,
      matchedFormula: best.formula,
      withoutStencil: true,
      slotDiagnostics: best.diagnostics,
      sageFeedback: `Мастерство без трафарета! Фраза «${text}» верно воплощает «${best.formula.title}» — стоимость удвоена (×2)!`,
      estimatedCopperValue: estimateAmuletCopperValue(best.formula, resolved, true),
      text,
      pinyin: reading?.pinyin ?? best.pinyin,
      translation: reading?.translation ?? best.translation,
      translationSource: reading ? reading.source : best.degradedGloss ? 'rough' : 'construction',
    }
  }

  const hasSpecificError = Boolean(best
    && !best.overflow
    && best.fills.some(fill => fill.character && fill.valid))
  let bestFeedback = hasSpecificError
    ? (best!.firstError ?? 'Фраза не соответствует ни одной из изученных формул.')
    : 'Фраза не соответствует ни одной из изученных формул.'

  if (allowedFormulas.length === 0)
    bestFeedback = 'Изучите хотя бы одну формулу для сборки по памяти.'
  else if (resolved.length < 3)
    bestFeedback = 'Для амулета нужно минимум 3 знака.'

  const translation = reading?.translation
    ?? (best ? roughGloss(best.fills) || fallbackTranslation : fallbackTranslation)

  return {
    valid: false,
    matchedFormula: null,
    withoutStencil: true,
    slotDiagnostics: best?.diagnostics ?? genericDiagnostics(positions),
    sageFeedback: bestFeedback,
    estimatedCopperValue: 0,
    text,
    pinyin: reading?.pinyin ?? best?.pinyin ?? fallbackPinyin,
    translation,
    translationSource: reading ? reading.source : 'rough',
  }
}

function applyMode(result: AmuletValidationResult, offLesson: boolean): AmuletValidationResult {
  if (!offLesson)
    return { ...result, offLesson: false }

  return {
    ...result,
    offLesson: true,
    estimatedCopperValue: 0,
    sageFeedback: result.valid
      ? 'Фраза собрана верно — вне урока. Награда не начисляется.'
      : result.sageFeedback,
  }
}

export function validateAmuletLayout(
  characterIds: readonly (string | null)[],
  selectedFormulaId: SpellFormulaId | null,
  catalog: readonly CharacterData[] = allCharacters,
  knownFormulaIds?: readonly string[],
  options?: AmuletValidationOptions,
): AmuletValidationResult {
  return applyMode(validateAmuletLayoutInternal(
    characterIds,
    selectedFormulaId,
    catalog,
    knownFormulaIds,
    options,
  ), options?.mode === 'free')
}

export function createCraftedAmulet(
  validation: AmuletValidationResult,
  characterIds: readonly string[],
  currentDay: number,
  uniqueId: string,
): CraftedAmulet | null {
  if (!validation.valid || !validation.matchedFormula || validation.offLesson)
    return null

  return {
    id: uniqueId,
    formulaId: validation.matchedFormula.id,
    formulaTitle: validation.matchedFormula.title,
    characterIds: [...characterIds],
    text: validation.text,
    pinyin: validation.pinyin,
    translation: validation.translation,
    withoutStencil: validation.withoutStencil,
    baseValueCopper: validation.estimatedCopperValue,
    createdAtDay: Math.max(1, Math.floor(currentDay)),
  }
}
