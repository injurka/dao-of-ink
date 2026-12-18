import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters, lexicon } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getSpellFormulaById, validateAmuletLayout, validateAmuletSentence } from './grammar-service'
import { evaluateStencil } from './parser'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))

function cells(text: string) {
  return [...text].map((glyph) => {
    const character = byGlyph.get(glyph)

    if (!character)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return character
  })
}

function ids(text: string): string[] {
  return cells(text).map(character => character.id)
}

function layout(glyphs: readonly (string | null)[]): (string | null)[] {
  return glyphs.map(glyph => glyph ? byGlyph.get(glyph)!.id : null)
}

describe('F-FIX3 regressions: perfective aspect, plural agreement, negation binding and 学', () => {
  it('glosses 了 with the Russian perfective for verbs that previously fell back to the imperfective', () => {
    const cases: [string, string][] = [
      ['我回来了', 'Я вернулся.'],
      ['我知道了', 'Я узнал.'],
      ['我同意了', 'Я согласился.'],
      ['我打开了', 'Я открыл.'],
      ['我选择了', 'Я выбрал.'],
      ['我生病了', 'Я заболел.'],
      ['我明白了', 'Я понял.'],
      ['我回答了', 'Я ответил.'],
      ['我休息了', 'Я отдохнул.'],
      ['我参观了', 'Я посетил.'],
      ['我开车了', 'Я поехал на машине.'],
      ['我洗手了', 'Я вымыл руки.'],
      ['我找了钱', 'Я поискал деньги.'],
      ['我认识了他', 'Я познакомился с ним.'],
      ['我送了信', 'Я доставил письмо.'],
    ]

    for (const [text, translation] of cases) {
      const freehand = validateAmuletSentence(ids(text), null)

      expect({ text, valid: freehand.valid }).toEqual({ text, valid: true })
      expect({ text, formula: freehand.matchedFormula?.id }).toEqual({ text, formula: 'F-completed' })
      expect({ text, translation: freehand.translation }).toEqual({ text, translation })
    }

    expect(validateAmuletSentence(ids('我没明白'), null).translation).toBe('Я не понял.')
    expect(validateAmuletSentence(ids('我没喝水'), 'F-negation').translation).toBe('Я не пил воду.')

    const parse = evaluateStencil([
      byGlyph.get('我')!,
      null,
      byGlyph.get('回')!,
      byGlyph.get('来')!,
      byGlyph.get('了')!,
      null,
      null,
    ], getSpellFormulaById('F-completed')!)

    expect(parse.valid).toBe(true)
    expect(parse.translation).toBe('Я вернулся.')
  })

  it('never falls back to an imperfective past in F-completed', () => {
    const missingForms: string[] = []

    for (const lexeme of lexicon) {
      if (!lexeme.pos.includes('verb'))
        continue

      if (!lexeme.gloss.forms.completedM) {
        if (validateAmuletSentence(ids(`我${lexeme.form}了`), 'F-completed').valid)
          missingForms.push(lexeme.id)

        continue
      }

      if ([...lexeme.form].length > 2 || lexeme.form === '开花')
        continue

      const parse = validateAmuletSentence(ids(`我${lexeme.form}了`), null)

      expect({ id: lexeme.id, valid: parse.valid, formula: parse.matchedFormula?.id }).toEqual({
        id: lexeme.id,
        valid: true,
        formula: 'F-completed',
      })
      expect({ id: lexeme.id, translation: parse.translation }).toEqual({
        id: lexeme.id,
        translation: `Я ${lexeme.gloss.forms.completedM}.`,
      })
    }

    expect(missingForms).toEqual([])
  })

  it('blocks copula and stative verbs from F-completed instead of glossing them imperfectively', () => {
    for (const text of ['我是了', '钱是了', '我有了书', '我期待了', '我需要了', '我希望了']) {
      expect({ text, valid: validateAmuletSentence(ids(text), null).valid }).toEqual({ text, valid: false })
      expect({ text, selected: validateAmuletSentence(ids(text), 'F-completed').valid }).toEqual({ text, selected: false })
    }
  })

  it('agrees plural-only subjects in F-completed and its stencil', () => {
    const trees = validateAmuletSentence(ids('树木开花了'), null)

    expect(trees.valid).toBe(true)
    expect(trees.matchedFormula?.id).toBe('F-completed')
    expect(trees.translation).toBe('Деревья зацвели.')
    expect(validateAmuletSentence(ids('树木开了'), null).translation).toBe('Деревья зацвели.')

    const parse = evaluateStencil([
      byGlyph.get('树')!,
      byGlyph.get('木')!,
      byGlyph.get('开')!,
      byGlyph.get('花')!,
      byGlyph.get('了')!,
      null,
      null,
    ], getSpellFormulaById('F-completed')!)

    expect(parse.valid).toBe(true)
    expect(parse.translation).toBe('Деревья зацвели.')

    expect(validateAmuletLayout(
      layout(['树', '木', '开', '花', '了', null, null]),
      'F-completed',
      allCharacters,
      undefined,
      { layout: 'stencil' },
    ).valid).toBe(true)
  })

  it('checks the agent frame in negation when the predicate opens it', () => {
    expect(validateAmuletSentence(ids('我不开花'), null).valid).toBe(false)
    expect(validateAmuletSentence(ids('我不开花'), 'F-negation').valid).toBe(false)
    expect(validateAmuletSentence(ids('我不喝水'), null).translation).toBe('Я не пью воду.')

    const happy = validateAmuletSentence(ids('我不开心'), null)

    expect(happy.valid).toBe(true)
    expect(happy.matchedFormula?.id).toBe('F-negation')
    expect(happy.translation).toBe('Я не рад.')
  })

  it('accepts only studyable subjects after 学', () => {
    for (const text of ['我学教室', '我学号码', '我学票', '我学考试', '我学颜料', '我学作业', '我学画']) {
      expect({ text, valid: validateAmuletSentence(ids(text), null).valid }).toEqual({ text, valid: false })
    }

    const validCases: [string, SpellFormulaId][] = [
      ['我学中文', 'F-svo-long-object'],
      ['我学音乐', 'F-svo-long-object'],
      ['我学书法', 'F-svo-long-object'],
      ['我学字', 'F-svo'],
      ['我学课', 'F-svo'],
      ['我学汉字', 'F-svo-long-object'],
      ['我学什么', 'F-wh-question'],
    ]

    for (const [text, formulaId] of validCases) {
      const parse = validateAmuletSentence(ids(text), null)

      expect({ text, valid: parse.valid }).toEqual({ text, valid: true })
      expect({ text, formula: parse.matchedFormula?.id }).toEqual({ text, formula: formulaId })
    }
  })
})
