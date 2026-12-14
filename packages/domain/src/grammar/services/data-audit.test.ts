import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters, customers, lexicon } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { auditGrammar } from './grammar-audit'
import { getSpellFormulaById, MAX_AMULET_SLOTS, SPELL_FORMULAS, validateAmuletSentence } from './grammar-service'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const byId = new Map(allCharacters.map(character => [character.id, character]))

const KNOWN_POS = new Set([
  'adjective',
  'adverb',
  'conjunction',
  'interjection',
  'measure',
  'modal_verb',
  'noun',
  'numeral',
  'onomatopoeia',
  'particle',
  'preposition',
  'pronoun',
  'time_word',
  'verb',
])

const KNOWN_SEM = new Set([
  'ageable',
  'food',
  'liquid',
  'water',
  'tea',
  'motion',
  'negation',
  'person',
  'place',
  'precipitation',
  'readable',
  'sized',
  'tall',
  'temperature',
  'thing',
  'time',
  'visual',
  'weather',
])

function ids(text: string): string[] {
  return [...text].map((glyph) => {
    const character = byGlyph.get(glyph)

    if (!character)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return character.id
  })
}

function amuletCustomers() {
  return customers.filter(customer =>
    customer.studyLine
    && customer.requestKind === 'amulet'
    && customer.requiredFormulaId)
}

