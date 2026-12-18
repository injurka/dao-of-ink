import type { CharacterData } from '@dao-of-ink/data'
import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getSpellFormulaById, MAX_AMULET_SLOTS, SPELL_FORMULAS, validateAmuletSentence } from './grammar-service'
import { evaluateFormula } from './parser'
import { buildFormulaGuide } from './phrase-guide'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const cells = (text: string): CharacterData[] => [...text].map(glyph => byGlyph.get(glyph)!)
const ids = (text: string): string[] => cells(text).map(character => character.id)

function parseFreehand(text: string) {
  return validateAmuletSentence(ids(text), null)
}

describe('G03: 也, 太…了 and 还是 constructions', () => {
  it('connects each new construction to a working example and gloss', () => {
    const cases: [SpellFormulaId, string, string][] = [
      ['F-also', '我也喝茶', 'Я тоже пью чай.'],
      ['F-tai-le', '茶太贵了', 'Чай слишком дорогой.'],
      ['F-choice', '你喝茶还是咖啡', 'Ты пьёшь чай или кофе?'],
    ]

    for (const [formulaId, text, translation] of cases) {
      const formula = getSpellFormulaById(formulaId)!

      expect(formula, formulaId).toBeDefined()
      expect(validateAmuletSentence(ids(text), formulaId).valid, formulaId).toBe(true)
      expect(parseFreehand(text).matchedFormula?.id, text).toBe(formulaId)
      expect(parseFreehand(text).translation.replace(/[.!?]+$/, ''), text).toBe(translation.replace(/[.!?]+$/, ''))
      expect(formula.slots.reduce((sum, slot) => sum + (slot.width ?? 1), 0), formulaId).toBeLessThanOrEqual(MAX_AMULET_SLOTS)
    }
  })

  it('inflects new formula translations and keeps word order', () => {
    expect(parseFreehand('你也喝茶').translation).toBe('Ты тоже пьёшь чай.')
    expect(parseFreehand('水太冷了').translation).toBe('Вода слишком холодная.')
    expect(parseFreehand('你吃鱼还是肉').translation).toBe('Ты ешь рыбу или мясо?')
    expect(parseFreehand('妈妈也喝茶').translation).toBe('Мама тоже пьёт чай.')
  })

  it('rejects broken forms of the new constructions', () => {
    const broken: [SpellFormulaId, string][] = [
      ['F-also', '也我喝茶'],
      ['F-also', '我喝也茶'],
      ['F-also', '我也要'],
      ['F-tai-le', '茶贵太了'],
      ['F-tai-le', '太贵了'],
      ['F-tai-le', '茶太贵'],
      ['F-tai-le', '茶太贵了吗'],
      ['F-choice', '你喝茶还是茶'],
      ['F-choice', '你喝茶还咖啡'],
      ['F-choice', '茶还是咖啡'],
      ['F-choice', '你喝茶还是咖啡吗'],
    ]

    for (const [formulaId, text] of broken) {
      const formula = getSpellFormulaById(formulaId)!

      expect(evaluateFormula(cells(text), formula).valid, `${formulaId}: ${text}`).toBe(false)
      expect(validateAmuletSentence(ids(text), formulaId).valid, `${formulaId}: ${text}`).toBe(false)
    }
  })

  it('keeps unadded target constructions reference-only while the covered ones stay playable', () => {
    // A不A and 都 require repeated predicates or plural subjects that the slot model and lexicon do not provide.
    expect(parseFreehand('你喝不喝茶').valid).toBe(false)
    expect(parseFreehand('你去不去').valid).toBe(false)
    expect(parseFreehand('我都喝茶').valid).toBe(false)

    // 虽然…但是 is represented by F-concession only in its compact 但…还… form; the 但是 variant remains reference-only.
    expect(parseFreehand('虽然下雨但是我还去').valid).toBe(false)

    const covered: [string, SpellFormulaId][] = [
      ['你先喝茶再吃饭', 'F-xianzai'],
      ['茶越来越热', 'F-yueyue'],
      ['虽然下雨但我还去', 'F-concession'],
      ['今天我看书', 'F-time'],
      ['我在学校', 'F-location'],
      ['我去学校', 'F-destination'],
      ['从学校到公园', 'F-from-to'],
    ]

    for (const [text, formulaId] of covered)
      expect(parseFreehand(text).matchedFormula?.id, text).toBe(formulaId)
  })

  it('builds valid Book of Phrases entries for the new constructions', () => {
    for (const formulaId of ['F-also', 'F-tai-le', 'F-choice'] as const) {
      const guide = buildFormulaGuide(getSpellFormulaById(formulaId)!)

      expect(guide.phrases.length, formulaId).toBeGreaterThan(0)

      for (const phrase of guide.phrases)
        expect(validateAmuletSentence(ids(phrase.text), formulaId).valid, `${formulaId}: ${phrase.text}`).toBe(true)
    }
  })

  it('keeps the catalog stable for the three additions and MAX_AMULET_SLOTS', () => {
    for (const id of ['F-also', 'F-tai-le', 'F-choice'] as const)
      expect(SPELL_FORMULAS.some(formula => formula.id === id), id).toBe(true)

    expect(SPELL_FORMULAS.length).toBeGreaterThanOrEqual(49)
    expect(MAX_AMULET_SLOTS).toBe(9)
    expect(SPELL_FORMULAS.filter(formula => formula.kind === 'campaign')).toHaveLength(9)
  })
})
