import type { SpellFormulaId } from '../entities/amulet'
import { constructionLessons } from '@dao-of-ink/data/book'
import { allCharacters } from '@dao-of-ink/data/characters'
import { lexicon, practiceSentences } from '@dao-of-ink/data/grammar'
import { COLLOCATION_BANK, customers, SCRAMBLED_AMULET_TEMPLATES } from '@dao-of-ink/data/shop'
import { getSpellFormulaById, SPELL_FORMULAS, validateAmuletSentence } from './grammar-service'
import { evaluateFormula } from './parser'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const byId = new Map(allCharacters.map(character => [character.id, character]))

export interface LessonAuditRow {
  id: string
  text: string
  formula: string
  valid: boolean
  freehand: boolean
  freehandFormula: string | null
}

export interface FormulaCoverageRow {
  formula: string
  orders: number
  scrambled: number
  practice: number
  playableExamples: number
}

export interface GrammarAuditReport {
  formulas: number
  lexemes: number
  lessons: LessonAuditRow[]
  referenceExamples: number
  /** Лексемы, которые встречаются в уроках или примерах формул. */
  lessonLexemes: string[]
  /** Лексемы, которые не встретились в проверенных уроках и примерах. */
  practiceLexemes: string[]
  coverage: FormulaCoverageRow[]
  totals: {
    collocations: number
    customers: number
    thematicOrders: number
    scrambled: number
    practiceSentences: number
  }
  errors: string[]
}

function ids(text: string): string[] | null {
  const result: string[] = []

  for (const glyph of text) {
    const character = byGlyph.get(glyph)

    if (!character)
      return null

    result.push(character.id)
  }

  return result
}

const PLACEHOLDER = /\{([a-z0-9-]+):([a-zA-Z]+)(\?)?(?::agr\(([a-z0-9-]+)\))?\}/g

function templateRoles(gloss: string): string[] {
  return [...gloss.matchAll(PLACEHOLDER)].map(match => match[1]!).filter(Boolean)
}

