import type { CharacterData } from '@dao-of-ink/data'
import type { SpellFormulaDefinition, SpellFormulaId } from '../entities/amulet'
import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getSpellFormulaById, SPELL_FORMULAS, validateAmuletLayout } from './grammar-service'
import {
  getCharacterById,
  resolveCharacterLexeme,
  resolveWordLexeme,
} from './lexicon-service'
import { evaluateFormula, parseFormulaSet } from './parser'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const cells = (text: string): CharacterData[] => [...text].map(glyph => byGlyph.get(glyph)!)

describe('Lexicon: words, not only characters', () => {
  it('resolves one-character and multi-character words', () => {
    expect(resolveCharacterLexeme(byGlyph.get('喝')!)?.id).toBe('L-he')
    expect(resolveWordLexeme([byGlyph.get('今')!])?.id).toBe('L-jin')
    expect(resolveWordLexeme([
      getCharacterById('R-jin-now')!,
      getCharacterById('R-tian')!,
    ])?.id).toBe('L-jintian')
  })

  it('does not invent a lexeme for an undescribed sign', () => {
    expect(resolveCharacterLexeme(byGlyph.get('的')!)).toBeNull()
    expect(resolveWordLexeme([byGlyph.get('的')!])).toBeNull()
  })
})

describe('Parser over constructions', () => {
  it('prefers the explicit SVO parse when a compound verb also matches', () => {
    const parses = parseFormulaSet(cells('我喝茶'), SPELL_FORMULAS)
    const valid = parses.filter(parse => parse.valid)

    expect(valid.map(parse => parse.formula.id)).toEqual(['F-svo', 'F-intransitive'])
    expect(valid[1]?.fills[1]?.lexeme?.form).toBe('喝茶')
  })

  it('does not match a formula whose markers are absent', () => {
    const question = evaluateFormula(cells('我喝茶'), getSpellFormulaById('F-question')!)
    const possession = evaluateFormula(cells('我喝茶'), getSpellFormulaById('F-possession')!)

    expect(question.valid).toBe(false)
    expect(question.firstError).toContain('Слот 4')
    expect(possession.valid).toBe(false)
    expect(possession.firstError).toContain('слоте 2')
  })

  it('reports overflow instead of silently truncating a phrase', () => {
    const parse = evaluateFormula(cells('我喝茶吗'), getSpellFormulaById('F-svo')!)

    expect(parse.valid).toBe(false)
    expect(parse.firstError).toContain('не больше')
  })

  it('keeps optional trailing slots empty', () => {
    expect(evaluateFormula(cells('我不喝'), getSpellFormulaById('F-negation')!).valid).toBe(true)
    expect(evaluateFormula(cells('我不喝'), getSpellFormulaById('F-svo')!).valid).toBe(false)
  })

  it('reads 今天 in the time formula from a compact sequence', () => {
    const formula = getSpellFormulaById('F-time')!
    const parse = evaluateFormula(cells('今天我看书'), formula)

    expect(parse.valid).toBe(true)
    expect(parse.text).toBe('今天我看书')
    expect(parse.translation).toBe('Сегодня я читаю книгу.')
    expect(parse.fills[0]?.lexeme?.id).toBe('L-jintian')
  })

  it('keeps the fixed positions of a stencil with one or two time signs', () => {
    const knownFormulas = ['F-time']
    const options = { layout: 'stencil' } as const
    const [jin, tian, ...rest] = cells('今天我看书').map(character => character.id)

    expect(validateAmuletLayout(
      [jin!, tian!, ...rest],
      'F-time',
      allCharacters,
      knownFormulas,
      options,
    ).valid).toBe(true)
    expect(validateAmuletLayout(
      [jin!, null, ...rest],
      'F-time',
      allCharacters,
      knownFormulas,
      options,
    ).text).toBe('今我看书')
    expect(validateAmuletLayout(
      [jin!, null, ...rest],
      'F-time',
      allCharacters,
      knownFormulas,
      options,
    ).valid).toBe(true)
    expect(validateAmuletLayout(
      [null, tian!, ...rest],
      'F-time',
      allCharacters,
      knownFormulas,
      options,
    ).valid).toBe(false)
  })

  it('does not treat an unknown two-character combination as a word', () => {
    const base = getSpellFormulaById('F-svo')!
    const formula: SpellFormulaDefinition = {
      ...base,
      slots: base.slots.map(slot => slot.role === 'patient' ? { ...slot, width: 2 } : slot),
    }
    const parse = evaluateFormula(cells('我喝米茶'), formula)

    expect(parse.valid).toBe(false)
    expect(parse.firstError).toContain('не является известным словом')
  })

  it('keeps the public SVG/amulet helpers working with selections', () => {
    const selected = evaluateFormula(cells('我要买书'), getSpellFormulaById('F-modal')!)

    expect(selected.valid).toBe(true)
    expect(selected.formula.id).toBe('F-modal')
    expect(selected.text).toBe('我要买书')
  })

  it('reports the first broken slot with a one-based index', () => {
    const parse = evaluateFormula(cells('我茶爱'), getSpellFormulaById('F-svo')!)

    expect(parse.valid).toBe(false)
    expect(parse.diagnostics[1]?.valid).toBe(false)
    expect(parse.diagnostics[2]?.valid).toBe(false)
    expect(parse.firstError).toContain('слоте 2')
  })

  it('parses every curated lesson sentence as a freehand phrase', () => {
    const sentences: [string, SpellFormulaId][] = [
      ['你喝茶吗', 'F-question'],
      ['我的书', 'F-possession'],
      ['山很高', 'F-degree'],
      ['我要买书', 'F-modal'],
      ['他在看书', 'F-progressive'],
      ['他比我高', 'F-comparison'],
      ['因为下雨所以我不去', 'F-cause'],
      ['虽然下雨但我还去', 'F-concession'],
      ['如果下雨我就不去', 'F-conditional'],
    ]

    for (const [text, formulaId] of sentences) {
      const parse = parseFormulaSet(cells(text), SPELL_FORMULAS).find(item => item.valid)

      expect(parse?.formula.id).toBe(formulaId)
    }
  })

  it('breaks equal-score ties without relying on catalog order', () => {
    const reversed = [...SPELL_FORMULAS].reverse()

    for (const catalog of [SPELL_FORMULAS, reversed]) {
      const wh = parseFormulaSet(cells('你买什么'), catalog).filter(parse => parse.valid)
      const degree = parseFormulaSet(cells('山很高'), catalog).filter(parse => parse.valid)

      expect(wh[0]?.formula.id).toBe('F-wh-question')
      expect(degree[0]?.formula.id).toBe('F-degree')
    }

    expect(validateAmuletLayout(cells('你买什么').map(character => character.id), null).matchedFormula?.id).toBe('F-wh-question')

    // Негативные ветки: вопросительное слово не должно становиться объектом
    // утвердительных длинных формул и сочетаться с 吗.
    expect(evaluateFormula(cells('我买什么'), getSpellFormulaById('F-svo-long-object')!).valid).toBe(false)
    expect(evaluateFormula(cells('你买什么吗'), getSpellFormulaById('F-long-question')!).valid).toBe(false)
  })

  it('keeps the listed near-duplicate constructions distinct in freehand mode', () => {
    const cases: [string, SpellFormulaId][] = [
      ['今天我看书', 'F-time'],
      ['我在看书', 'F-progressive'],
      ['我先喝茶再吃鱼', 'F-xianzai'],
      ['我不喝茶', 'F-negation'],
      ['我没有钱', 'F-no-have'],
      ['我没喝过绿茶', 'F-never-experience'],
      ['我买了书', 'F-completed'],
      ['我已经回家了', 'F-already-completed'],
      ['我喝茶', 'F-svo'],
      ['我喝红茶', 'F-svo-long-object'],
      ['老师买书', 'F-svo-long-agent'],
      ['我检查作业', 'F-svo-long-verb'],
      ['我再喝茶', 'F-again'],
      ['他又喝茶了', 'F-again-past'],
    ]

    for (const [text, formulaId] of cases) {
      const winner = parseFormulaSet(cells(text), SPELL_FORMULAS).find(parse => parse.valid)

      expect({ text, formula: winner?.formula.id }).toEqual({ text, formula: formulaId })
    }

    // Пересечение по совместимости остаётся, но приоритет отдан точной формуле.
    expect(evaluateFormula(cells('我没有钱'), getSpellFormulaById('F-negation')!).valid).toBe(true)
    expect(evaluateFormula(cells('我没喝过绿茶'), getSpellFormulaById('F-negation')!).valid).toBe(false)
    expect(evaluateFormula(cells('我买了书'), getSpellFormulaById('F-already-completed')!).valid).toBe(false)
    expect(evaluateFormula(cells('我再喝茶'), getSpellFormulaById('F-again-past')!).valid).toBe(false)
    expect(evaluateFormula(cells('他又喝茶了'), getSpellFormulaById('F-again')!).valid).toBe(false)
  })

  it('keeps a selected formula parse distinct from the freehand winner', () => {
    const input = cells('我喝茶')
    const selected = evaluateFormula(input, getSpellFormulaById('F-intransitive')!)
    const freehand = parseFormulaSet(input, SPELL_FORMULAS).find(parse => parse.valid)

    expect(selected.valid).toBe(true)
    expect(selected.formula.id).toBe('F-intransitive')
    expect(selected.fills[1]?.lexeme?.form).toBe('喝茶')
    expect(freehand?.formula.id).toBe('F-svo')

    // Негативная ветка: выбранная формула без обязательного маркера не должна
    // подменяться свободным разбором.
    const wrongFormula = evaluateFormula(input, getSpellFormulaById('F-question')!)

    expect(wrongFormula.valid).toBe(false)
    expect(wrongFormula.firstError).toContain('Слот 4')
  })
})
