import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getSpellFormulaById, validateAmuletLayout, validateAmuletSentence } from './grammar-service'
import { evaluateFormula, evaluateStencil } from './parser'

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

describe('F-FIX2 regressions: whole-word boundaries, 关心 and 开花', () => {
  it('does not reject phrases whose target-word glyphs belong to different words', () => {
    const haveName = validateAmuletSentence(ids('我有名字'), null)

    expect(haveName.valid).toBe(true)
    expect(haveName.matchedFormula?.id).toBe('F-have')
    expect(haveName.translation).toBe('У меня есть имя.')

    const noName = validateAmuletSentence(ids('我没有名字'), null)

    expect(noName.valid).toBe(true)
    expect(noName.matchedFormula?.id).toBe('F-no-have')
    expect(noName.translation).toBe('У меня нет имени.')

    const heHasName = validateAmuletSentence(ids('他有名字'), 'F-have')

    expect(heHasName.valid).toBe(true)
    expect(heHasName.translation).toBe('У него есть имя.')

    const findWallet = validateAmuletSentence(ids('他找钱包'), null)

    expect(findWallet.valid).toBe(true)
    expect(findWallet.matchedFormula?.id).toBe('F-svo-long-object')
    expect(findWallet.translation).toBe('Он ищет кошелёк.')

    const sendEnvelope = validateAmuletSentence(ids('我送信封'), null)

    expect(sendEnvelope.valid).toBe(true)
    expect(sendEnvelope.matchedFormula?.id).toBe('F-svo-long-object')
    expect(sendEnvelope.translation).toBe('Я дарю конверт.')

    const findMoney = validateAmuletSentence(ids('我在找钱'), null)

    expect(findMoney.valid).toBe(true)
    expect(findMoney.matchedFormula?.id).toBe('F-progressive')
    expect(findMoney.translation).toBe('Я сейчас ищу деньги.')

    expect(validateAmuletLayout(
      layout(['我', null, null, '有', '名', '字', null]),
      'F-have',
      allCharacters,
      undefined,
      { layout: 'stencil' },
    ).valid).toBe(true)
    expect(validateAmuletLayout(
      layout(['我', null, null, '没', '有', '名', '字', null]),
      'F-no-have',
      allCharacters,
      undefined,
      { layout: 'stencil' },
    ).valid).toBe(true)
    expect(validateAmuletLayout(
      layout(['他', '找', '钱', '包', null]),
      'F-svo-long-object',
      allCharacters,
      undefined,
      { layout: 'stencil' },
    ).valid).toBe(true)
  })

  it('still rejects real splits of opaque words in unmarked SVO and 有 formulas', () => {
    for (const word of ['开心', '放心', '有名', '有时', '有效', '数字', '买家', '卖家']) {
      expect({ word, valid: validateAmuletSentence(ids(`我${word}`), null).valid }).toEqual({ word, valid: false })
      expect({ word, svo: validateAmuletSentence(ids(`我${word}`), 'F-svo').valid }).toEqual({ word, svo: false })
    }

    expect(validateAmuletSentence(ids('我开车'), null).matchedFormula?.id).toBe('F-intransitive')
    expect(validateAmuletSentence(ids('我开车'), null).translation).toBe('Я веду машину.')
    expect(validateAmuletSentence(ids('我开车'), 'F-svo').valid).toBe(false)
    expect(evaluateFormula(cells('我开车'), getSpellFormulaById('F-svo')!).valid).toBe(false)
  })

  it('keeps marked natural phrases with split target words valid and correctly glossed', () => {
    const cases: [string, SpellFormulaId, string][] = [
      ['我在开车', 'F-progressive', 'Я сейчас веду машину.'],
      ['我不开车', 'F-negation', 'Я не веду машину.'],
      ['你开车吗', 'F-question', 'Ты ведёшь машину?'],
      ['我不开心', 'F-negation', 'Я не рад.'],
      ['我在送信', 'F-progressive', 'Я сейчас доставляю письмо.'],
      ['我在切菜', 'F-progressive', 'Я сейчас режу овощи.'],
      ['我在开船', 'F-progressive', 'Я сейчас отплываю.'],
      ['我在放羊', 'F-progressive', 'Я сейчас пасу овец.'],
      ['我在带路', 'F-progressive', 'Я сейчас показываю путь.'],
      ['我在找钱', 'F-progressive', 'Я сейчас ищу деньги.'],
      ['我在关心', 'F-progressive', 'Я сейчас забочусь.'],
    ]

    for (const [text, formulaId, translation] of cases) {
      const freehand = validateAmuletSentence(ids(text), null)

      expect({ text, valid: freehand.valid }).toEqual({ text, valid: true })
      expect({ text, formula: freehand.matchedFormula?.id }).toEqual({ text, formula: formulaId })
      expect({ text, translation: freehand.translation }).toEqual({ text, translation })
    }

    expect(validateAmuletSentence(ids('我在开花'), null).valid).toBe(false)
  })

  it('models 关心 as a transitive verb with о + prepositional object', () => {
    expect(validateAmuletSentence(ids('我关心'), null).valid).toBe(false)

    const he = validateAmuletSentence(ids('我关心他'), null)

    expect(he.valid).toBe(true)
    expect(he.matchedFormula?.id).toBe('F-svo-long-verb')
    expect(he.translation).toBe('Я забочусь о нём.')
    expect(validateAmuletSentence(ids('我关心他'), 'F-intransitive').valid).toBe(false)

    expect(validateAmuletSentence(ids('我关心你'), null).translation).toBe('Я забочусь о тебе.')
    expect(validateAmuletSentence(ids('他关心朋友'), null).translation).toBe('Он заботится о друге.')
    expect(validateAmuletSentence(ids('我关心老师'), null).translation).toBe('Я забочусь об учителе.')
    expect(validateAmuletSentence(ids('她关心妈妈'), null).translation).toBe('Она заботится о маме.')
    expect(validateAmuletSentence(ids('我关心自己'), null).valid).toBe(false)
  })

  it('models 开花 with a plant subject and accepts 花开了 / 树开花了', () => {
    expect(validateAmuletSentence(ids('我开花'), null).valid).toBe(false)
    expect(validateAmuletSentence(ids('他开花'), null).valid).toBe(false)
    expect(validateAmuletSentence(ids('我开花'), 'F-intransitive').valid).toBe(false)

    const flower = validateAmuletSentence(ids('花开了'), null)

    expect(flower.valid).toBe(true)
    expect(flower.matchedFormula?.id).toBe('F-completed')
    expect(flower.translation).toBe('Цветок зацвёл.')

    const tree = validateAmuletSentence(ids('树开花了'), null)

    expect(tree.valid).toBe(true)
    expect(tree.matchedFormula?.id).toBe('F-completed')
    expect(tree.translation).toBe('Дерево зацвело.')

    const parse = evaluateStencil([byGlyph.get('花')!, null, byGlyph.get('开')!, null, byGlyph.get('了')!, null, null], getSpellFormulaById('F-completed')!)
    expect(parse.valid).toBe(true)
    expect(parse.translation).toBe('Цветок зацвёл.')
  })

  it('narrows 学 to studyable subjects instead of a bare book', () => {
    expect(validateAmuletSentence(ids('我学书'), null).valid).toBe(false)
    expect(validateAmuletSentence(ids('我学书'), 'F-svo').valid).toBe(false)

    for (const text of ['我学中文', '我学音乐', '我学书法', '我学字', '我学课'])
      expect({ text, valid: validateAmuletSentence(ids(text), null).valid }).toEqual({ text, valid: true })
  })
})
