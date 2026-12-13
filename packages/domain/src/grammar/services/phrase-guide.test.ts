import { describe, expect, it } from 'bun:test'
import { allCharacters } from '@dao-of-ink/data'
import { getSpellFormulaById, validateAmuletSentence } from './grammar-service'
import { buildFormulaGuide, slotGuide, suggestSlotLexemes } from './phrase-guide'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const id = (glyph: string) => byGlyph.get(glyph)!.id
const ids = (text: string) => [...text].map(id)

const svo = getSpellFormulaById('F-svo')!
const degree = getSpellFormulaById('F-degree')!
const cause = getSpellFormulaById('F-cause')!
const comparison = getSpellFormulaById('F-comparison')!

describe('phrase guide', () => {
  it('suggests only compatible objects after a predicate', () => {
    const draft = [id('我'), id('喝'), null]
    const forms = suggestSlotLexemes(svo, 2, draft, undefined, 10).map(item => item.form)

    expect(forms).toContain('水')
    expect(forms).toContain('茶')
    expect(forms).not.toContain('书')
    expect(forms).not.toContain('鱼')
  })

  it('explains the predicate bound requirement in the slot', () => {
    const guide = slotGuide(svo, 2, [id('我'), id('喝'), null])

    expect(guide.requirement).toContain('жидкость')
    expect(guide.requirement).toContain('喝')
  })

  it('filters suggestions by the known characters', () => {
    const forms = suggestSlotLexemes(
      svo,
      2,
      [id('我'), id('喝'), null],
      [id('我'), id('喝'), id('水')],
      10,
    ).map(item => item.form)

    expect(forms).toEqual(['水'])
  })

  it('suggests subjects that pass the adjective frame', () => {
    const forms = suggestSlotLexemes(degree, 0, [null, id('很'), id('高')], undefined, 10)
      .map(item => item.form)

    expect(forms).toContain('山')
    expect(forms).not.toContain('茶')
  })

  it('builds a phrase book with valid generated phrases', () => {
    const guide = buildFormulaGuide(svo)

    expect(guide.slots).toHaveLength(3)
    expect(guide.phrases.length).toBeGreaterThan(0)

    for (const phrase of guide.phrases)
      expect(validateAmuletSentence(ids(phrase.text), 'F-svo').valid).toBe(true)
  })

  it('does not generate 下风 or self-comparison', () => {
    const causeGuide = buildFormulaGuide(cause)
    const comparisonGuide = buildFormulaGuide(comparison)

    expect(causeGuide.phrases.every(phrase => !phrase.text.includes('下风'))).toBe(true)
    expect(comparisonGuide.phrases.every(phrase => !phrase.text.includes('我比我'))).toBe(true)
  })
})
