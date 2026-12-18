import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { validateAmuletSentence } from './grammar-service'

const byGlyph = new Map(allCharacters.map(character => [character.char, character.id]))

function parse(text: string, formula: SpellFormulaId | null) {
  return validateAmuletSentence([...text].map(glyph => byGlyph.get(glyph)!), formula)
}

describe('Final review: explicit objects and context-sensitive verbs', () => {
  it('uses the natural object in 洗手 in ordinary, progressive and explicit-object sentences', () => {
    for (const [text, formula, translation] of [
      ['我洗手', 'F-svo', 'Я мою руки.'],
      ['我在洗手', 'F-progressive', 'Я сейчас мою руки.'],
      ['我把手洗了', 'F-ba', 'Я вымыл руки.'],
    ] as const) {
      for (const mode of [null, formula]) {
        const result = parse(text, mode)

        expect({ text, valid: result.valid, translation: result.translation }).toEqual({ text, valid: true, translation })
      }
    }
  })

  it('rejects stative meanings in the ongoing-action formula without rejecting their ordinary use', () => {
    for (const text of ['我在知道', '我在喜欢茶', '我在有书', '我在爱茶', '我在记得']) {
      expect(parse(text, 'F-progressive').valid).toBe(false)
      expect(parse(text, null).valid).toBe(false)
    }

    expect(parse('我知道了', null).valid).toBe(true)
    expect(parse('我喜欢茶', null).valid).toBe(true)
    expect(parse('我在看书', 'F-progressive').valid).toBe(true)
    expect(parse('我在学习中文', 'F-progressive').translation).toBe('Я сейчас изучаю китайский язык.')
    expect(parse('我在学习中文', null).matchedFormula?.id).toBe('F-progressive')
  })

  it('does not duplicate an object already contained in a Russian predicate in 被', () => {
    const cases = [
      ['菜被我买了', 'Я купил овощи.'],
      ['书被我借了', 'Я взял книгу взаймы.'],
      ['钱被我借了', 'Я взял деньги в долг.'],
      ['信被我送了', 'Я доставил письмо.'],
      ['货被我送了', 'Я доставил товар.'],
      ['菜被我洗了', 'Я помыл овощи.'],
      ['菜被我切了', 'Я порезал овощи.'],
      ['水被我喝了', 'Воду выпил я.'],
      ['饭被我吃了', 'Еду съел я.'],
    ] as const

    for (const [text, translation] of cases) {
      for (const mode of [null, 'F-bei'] as const) {
        const result = parse(text, mode)

        expect({ text, valid: result.valid, formula: result.matchedFormula?.id, translation: result.translation })
          .toEqual({ text, valid: true, formula: 'F-bei', translation })
      }
    }
  })

  it('retains the explicit patient in 把 without changing the fused sense in SVO', () => {
    for (const mode of [null, 'F-ba'] as const) {
      expect(parse('我把饭吃了', mode).translation).toBe('Я съел еду.')
      expect(parse('我把菜买了', mode).translation).toBe('Я купил овощи.')
    }

    expect(parse('我吃饭', null).translation).toBe('Я ем.')
  })

  it('requires a plant subject for blooming and rejects it as a transitive 把/被 action', () => {
    for (const [text, formula] of [
      ['我把花开了', 'F-ba'],
      ['花被我开了', 'F-bei'],
      ['我开了花', 'F-completed'],
    ] as const) {
      expect(parse(text, formula).valid).toBe(false)
      expect(parse(text, null).valid).toBe(false)
    }

    for (const [text, translation] of [
      ['树开了花', 'Дерево зацвело.'],
      ['树木开了花', 'Деревья зацвели.'],
      ['树开花了', 'Дерево зацвело.'],
    ] as const) {
      for (const mode of [null, 'F-completed'] as const) {
        const result = parse(text, mode)

        expect({ text, valid: result.valid, translation: result.translation }).toEqual({ text, valid: true, translation })
      }
    }
  })

  it('uses the completed car sense instead of falling back to «открыл»', () => {
    for (const [text, formula, translation] of [
      ['我把车开了', 'F-ba', 'Я поехал на машине.'],
      ['我又开车了', 'F-again-past', 'Я снова поехал на машине.'],
      ['我开了车', 'F-completed', 'Я поехал на машине.'],
    ] as const) {
      for (const mode of [null, formula]) {
        const result = parse(text, mode)

        expect({ text, valid: result.valid, translation: result.translation }).toEqual({ text, valid: true, translation })
      }
    }
  })
})
