import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { validateAmuletSentence } from './grammar-service'

function ids(text: string): string[] {
  const byGlyph = new Map(allCharacters.map(character => [character.char, character.id]))

  return [...text].map((glyph) => {
    const id = byGlyph.get(glyph)

    if (!id)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return id
  })
}

function translate(text: string, formula: SpellFormulaId | null = null) {
  return validateAmuletSentence(ids(text), formula)
}

describe('Sentence-level Russian gloss', () => {
  it('agrees the verb with the agent instead of gluing dictionary forms', () => {
    expect(translate('我喝茶', 'F-svo').translation).toBe('Я пью чай.')
    expect(translate('他喝水', 'F-svo').translation).toBe('Он пьёт воду.')
    expect(translate('人看书', 'F-svo').translation).toBe('Человек читает книгу.')
    expect(translate('我吃鱼', 'F-svo').translation).toBe('Я ем рыбу.')
    expect(translate('你买米', 'F-svo').translation).toBe('Ты покупаешь рис.')
  })

  it('selects a verb sense by the object', () => {
    expect(translate('我看书', 'F-svo').translation).toBe('Я читаю книгу.')
    expect(translate('我看鱼', 'F-svo').translation).toBe('Я смотрю на рыбу.')
    expect(translate('你看鱼吗', 'F-question').translation).toBe('Ты смотришь на рыбу?')
    expect(translate('我要看鱼', 'F-modal').translation).toBe('Я хочу посмотреть на рыбу.')
    expect(translate('他在看鱼', 'F-progressive').translation).toBe('Он сейчас смотрит на рыбу.')
  })

  it('uses a reflexive pronoun when agent and patient are the same', () => {
    expect(translate('我爱我', 'F-svo').translation).toBe('Я люблю себя.')
    expect(translate('你爱你', 'F-svo').translation).toBe('Ты любишь себя.')
  })

  it('does not show a curated translation for an invalid selected formula', () => {
    const result = translate('山很高', 'F-svo')

    expect(result.valid).toBe(false)
    expect(result.translationSource).toBe('rough')
    expect(result.translation).not.toBe('Гора высокая.')
  })

  it('marks 没 as past tense', () => {
    expect(translate('我没去', 'F-negation').translation).toBe('Я не пошёл.')
    expect(translate('她没去', 'F-negation').translation).toBe('Она не пошла.')
    expect(translate('我没喝水', 'F-negation').translation).toBe('Я не пил воду.')
  })

  it('supports negation and optional objects', () => {
    expect(translate('我不去', 'F-negation').translation).toBe('Я не иду.')
    expect(translate('我不喝茶', 'F-negation').translation).toBe('Я не пью чай.')
    expect(translate('我不喝', 'F-negation').translation).toBe('Я не пью.')
    expect(translate('我不冷', 'F-negation').translation).toBe('Я не холодный.')
    expect(translate('她不冷', 'F-negation').translation).toBe('Она не холодная.')
  })

  it('agrees a predicative adjective with the subject gender', () => {
    expect(translate('门很高', 'F-degree').translation).toBe('Дверь высокая.')
    expect(translate('书很新', 'F-degree').translation).toBe('Книга новая.')
    expect(translate('水很冷', 'F-degree').translation).toBe('Вода холодная.')
    expect(translate('风很大', 'F-degree').translation).toBe('Ветер сильный.')
  })

  it('uses the possessed noun for the possessive pronoun gender', () => {
    expect(translate('我的书', 'F-possession').translation).toBe('Моя книга')
    expect(translate('我的茶', 'F-possession').translation).toBe('Мой чай')
    expect(translate('她的书', 'F-possession').translation).toBe('Её книга.')
    expect(translate('他的水', 'F-possession').translation).toBe('Его вода.')
  })

  it('turns 比 into a Russian comparative with a genitive target', () => {
    expect(translate('他比我高', 'F-comparison').translation).toBe('Он выше меня.')
    expect(translate('我比你高', 'F-comparison').translation).toBe('Я выше тебя.')
    expect(translate('她比我高', 'F-comparison').translation).toBe('Она выше меня.')
  })

  it('uses construction-specific verb forms for modal and progressive', () => {
    expect(translate('我要买书', 'F-modal').translation).toBe('Я хочу купить книгу.')
    expect(translate('他要喝茶', 'F-modal').translation).toBe('Он хочет выпить чай.')
    expect(translate('他能看书', 'F-modal').translation).toBe('Он может читать книгу.')
    expect(translate('她会买书', 'F-modal').translation).toBe('Она умеет покупать книгу.')
    expect(translate('他在吃饭', 'F-progressive').translation).toBe('Он сейчас ест.')
    expect(translate('我在喝茶', 'F-progressive').translation).toBe('Я сейчас пью чай.')
  })

  it('renders cause, concession and condition as whole clauses', () => {
    expect(translate('因为下雨所以我不去', 'F-cause').translation).toBe('Из-за дождя я не пойду.')
    expect(translate('虽然下雨但我还去', 'F-concession').translation).toBe('Хотя идёт дождь, я всё равно пойду.')
    expect(translate('如果下雨我就不去', 'F-conditional').translation).toBe('Если пойдёт дождь, я не пойду.')

    expect(translate('因为下雪所以我不走', 'F-cause').translation).toBe('Из-за снега я не уйду.')
    expect(translate('虽然下雪但我还走', 'F-concession').translation).toBe('Хотя идёт снег, я всё равно уйду.')
    expect(translate('如果下雪我就不走', 'F-conditional').translation).toBe('Если пойдёт снег, я не уйду.')
  })

  it('prefers a curated lesson reading when the exact sentence exists', () => {
    const result = translate('你喝茶吗', 'F-question')

    expect(result.translation).toBe('Ты пьёшь чай?')
    expect(result.translationSource).toBe('study')
  })

  it('does not pretend an invalid sentence has a sentence-level translation', () => {
    const result = translate('山喝茶', 'F-svo')

    expect(result.valid).toBe(false)
    expect(result.translationSource).toBe('rough')
    expect(result.translation).not.toContain('Гора пьёт')
  })

  it('applies 不 tone sandhi in composed pinyin', () => {
    expect(translate('我不去', 'F-negation').pinyin).toBe('wo3 bu2 qu4')
    expect(translate('我不喝茶', 'F-negation').pinyin).toBe('wo3 bu4 he1 cha2')
    expect(translate('我喝茶', 'F-svo').pinyin).toBe('wo3 he1 cha2')
  })

  it('keeps the neutral tones of 的 and 吗', () => {
    expect(translate('我的书', 'F-possession').pinyin).toContain('de5')
    expect(translate('你喝茶吗', 'F-question').pinyin).toContain('ma5')
  })
})
