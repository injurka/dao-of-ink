import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { validateAmuletLayout, validateAmuletSentence } from './grammar-service'

function ids(text: string): string[] {
  const byGlyph = new Map(allCharacters.map(character => [character.char, character.id]))

  return [...text].map((glyph) => {
    const id = byGlyph.get(glyph)

    if (!id)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return id
  })
}

describe('Feature unification (semantics, not glyph lists)', () => {
  it('rejects a subject that cannot act', () => {
    const result = validateAmuletSentence(ids('山喝茶'), 'F-svo')

    expect(result.valid).toBe(false)
    expect(result.slotDiagnostics[0]?.valid).toBe(false)
    expect(result.sageFeedback).toContain('одушевлённое лицо')
    expect(result.translationSource).toBe('rough')
  })

  it('rejects an object that does not fit the verb frame', () => {
    const drinkBook = validateAmuletSentence(ids('我喝书'), 'F-svo')
    const readTea = validateAmuletSentence(ids('我看茶'), 'F-question')

    expect(drinkBook.valid).toBe(false)
    expect(drinkBook.slotDiagnostics[2]?.valid).toBe(false)
    expect(drinkBook.sageFeedback).toContain('жидкость')
    expect(readTea.valid).toBe(false)
    expect(readTea.slotDiagnostics[2]?.valid).toBe(false)
  })

  it('accepts all semantically compatible fillers without per-pair tables', () => {
    expect(validateAmuletSentence(ids('我喝茶'), 'F-svo').valid).toBe(true)
    expect(validateAmuletSentence(ids('他喝水'), 'F-svo').valid).toBe(true)
    expect(validateAmuletSentence(ids('我吃鱼'), 'F-svo').valid).toBe(true)
    expect(validateAmuletSentence(ids('你买米'), 'F-svo').valid).toBe(true)
    expect(validateAmuletSentence(ids('人看书'), 'F-svo').valid).toBe(true)
    expect(validateAmuletSentence(ids('我爱山'), 'F-svo').valid).toBe(true)
  })

  it('rejects food as a drink and tea as food', () => {
    expect(validateAmuletSentence(ids('我喝饭'), 'F-svo').valid).toBe(false)
    expect(validateAmuletSentence(ids('我吃茶'), 'F-svo').valid).toBe(false)
  })

  it('lets the adjective choose its subjects', () => {
    expect(validateAmuletSentence(ids('山很高'), 'F-degree').valid).toBe(true)
    expect(validateAmuletSentence(ids('风很大'), 'F-degree').valid).toBe(true)
    expect(validateAmuletSentence(ids('水很冷'), 'F-degree').valid).toBe(true)
    expect(validateAmuletSentence(ids('茶很热'), 'F-degree').valid).toBe(true)
    expect(validateAmuletSentence(ids('书很新'), 'F-degree').valid).toBe(true)
    expect(validateAmuletSentence(ids('茶很高'), 'F-degree').valid).toBe(false)
    expect(validateAmuletSentence(ids('风很小'), 'F-degree').valid).toBe(true)
  })

  it('does not compare a person with themselves', () => {
    expect(validateAmuletSentence(ids('我比我高'), 'F-comparison').valid).toBe(false)
    expect(validateAmuletSentence(ids('他比我高'), 'F-comparison').valid).toBe(true)
  })

  it('uses only precipitation after 下', () => {
    expect(validateAmuletSentence(ids('因为下风所以我不去'), 'F-cause').valid).toBe(false)
    expect(validateAmuletSentence(ids('因为下雨所以我不去'), 'F-cause').valid).toBe(true)
  })

  it('keeps the comparative construction working with its own roles', () => {
    expect(validateAmuletSentence(ids('他比我高'), 'F-comparison').valid).toBe(true)
    expect(validateAmuletSentence(ids('我比你高'), 'F-comparison').valid).toBe(true)
    expect(validateAmuletSentence(ids('她比我高'), 'F-comparison').valid).toBe(true)
    expect(validateAmuletSentence(ids('他比山高'), 'F-comparison').valid).toBe(false)
  })

  it('excludes weather from buying but keeps it as a thing', () => {
    expect(validateAmuletSentence(ids('我买雨'), 'F-svo').valid).toBe(false)
    expect(validateAmuletSentence(ids('我买风'), 'F-svo').valid).toBe(false)
    expect(validateAmuletSentence(ids('我爱风'), 'F-svo').valid).toBe(true)
  })

  it('does not describe people as sized', () => {
    expect(validateAmuletSentence(ids('我很大'), 'F-degree').valid).toBe(false)
    expect(validateAmuletSentence(ids('人很大'), 'F-degree').valid).toBe(false)
    expect(validateAmuletSentence(ids('我很高'), 'F-degree').valid).toBe(true)
  })

  it('restores 要 as a transitive predicate', () => {
    const result = validateAmuletSentence(ids('我要书'), 'F-svo')

    expect(result.valid).toBe(true)
    expect(result.translation).toBe('Я хочу книгу.')
  })

  it('limits 没 to verbs and modals, unlike 不', () => {
    expect(validateAmuletSentence(ids('我没冷'), 'F-negation').valid).toBe(false)
    expect(validateAmuletSentence(ids('我没高'), 'F-negation').valid).toBe(false)
    expect(validateAmuletSentence(ids('我没去'), 'F-negation').valid).toBe(true)
    expect(validateAmuletSentence(ids('我不冷'), 'F-negation').valid).toBe(true)
  })

  it('does not allow an intransitive predicate to take an object', () => {
    const result = validateAmuletSentence(ids('我去茶'), 'F-svo')

    expect(result.valid).toBe(false)
    expect(result.slotDiagnostics[2]?.valid).toBe(false)
  })

  it('keeps optional objects optional and reports a truthful freehand match', () => {
    const withoutObject = validateAmuletSentence(ids('我不喝'), 'F-negation')
    const freehand = validateAmuletLayout(ids('我喝茶'), null)

    expect(withoutObject.valid).toBe(true)
    expect(freehand.valid).toBe(true)
    expect(freehand.matchedFormula?.id).toBe('F-svo')
    expect(freehand.withoutStencil).toBe(true)
  })
})
