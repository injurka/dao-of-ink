import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { createCraftedAmulet, validateAmuletLayout, validateAmuletSentence } from './grammar-service'

describe('GrammarService (Amulet Sentences & Spell Formulas)', () => {
  it('validates SVO, Negation, and Time formulas accurately with stencils', () => {
    const svo = validateAmuletSentence(['R-wo', 'R-ai', 'R-cha'], 'F-svo', allCharacters)
    expect(svo.valid).toBe(true)
    expect(svo.text).toBe('我爱茶')
    expect(svo.withoutStencil).toBe(false)
    expect(svo.estimatedCopperValue).toBe(28)

    const negShort = validateAmuletSentence(['R-wo', 'R-bu', 'R-he'], 'F-negation', allCharacters)
    expect(negShort.valid).toBe(true)
    expect(negShort.text).toBe('我不喝')

    const negFull = validateAmuletSentence(['R-wo', 'R-bu', 'R-he', 'R-shui'], 'F-negation', allCharacters)
    expect(negFull.valid).toBe(true)
    expect(negFull.text).toBe('我不喝水')

    const timeFull = validateAmuletSentence(['R-jin-now', 'R-wo', 'R-kan', 'R-shu'], 'F-time', allCharacters)
    expect(timeFull.valid).toBe(true)
    expect(timeFull.text).toBe('今我看书')
  })

  it('rejects broken word order with specific slot diagnostics', () => {
    // Объект перед глаголом (我茶爱) нарушает SVO
    const wrongOrder = validateAmuletSentence(['R-wo', 'R-cha', 'R-ai'], 'F-svo', allCharacters)
    expect(wrongOrder.valid).toBe(false)
    expect(wrongOrder.slotDiagnostics[1].valid).toBe(false)
    expect(wrongOrder.slotDiagnostics[2].valid).toBe(false)
    expect(wrongOrder.sageFeedback).toContain('слоте 2')

    // Не-отрицание в слоте отрицания
    const badNeg = validateAmuletSentence(['R-wo', 'R-ai', 'R-he'], 'F-negation', allCharacters)
    expect(badNeg.valid).toBe(false)
    expect(badNeg.slotDiagnostics[1].valid).toBe(false)
  })

  it('keeps empty nests in place and allows a trailing optional nest to stay empty', () => {
    const draft = validateAmuletLayout([null, 'R-ai', 'R-cha'], 'F-svo')
    const negation = validateAmuletLayout(['R-wo', 'R-bu', 'R-he', null], 'F-negation')

    expect(draft.valid).toBe(false)
    expect(draft.slotDiagnostics.map(({ valid }) => valid)).toEqual([false, true, true])
    expect(negation.text).toBe('我不喝')
    expect(negation.valid).toBe(true)
    expect(validateAmuletLayout(['R-wo', null, 'R-ai', 'R-cha'], null).valid).toBe(false)
  })

  it('validates dependent slots using the sign at its preserved position', () => {
    expect(validateAmuletLayout(['R-wo', 'R-he', 'R-cha', 'C-ma'], 'F-question').valid).toBe(true)
    const result = validateAmuletLayout(['R-wo', 'R-kan', 'R-cha', 'C-ma'], 'F-question')

    expect(result.valid).toBe(false)
    expect(result.slotDiagnostics[2].valid).toBe(false)
  })

  it('only accepts learned formulas during gameplay, including freehand matching', () => {
    const ids = ['R-wo', 'C-yo-5', 'R-mai', 'R-shu']
    const locked = validateAmuletLayout(
      ids,
      null,
      allCharacters,
      ['F-question'],
    )

    expect(locked.valid).toBe(false)
    expect(locked.matchedFormula).toBeNull()
    expect(locked.estimatedCopperValue).toBe(0)
    expect(validateAmuletLayout(
      ids,
      'F-modal',
      allCharacters,
      [],
    ).valid).toBe(false)

    const learned = validateAmuletLayout(
      ids,
      null,
      allCharacters,
      ['F-modal'],
    )
    const stencil = validateAmuletLayout(
      ids,
      'F-modal',
      allCharacters,
      ['F-modal'],
    )

    expect(learned.matchedFormula?.id).toBe('F-modal')
    expect(learned.valid).toBe(true)
    expect(learned.estimatedCopperValue).toBe(2 * stencil.estimatedCopperValue)
  })

  it('marks free-form experiments as off-lesson and gives no value', () => {
    const free = validateAmuletLayout(
      ['R-wo', 'R-he', 'R-cha'],
      null,
      allCharacters,
      undefined,
      { mode: 'free' },
    )

    expect(free.valid).toBe(true)
    expect(free.offLesson).toBe(true)
    expect(free.estimatedCopperValue).toBe(0)
    expect(free.sageFeedback).toContain('вне урока')
    expect(createCraftedAmulet(
      free,
      ['R-wo', 'R-he', 'R-cha'],
      2,
      'AMU-free',
    )).toBeNull()
  })

  it('grants ×2 mastery value bonus when crafting a valid sentence without a stencil', () => {
    const withStencil = validateAmuletSentence(['R-wo', 'R-ai', 'R-cha'], 'F-svo', allCharacters)
    const freehand = validateAmuletSentence(['R-wo', 'R-ai', 'R-cha'], null, allCharacters)

    expect(freehand.valid).toBe(true)
    expect(freehand.withoutStencil).toBe(true)
    expect(freehand.matchedFormula?.id).toBe('F-svo')
    expect(freehand.estimatedCopperValue).toBe(withStencil.estimatedCopperValue * 2)

    const amulet = createCraftedAmulet(
      freehand,
      ['R-wo', 'R-ai', 'R-cha'],
      2,
      'AMU-1',
    )
    expect(amulet).not.toBeNull()
    expect(amulet?.withoutStencil).toBe(true)
    expect(amulet?.text).toBe('我爱茶')
  })

  it('supports base HSK 1 constructions (copula, have, measure, completed, wh-question)', () => {
    const byGlyph = new Map(allCharacters.map(character => [character.char, character.id]))
    const ids = (text: string) => [...text].map(glyph => byGlyph.get(glyph)!)

    const copula = validateAmuletSentence(ids('我是老师'), null, allCharacters)
    expect(copula.valid).toBe(true)
    expect(copula.matchedFormula?.id).toBe('F-copula')
    expect(copula.translation).toBe('Я — учитель')

    const copulaShort = validateAmuletSentence(ids('我是人'), null, allCharacters)
    expect(copulaShort.valid).toBe(true)
    expect(copulaShort.matchedFormula?.id).toBe('F-copula')
    expect(copulaShort.translation).toBe('Я — человек.')

    const have = validateAmuletSentence(ids('我有书'), null, allCharacters)
    expect(have.valid).toBe(true)
    expect(have.matchedFormula?.id).toBe('F-have')
    expect(have.translation).toBe('У меня есть книга')

    const measure = validateAmuletSentence(ids('一本书'), null, allCharacters)
    expect(measure.valid).toBe(true)
    expect(measure.matchedFormula?.id).toBe('F-measure')
    expect(measure.translation).toBe('Одна книга.')
    expect(measure.pinyin).toBe('yi4 ben3 shu1.')

    const measureTwo = validateAmuletSentence(ids('两本书'), 'F-measure', allCharacters)
    expect(measureTwo.valid).toBe(true)
    expect(measureTwo.translation).toBe('Две книги.')

    const badMeasure = validateAmuletSentence(ids('一本茶'), 'F-measure', allCharacters)
    expect(badMeasure.valid).toBe(false)

    const completed = validateAmuletSentence(ids('我买了书'), null, allCharacters)
    expect(completed.valid).toBe(true)
    expect(completed.matchedFormula?.id).toBe('F-completed')
    expect(completed.translation).toBe('Я купил книгу.')

    const wh = validateAmuletSentence(ids('你买什么'), null, allCharacters)
    expect(wh.valid).toBe(true)
    expect(wh.matchedFormula?.id).toBe('F-wh-question')
    expect(wh.translation).toBe('Что ты покупаешь?')
  })

  it('supports generalized non-weather conditions and optional negation in cause/concession/conditional', () => {
    const byGlyph = new Map(allCharacters.map(character => [character.char, character.id]))
    const ids = (text: string) => [...text].map(glyph => byGlyph.get(glyph)!)

    const causeCold = validateAmuletSentence(ids('因为冷所以我不去'), null, allCharacters)
    expect(causeCold.valid).toBe(true)
    expect(causeCold.matchedFormula?.id).toBe('F-cause')
    expect(causeCold.translation).toBe('Потому что холодно, поэтому я не иду.')

    const causePositive = validateAmuletSentence(ids('因为下雨所以我去'), null, allCharacters)
    expect(causePositive.valid).toBe(true)
    expect(causePositive.matchedFormula?.id).toBe('F-cause')
    expect(causePositive.translation).toBe('Из-за дождя я пойду.')

    const concessionHot = validateAmuletSentence(ids('虽然热但我还去'), null, allCharacters)
    expect(concessionHot.valid).toBe(true)
    expect(concessionHot.matchedFormula?.id).toBe('F-concession')
    expect(concessionHot.translation).toBe('Хотя жарко, я всё равно пойду.')

    const conditionalCold = validateAmuletSentence(ids('如果冷我就不去'), null, allCharacters)
    expect(conditionalCold.valid).toBe(true)
    expect(conditionalCold.matchedFormula?.id).toBe('F-conditional')
    expect(conditionalCold.translation).toBe('Если будет холодно, я не пойду.')
  })

  it('keeps selected and freehand formulas separate and rejects unknown references', () => {
    const ids = ['R-wo', 'R-he', 'R-cha']
    const selected = validateAmuletSentence(ids, 'F-intransitive', allCharacters)
    const freehand = validateAmuletSentence(ids, null, allCharacters)
    const stencilSvo = validateAmuletSentence(ids, 'F-svo', allCharacters)

    expect(selected.valid).toBe(true)
    expect(selected.matchedFormula?.id).toBe('F-intransitive')
    expect(selected.withoutStencil).toBe(false)
    expect(freehand.valid).toBe(true)
    expect(freehand.matchedFormula?.id).toBe('F-svo')
    expect(freehand.withoutStencil).toBe(true)
    expect(freehand.estimatedCopperValue).toBe(stencilSvo.estimatedCopperValue * 2)

    const unknownCharacter = validateAmuletSentence(['R-missing'], 'F-svo', allCharacters)

    expect(unknownCharacter.valid).toBe(false)
    expect(unknownCharacter.sageFeedback).toContain('неизвестная табличка')

    const unknownFormula = validateAmuletSentence(ids, 'F-missing' as never, allCharacters)

    expect(unknownFormula.valid).toBe(false)
    expect(unknownFormula.sageFeedback).toBe('Неизвестный чертёж формулы.')

    // Негативная ветка: выбранная формула вне изученного списка не подменяется.
    const lockedSelected = validateAmuletLayout(
      ids,
      'F-svo',
      allCharacters,
      ['F-question'],
    )

    expect(lockedSelected.valid).toBe(false)
    expect(lockedSelected.matchedFormula).toBeNull()
    expect(lockedSelected.sageFeedback).toBe('Неизвестный чертёж формулы.')

    const lockedFreehand = validateAmuletLayout(
      ids,
      null,
      allCharacters,
      ['F-question'],
    )

    expect(lockedFreehand.valid).toBe(false)
    expect(lockedFreehand.matchedFormula).toBeNull()
  })
})