describe('Grammar data audit', () => {
  it('describes semantic phrase orders with real formulas and roles', () => {
    const orders = customers.filter(customer => customer.phraseRequest)

    expect(orders.length).toBeGreaterThanOrEqual(3)

    for (const order of orders) {
      const formula = getSpellFormulaById(order.requiredFormulaId as SpellFormulaId)

      expect(formula, order.id).toBeDefined()
      expect(order.requiredCharacterIds?.length ?? 0, order.id).toBeGreaterThan(0)

      for (const sem of order.phraseRequest?.sem ?? [])
        expect(KNOWN_SEM.has(sem), `${order.id}: ${sem}`).toBe(true)

      for (const role of order.phraseRequest?.roles ?? [])
        expect(formula!.slots.some(slot => slot.role === role), `${order.id}: ${role}`).toBe(true)
    }
  })

  it('keeps every construction self-consistent', () => {
    const idsSeen = new Set<string>()

    expect(SPELL_FORMULAS.length).toBe(17)
    expect(SPELL_FORMULAS.filter(formula => formula.kind === 'base')).toHaveLength(8)
    expect(SPELL_FORMULAS.filter(formula => formula.kind === 'campaign')).toHaveLength(9)
    expect(MAX_AMULET_SLOTS).toBe(9)

    for (const formula of SPELL_FORMULAS) {
      expect(idsSeen.has(formula.id)).toBe(false)
      idsSeen.add(formula.id)

      expect(formula.gloss.length).toBeGreaterThan(0)
      expect(formula.exampleChinese.length).toBeGreaterThan(0)
      expect(formula.chapter === null || Number.isInteger(formula.chapter)).toBe(true)
      expect(['base', 'campaign']).toContain(formula.kind)

      const roles = new Set<string>()
      const allRoles = new Set(formula.slots.map(slot => slot.role))

      formula.slots.forEach((slot, index) => {
        expect(slot.index).toBe(index)
        expect(slot.role.length).toBeGreaterThan(0)
        expect(roles.has(slot.role)).toBe(false)
        roles.add(slot.role)

        if (slot.fixedForm) {
          expect(slot.query).toBeUndefined()
          expect(byGlyph.has(slot.fixedForm)).toBe(true)
        }
        else {
          expect(Boolean(slot.query)).toBe(true)
        }

        for (const pos of slot.query?.pos ?? [])
          expect(KNOWN_POS.has(pos)).toBe(true)

        for (const sem of slot.query?.sem ?? [])
          expect(KNOWN_SEM.has(sem)).toBe(true)

        for (const bind of slot.bind ? (Array.isArray(slot.bind) ? slot.bind : [slot.bind]) : []) {
          const [targetRole, frameRole] = bind.split('.', 2)
          expect(allRoles.has(targetRole!)).toBe(true)
          expect(frameRole?.length).toBeGreaterThan(0)
        }
      })
    }
  })

  it('validates every formula example with its own formula', () => {
    for (const formula of SPELL_FORMULAS) {
      const result = validateAmuletSentence(ids(formula.exampleChinese), formula.id)

      expect({ formula: formula.id, valid: result.valid }).toEqual({ formula: formula.id, valid: true })
      expect(result.text).toBe(formula.exampleChinese)
      expect(result.translation.replace(/[.!?]+$/, '')).toBe(formula.exampleTranslation.replace(/[.!?]+$/, ''))
    }
  })

  it('validates every curated lesson sentence and its freehand parse', () => {
    const rows = amuletCustomers()

    expect(rows.length).toBeGreaterThan(30)

    for (const customer of rows) {
      const text = customer.studyLine!.target
      const formulaId = customer.requiredFormulaId as SpellFormulaId
      const withStencil = validateAmuletSentence(ids(text), formulaId)
      const freehand = validateAmuletSentence(ids(text), null)

      expect({ id: customer.id, valid: withStencil.valid }).toEqual({ id: customer.id, valid: true })
      expect(withStencil.matchedFormula?.id).toBe(formulaId)
      expect(withStencil.translation).toBe(customer.studyLine!.translation)
      expect(withStencil.translationSource).toBe('study')

      expect({ id: customer.id, valid: freehand.valid }).toEqual({ id: customer.id, valid: true })
      expect({ id: customer.id, formula: freehand.matchedFormula?.id }).toEqual({ id: customer.id, formula: formulaId })
    }
  })

  it('keeps every lexeme addressable by its characters', () => {
    const lexemeIds = new Set<string>()
    const forms = new Set<string>()

    for (const lexeme of lexicon) {
      expect(lexemeIds.has(lexeme.id)).toBe(false)
      lexemeIds.add(lexeme.id)
      expect(forms.has(lexeme.form)).toBe(false)
      forms.add(lexeme.form)

      expect(lexeme.gloss.lemma.length).toBeGreaterThan(0)

      if (lexeme.characters) {
        expect(lexeme.characters.length).toBeGreaterThan(1)
        expect([...lexeme.form]).toHaveLength(lexeme.characters.length)

        lexeme.characters.forEach((id, index) => {
          const character = byId.get(id)
          expect(Boolean(character)).toBe(true)
          expect(character!.char).toBe([...lexeme.form][index])
        })
      }
      else {
        expect([...lexeme.form]).toHaveLength(1)
        expect(byGlyph.has(lexeme.form)).toBe(true)
      }

      for (const pos of lexeme.pos)
        expect(KNOWN_POS.has(pos)).toBe(true)

      for (const sem of lexeme.sem)
        expect(KNOWN_SEM.has(sem)).toBe(true)

      for (const [role, query] of Object.entries(lexeme.frame?.roles ?? {})) {
        expect(role.length).toBeGreaterThan(0)

        for (const sem of query.sem ?? [])
          expect(KNOWN_SEM.has(sem)).toBe(true)

        for (const sem of query.excludeSem ?? [])
          expect(KNOWN_SEM.has(sem)).toBe(true)
      }

      for (const sense of lexeme.senses ?? []) {
        for (const sem of sense.when.sem ?? [])
          expect(KNOWN_SEM.has(sem)).toBe(true)
      }
    }
  })

  it('splits the lexicon into lesson and practice words', () => {
    const report = auditGrammar()

    expect(report.lessonLexemes.length + report.practiceLexemes.length).toBe(report.lexemes)
    expect(report.practiceLexemes.length).toBeGreaterThan(0)
  })

  it('runs the audit without errors', () => {
    const report = auditGrammar()

    expect(report.errors).toEqual([])
    expect(report.lessons.length).toBeGreaterThan(30)
  })

  it('has a gloss template for every construction and no missing formula', () => {
    for (const formula of SPELL_FORMULAS) {
      expect(getSpellFormulaById(formula.id)).toBe(formula)
      expect(formula.gloss).not.toContain('undefined')
    }
  })
})
