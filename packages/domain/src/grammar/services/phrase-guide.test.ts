import { allCharacters, constructionLessons } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getSpellFormulaById, SPELL_FORMULAS, validateAmuletSentence } from './grammar-service'
import { buildFormulaGuide, findFormulaPhrases, slotGuide, suggestSlotLexemes } from './phrase-guide'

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
    const forms = suggestSlotLexemes(
      svo,
      2,
      draft,
      undefined,
      10,
    ).map(item => item.form)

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

  it('only suggests verbs that preserve the object already on the stencil', () => {
    const forms = suggestSlotLexemes(svo, 1, [id('我'), null, id('书')]).map(item => item.form)

    expect(forms).toContain('看')
    expect(forms).not.toContain('喝')
    expect(forms).not.toContain('吃')
  })

  it('uses only available signs for examples before the full archive', () => {
    const guide = buildFormulaGuide(svo, { knownCharacterIds: ids('你买水') })

    expect(guide.example?.text).toBe('你买水')
    expect(buildFormulaGuide(getSpellFormulaById('F-question')!, { knownCharacterIds: ids('你买水吗') }).example?.text).toBe('你买水吗')
    expect(buildFormulaGuide(svo, { knownCharacterIds: ids('水') }).example).toBeNull()
  })

  it('suggests 今天 when both signs of the word are known', () => {
    const time = getSpellFormulaById('F-time')!
    const draft = [null, null, ...ids('我看书')]
    const forms = suggestSlotLexemes(
      time,
      0,
      draft,
      ids('今天我看书'),
    ).map(item => item.form)

    expect(forms).toContain('今天')
    expect(suggestSlotLexemes(
      time,
      0,
      draft,
      ids('今我看书'),
    ).map(item => item.form)).toEqual(['今'])
  })

  it('uses the known edition of a sign with multiple catalogue records', () => {
    const time = getSpellFormulaById('F-time')!
    const guide = buildFormulaGuide(time, { knownCharacterIds: [id('今'), id('天'), id('我'), 'R-kan', id('书')] })

    expect(guide.example?.text).toBe('今天我看书')
    expect(guide.slots[2]?.suggestions.map(item => item.form)).toContain('看')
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
    const forms = suggestSlotLexemes(
      degree,
      0,
      [null, id('很'), id('高')],
      undefined,
      10,
    )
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

  it('shows only vetted authored phrases instead of ungrammatical auto-combinations', () => {
    const rejected = [
      '我在山',
      '我在桥',
      '我去山',
      '我去桥',
      '我去家',
      '从山到山',
      '山有人',
      '山有山',
      '山有风',
      '一个山',
      '一个风',
      '我有人',
      '我有山',
      '我有风',
      '我的人',
      '我的风',
      '我的天气',
      '我先喝水再喝水',
      '我一边喝水一边喝水',
      '我不但喝水而且喝水',
      '我喝墨水',
    ]

    for (const formula of SPELL_FORMULAS) {
      const guide = buildFormulaGuide(formula)

      expect(guide.phrases.length, formula.id).toBeGreaterThan(0)

      for (const phrase of guide.phrases) {
        expect(rejected, `${formula.id}: ${phrase.text}`).not.toContain(phrase.text)
        expect(validateAmuletSentence(ids(phrase.text), formula.id).valid, `${formula.id}: ${phrase.text}`).toBe(true)
      }
    }

    const locationPhrases = findFormulaPhrases(getSpellFormulaById('F-location')!, { limit: 3 }).map(phrase => phrase.text)
    expect(locationPhrases.some(text => rejected.includes(text))).toBe(false)
    expect(buildFormulaGuide(svo, { phraseLimit: 2 }).phrases).toHaveLength(2)
  })

  it('keeps reference-only examples out of the playable phrase book', () => {
    let referenceCount = 0

    for (const formula of SPELL_FORMULAS) {
      const referenceTexts = new Set(constructionLessons[formula.id].examples
        .filter(example => example.referenceOnly)
        .map(example => example.chinese))
      const guide = buildFormulaGuide(formula)
      const shown = [guide.example?.text, ...guide.phrases.map(phrase => phrase.text)].filter(Boolean)

      referenceCount += referenceTexts.size

      for (const text of shown)
        expect(referenceTexts.has(text!), `${formula.id}: ${text}`).toBe(false)
    }

    expect(referenceCount).toBe(15)
  })
})
