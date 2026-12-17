import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters, COLLOCATION_BANK, constructionLessons, curatedDictionaryNotes, customers, dictionaryNotes, lexicon, merchantOffers, practiceSentences, SCRAMBLED_AMULET_TEMPLATES, VISUAL_LOOKALIKE_PAIRS } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { auditGrammar } from './grammar-audit'
import { getSpellFormulaById, MAX_AMULET_SLOTS, SPELL_FORMULAS, validateAmuletSentence } from './grammar-service'
import { canBuildRequestedPhrase } from './phrase-request'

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
  'stationery',
  'craft',
  'utensil',
  'clothing',
  'animal',
  'plant',
  'transport',
  'family',
  'education',
  'market',
  'home',
  'landscape',
  'travel',
  'fruit',
  'drinkware',
  'meal',
  'profession',
  'weather-view',
  'health',
  'art',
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

  it('keeps all customer IDs unique and thematic requests solvable', () => {
    expect(new Set(customers.map(customer => customer.id)).size).toBe(customers.length)

    const knownIds = allCharacters.map(character => character.id)
    const thematicOrders = customers.filter(customer => customer.phraseRequest)

    expect(thematicOrders.length).toBeGreaterThanOrEqual(200)
    expect(new Set(thematicOrders.map(order => order.requiredFormulaId)).size).toBe(SPELL_FORMULAS.length)

    for (const customer of thematicOrders) {
      const formula = getSpellFormulaById(customer.requiredFormulaId!)!

      expect(canBuildRequestedPhrase(customer.phraseRequest!, formula, knownIds), customer.id).toBe(true)

      // Resident orders carry the signs of one valid example, not an exact required sentence.
      if (customer.id.startsWith('NPC-theme-'))
        expect(canBuildRequestedPhrase(customer.phraseRequest!, formula, customer.requiredCharacterIds!), customer.id).toBe(true)
    }
  })

  it('links each formula to one merchant offer and a lesson', () => {
    expect(new Set(merchantOffers.map(offer => offer.id)).size).toBe(merchantOffers.length)

    for (const formula of SPELL_FORMULAS) {
      const offers = merchantOffers.filter(offer => offer.formulaId === formula.id)

      expect(offers, formula.id).toHaveLength(1)
      expect(offers[0]?.priceCopper, formula.id).toBe(formula.priceCopper)
      expect(offers[0]?.minReputation, formula.id).toBe(formula.minReputation)
      expect(constructionLessons[formula.id].examples.length, formula.id).toBeGreaterThan(0)
    }
  })

  it('keeps collocations and lookalike pairs unique and addressable', () => {
    expect(COLLOCATION_BANK.length).toBeGreaterThanOrEqual(1500)
    expect(VISUAL_LOOKALIKE_PAIRS.length).toBeGreaterThanOrEqual(900)
    expect(new Set(COLLOCATION_BANK.map(entry => entry.word)).size).toBe(COLLOCATION_BANK.length)
    expect(new Set(VISUAL_LOOKALIKE_PAIRS.map(pair => `${pair.authenticChar}:${pair.fakeChar}`)).size).toBe(VISUAL_LOOKALIKE_PAIRS.length)

    for (const entry of COLLOCATION_BANK) {
      expect([...entry.word]).toHaveLength(2)
      expect([...entry.word].every(glyph => byGlyph.has(glyph)), entry.word).toBe(true)
      expect(entry.pinyin.length).toBeGreaterThan(0)
      expect(entry.pinyin.match(/[1-5]/g)?.length, entry.word).toBe(2)
      expect(entry.translation.length).toBeGreaterThan(0)
    }

    for (const pair of VISUAL_LOOKALIKE_PAIRS) {
      expect(pair.authenticChar).not.toBe(pair.fakeChar)
      expect(byGlyph.has(pair.authenticChar) && byGlyph.has(pair.fakeChar), pair.hint).toBe(true)
      expect(pair.hint.length).toBeGreaterThan(0)
    }
  })

  it('checks individual dictionary examples against the catalog and their pinyin', () => {
    expect(Object.keys(curatedDictionaryNotes).length).toBeGreaterThanOrEqual(650)

    const earlyGlyphs = new Set(allCharacters
      .filter(character => character.hskLevel && character.hskLevel <= 3)
      .map(character => character.char))

    for (const glyph of earlyGlyphs)
      expect(curatedDictionaryNotes[glyph], glyph).toBeDefined()

    for (const [glyph, note] of Object.entries(dictionaryNotes)) {
      expect(byGlyph.has(glyph), glyph).toBe(true)

      for (const example of note?.examples ?? []) {
        const characters: string[] = example.chinese.match(/\p{Script=Han}/gu) ?? []
        expect(characters.includes(glyph), example.chinese).toBe(true)
        expect(characters.every(character => byGlyph.has(character)), example.chinese).toBe(true)
        expect(example.pinyin.match(/[1-5]/g)?.length, example.chinese).toBe(characters.length)
      }
    }
  })

  it('keeps readings consistent between dictionary notes and phrase catalogs', () => {
    const normalize = (value: string) => value.replace(/\s+/g, '')
    const knownReadings = new Map<string, Set<string>>()

    for (const lexeme of lexicon) {
      const readings = knownReadings.get(lexeme.form) ?? new Set<string>()
      readings.add(normalize(lexeme.pinyin))
      knownReadings.set(lexeme.form, readings)
    }

    for (const entry of COLLOCATION_BANK) {
      const readings = knownReadings.get(entry.word) ?? new Set<string>()
      readings.add(normalize(entry.pinyin))
      knownReadings.set(entry.word, readings)
    }

    let checked = 0

    for (const [glyph, note] of Object.entries(curatedDictionaryNotes)) {
      for (const example of note?.examples ?? []) {
        const readings = knownReadings.get(example.chinese)

        if (!readings)
          continue

        checked += 1
        expect(readings.has(normalize(example.pinyin)), `${glyph}: ${example.chinese} — ${example.pinyin}`).toBe(true)
      }
    }

    expect(checked).toBeGreaterThan(100)
  })

  it('keeps every playable example valid and distinct within its construction', () => {
    expect(practiceSentences.length).toBeGreaterThanOrEqual(250)
    const keys = new Set<string>()

    for (const sentence of practiceSentences) {
      const key = `${sentence.formulaId}:${sentence.chinese}`
      expect(keys.has(key), key).toBe(false)
      keys.add(key)
      expect(sentence.pinyin.match(/[1-5]/g)?.length, key).toBe([...sentence.chinese].length)
      expect(validateAmuletSentence(ids(sentence.chinese), sentence.formulaId).valid, key).toBe(true)
    }

    for (const formula of SPELL_FORMULAS) {
      const lesson = constructionLessons[formula.id]
      const playable = lesson.examples.filter(example => !example.referenceOnly)
      expect(playable.length, formula.id).toBeGreaterThanOrEqual(6)

      for (const example of lesson.examples) {
        const characters: string[] = example.chinese.match(/\p{Script=Han}/gu) ?? []
        expect(example.pinyin.match(/[1-5]/g)?.length, `${formula.id}: ${example.chinese}`).toBe(characters.length)

        const stencil = validateAmuletSentence(ids(characters.join('')), formula.id)
        expect(stencil.valid, `${formula.id}: ${example.chinese}`).toBe(!example.referenceOnly)
      }
    }
  })

  it('checks the original and swapped order of every counterfeit amulet', () => {
    expect(SCRAMBLED_AMULET_TEMPLATES.length).toBeGreaterThanOrEqual(150)
    expect(new Set(SCRAMBLED_AMULET_TEMPLATES.map(template => template.id)).size).toBe(SCRAMBLED_AMULET_TEMPLATES.length)
    expect(new Set(SCRAMBLED_AMULET_TEMPLATES.map(template => template.correctChars.join(''))).size).toBe(SCRAMBLED_AMULET_TEMPLATES.length)

    for (const template of SCRAMBLED_AMULET_TEMPLATES) {
      const [a, b] = template.swapIndices
      expect(a).toBeLessThan(b)
      expect(a).toBeGreaterThanOrEqual(0)
      expect(b).toBeLessThan(template.correctChars.length)
      const repaired = [...template.scrambledChars]
      const previous = repaired[a]!
      repaired[a] = repaired[b]!
      repaired[b] = previous
      expect(repaired, template.id).toEqual([...template.correctChars])
      expect(validateAmuletSentence(ids(repaired.join('')), template.formulaId ?? null).valid, template.id).toBe(true)
      expect(validateAmuletSentence(ids(template.scrambledChars.join('')), null).valid, template.id).toBe(false)
    }
  })

  it('keeps every construction self-consistent', () => {
    const idsSeen = new Set<string>()

    expect(SPELL_FORMULAS.length).toBeGreaterThanOrEqual(45)
    expect(SPELL_FORMULAS.filter(formula => formula.kind === 'base').length).toBeGreaterThanOrEqual(21)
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