/** Проверяет данные грамматики и возвращает отчёт для CI/ручного просмотра. */
export function auditGrammar(): GrammarAuditReport {
  const errors: string[] = []
  const usedLexemes = new Set<string>()
  const lessons: LessonAuditRow[] = []
  let referenceExamples = 0

  for (const formula of SPELL_FORMULAS) {
    for (const example of constructionLessons[formula.id].examples) {
      if (example.referenceOnly) {
        referenceExamples++
        const text = example.chinese.replace(/[，。！？、,.!?\s]/g, '')

        if (!ids(text))
          errors.push(`${formula.id}: неизвестный знак в справочном примере «${text}»`)

        continue
      }

      const text = example.chinese.replace(/[，。！？、,.!?\s]/g, '')
      const characterIds = ids(text)

      if (!characterIds) {
        errors.push(`${formula.id}: неизвестный знак в учебном примере «${text}»`)
        continue
      }

      const stencil = validateAmuletSentence(characterIds, formula.id)
      const freehand = validateAmuletSentence(characterIds, null)

      if (!stencil.valid || !freehand.valid)
        errors.push(`${formula.id}: игровой пример «${text}» не проходит проверку`)

      for (const fill of evaluateFormula(characterIds.map(id => byId.get(id)!), formula).fills) {
        if (fill.lexeme)
          usedLexemes.add(fill.lexeme.id)
      }

      lessons.push({
        id: `book:${formula.id}:${text}`,
        text,
        formula: formula.id,
        valid: stencil.valid,
        freehand: freehand.valid,
        freehandFormula: freehand.matchedFormula?.id ?? null,
      })
    }
  }

  for (const formula of SPELL_FORMULAS) {
    const roles = new Set(formula.slots.map(slot => slot.role))

    for (const role of templateRoles(formula.gloss)) {
      if (!roles.has(role))
        errors.push(`${formula.id}: в шаблоне глоссы роль «${role}» отсутствует в слотах`)
    }

    const characterIds = ids(formula.exampleChinese)

    if (!characterIds) {
      errors.push(`${formula.id}: в примере есть знак вне каталога`)
      continue
    }

    const result = validateAmuletSentence(characterIds, formula.id)

    if (!result.valid)
      errors.push(`${formula.id}: пример «${formula.exampleChinese}» не проходит проверку — ${result.sageFeedback}`)

    const parse = evaluateFormula(characterIds.map(id => byId.get(id) ?? null), formula)

    for (const fill of parse.fills) {
      if (fill.lexeme)
        usedLexemes.add(fill.lexeme.id)
    }
  }

  for (const customer of customers) {
    if (!customer.studyLine || customer.requestKind !== 'amulet' || !customer.requiredFormulaId)
      continue

    const characterIds = ids(customer.studyLine.target)

    if (!characterIds) {
      errors.push(`${customer.id}: в строке урока есть знак вне каталога`)
      continue
    }

    const stencil = validateAmuletSentence(characterIds, customer.requiredFormulaId as SpellFormulaId)
    const freehand = validateAmuletSentence(characterIds, null)
    const formula = getSpellFormulaById(customer.requiredFormulaId)

    if (!stencil.valid)
      errors.push(`${customer.id}: «${customer.studyLine.target}» не проходит по формуле ${customer.requiredFormulaId}`)

    if (!freehand.valid)
      errors.push(`${customer.id}: «${customer.studyLine.target}» не разбирается без трафарета`)

    if (!formula)
      errors.push(`${customer.id}: неизвестная формула ${customer.requiredFormulaId}`)

    const parse = formula
      ? evaluateFormula(characterIds.map(id => byId.get(id) ?? null), formula)
      : null

    for (const fill of parse?.fills ?? []) {
      if (fill.lexeme)
        usedLexemes.add(fill.lexeme.id)
    }

    lessons.push({
      id: customer.id,
      text: customer.studyLine.target,
      formula: customer.requiredFormulaId,
      valid: stencil.valid,
      freehand: freehand.valid,
      freehandFormula: freehand.matchedFormula?.id ?? null,
    })
  }

  for (const lexeme of lexicon) {
    if (!lexeme.gloss.lemma)
      errors.push(`${lexeme.id}: пустая лемма`)
  }

  for (const character of allCharacters) {
    if (!character.etymology.trim())
      errors.push(`${character.id} (${character.char}): отсутствует этимология`)
  }

  const MIN_ORDERS = 5
  const MIN_SCRAMBLED = 6
  const MIN_PRACTICE = 8
  const MIN_PLAYABLE = 8
  const coverage = SPELL_FORMULAS.map((formula): FormulaCoverageRow => {
    const orders = customers.filter(customer => customer.phraseRequest && customer.requiredFormulaId === formula.id).length
    const scrambled = SCRAMBLED_AMULET_TEMPLATES.filter(template => template.formulaId === formula.id).length
    const practice = practiceSentences.filter(sentence => sentence.formulaId === formula.id).length
    const playableExamples = constructionLessons[formula.id].examples.filter(example => !example.referenceOnly).length

    if (orders < MIN_ORDERS)
      errors.push(`${formula.id}: смысловых заказов ${orders}, минимум ${MIN_ORDERS}`)

    if (scrambled < MIN_SCRAMBLED)
      errors.push(`${formula.id}: перепутанных амулетов ${scrambled}, минимум ${MIN_SCRAMBLED}`)

    if (practice < MIN_PRACTICE)
      errors.push(`${formula.id}: практических предложений ${practice}, минимум ${MIN_PRACTICE}`)

    if (playableExamples < MIN_PLAYABLE)
      errors.push(`${formula.id}: игровых примеров ${playableExamples}, минимум ${MIN_PLAYABLE}`)

    return {
      formula: formula.id,
      orders,
      scrambled,
      practice,
      playableExamples,
    }
  })
  const thematicOrders = customers.filter(customer => customer.phraseRequest).length
  const totals = {
    collocations: COLLOCATION_BANK.length,
    customers: customers.length,
    thematicOrders,
    scrambled: SCRAMBLED_AMULET_TEMPLATES.length,
    practiceSentences: practiceSentences.length,
  }

  if (lexicon.length < 1850)
    errors.push(`Лексикон: ${lexicon.length} записей, минимум 1850`)

  if (COLLOCATION_BANK.length < 1800)
    errors.push(`Словосочетания: ${COLLOCATION_BANK.length}, минимум 1800`)

  if (customers.length < 700)
    errors.push(`Покупатели и заказы: ${customers.length}, минимум 700`)

  if (thematicOrders < 280)
    errors.push(`Смысловые заказы: ${thematicOrders}, минимум 280`)

  return {
    formulas: SPELL_FORMULAS.length,
    lexemes: lexicon.length,
    lessons,
    referenceExamples,
    lessonLexemes: lexicon.filter(lexeme => usedLexemes.has(lexeme.id)).map(lexeme => lexeme.id),
    practiceLexemes: lexicon.filter(lexeme => !usedLexemes.has(lexeme.id)).map(lexeme => lexeme.id),
    coverage,
    totals,
    errors,
  }
}
