import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters } from '@dao-of-ink/data'
import { lexicon, QUERY } from '@dao-of-ink/data/grammar'
import { describe, expect, it } from 'bun:test'
import { validateAmuletSentence } from './grammar-service'
import { getLexemeByForm } from './lexicon-service'
import { matchesQuery } from './unification'

const byGlyph = new Map(allCharacters.map(character => [character.char, character.id]))

function ids(text: string): string[] {
  return [...text].map((glyph) => {
    const id = byGlyph.get(glyph)

    if (!id)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return id
  })
}

function valid(text: string, formulaId: SpellFormulaId): boolean {
  return validateAmuletSentence(ids(text), formulaId).valid
}

function pair(text: string, formulaId: SpellFormulaId, expected: boolean) {
  return {
    text,
    formulaId,
    valid: valid(text, formulaId),
    expected,
  }
}

describe('Lexicon frames, semantic classes and slot widths', () => {
  it('keeps three-character verbs reachable in the intransitive slot without widening it to a wildcard', () => {
    const cases = [
      pair('我开玩笑', 'F-intransitive', true),
      pair('我打招呼', 'F-intransitive', true),
      pair('我喝', 'F-intransitive', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('uses three-character widths for places, persons and compound subjects', () => {
    const cases = [
      pair('我去图书馆', 'F-destination', true),
      pair('我在图书馆', 'F-location', true),
      pair('图书馆有书', 'F-existential', true),
      pair('从图书馆到火车站', 'F-from-to', true),
      pair('书法家喝茶', 'F-svo-long-agent', true),
      pair('图书馆很大', 'F-long-degree', true),
      pair('书法家很高', 'F-long-degree', true),
      pair('我是书法家', 'F-copula', true),
      pair('书法家是艺术家', 'F-copula', true),
      pair('我有自行车', 'F-have', true),
      pair('我在茶', 'F-location', false),
      pair('茶很高', 'F-long-degree', false),
      pair('茶很大', 'F-long-degree', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('allows a one-character subject with a two-character adjective and keeps adjective frames strict', () => {
    const cases = [
      pair('我很开心', 'F-long-degree', true),
      pair('房间很干净', 'F-long-degree', true),
      pair('教室很安静', 'F-long-degree', true),
      pair('身体很健康', 'F-long-degree', true),
      pair('问题很容易', 'F-long-degree', true),
      pair('她很漂亮', 'F-long-degree', true),
      pair('他很聪明', 'F-long-degree', true),
      pair('图书馆很方便', 'F-long-degree', true),
      pair('我很干净', 'F-long-degree', false),
      pair('书很健康', 'F-long-degree', false),
      pair('我很容易', 'F-long-degree', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('gives the 22 three-character words the semantic tags needed by adjective frames', () => {
    const threeChar = lexicon.filter(lexeme => [...lexeme.form].length === 3)

    expect(threeChar).toHaveLength(22)

    const cases = [
      pair('图书馆很新', 'F-long-degree', true),
      pair('自行车很新', 'F-long-degree', true),
      pair('出租车很大', 'F-long-degree', true),
      pair('纪念品很新', 'F-long-degree', true),
      pair('明信片很新', 'F-long-degree', true),
      pair('笔记本很新', 'F-long-degree', true),
      pair('西红柿很大', 'F-long-degree', true),
      pair('茶很大', 'F-long-degree', false),
      pair('茶很美', 'F-long-degree', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('restores reduced verb frames with explicit positive and negative object pairs', () => {
    const cases = [
      pair('我认识老师', 'F-svo-long-verb', true),
      pair('我认识茶', 'F-svo-long-verb', false),
      pair('我准备书', 'F-svo-long-verb', true),
      pair('我准备老师', 'F-svo-long-verb', false),
      pair('我学习中文', 'F-svo-long-verb', true),
      pair('我练习汉字', 'F-svo-long-verb', true),
      pair('我告诉老师', 'F-svo-long-verb', true),
      pair('我告诉茶', 'F-svo-long-verb', false),
      pair('我戴帽子', 'F-svo-long-object', true),
      pair('我戴电脑', 'F-svo-long-object', false),
      pair('我脱裤子', 'F-svo-long-object', true),
      pair('我脱电脑', 'F-svo-long-object', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('covers natural objects of collocation frames without accepting arbitrary nouns', () => {
    const cases = [
      pair('我打开电视', 'F-svo-long-verb', true),
      pair('我打开茶', 'F-svo-long-verb', false),
      pair('我洗车', 'F-svo', true),
      pair('我洗书', 'F-svo', false),
      pair('我切西瓜', 'F-svo-long-object', true),
      pair('我切电视', 'F-svo-long-object', false),
      pair('我穿裤子', 'F-svo-long-object', true),
      pair('我穿电脑', 'F-svo-long-object', false),
      pair('我等车', 'F-svo', true),
      pair('我等茶', 'F-svo', false),
      pair('我喜欢图书馆', 'F-svo-long-verb', true),
      pair('我喜欢电影', 'F-svo-long-verb', true),
      pair('我整理房间', 'F-svo-long-verb', true),
      pair('我整理老师', 'F-svo-long-verb', false),
      pair('天气很好', 'F-long-degree', true),
      pair('我看山', 'F-svo', true),
      pair('我看茶', 'F-svo', false),
      pair('房间很暗', 'F-long-degree', true),
      pair('茶很苦', 'F-long-degree', true),
      pair('饭店很贵', 'F-long-degree', true),
      pair('我接电话', 'F-svo-long-object', true),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('keeps locative gloss forms complete for every place lexeme', () => {
    const places = lexicon.filter(lexeme => lexeme.pos.includes('noun') && lexeme.sem.includes('place'))
    const missing = places
      .filter(lexeme => !lexeme.gloss.forms.loc || !lexeme.gloss.forms.goal)
      .map(lexeme => lexeme.id)

    expect(places.length).toBeGreaterThanOrEqual(125)
    expect(missing).toEqual([])

    const cases = [
      pair('我在超市', 'F-location', true),
      pair('我去超市', 'F-destination', true),
      pair('我在茶', 'F-location', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('excludes impersonal weather verbs from the personal negation predicate', () => {
    expect(matchesQuery(getLexemeByForm('下雨')!, QUERY.predicateState)).toBe(false)
    expect(matchesQuery(getLexemeByForm('下雪')!, QUERY.predicateState)).toBe(false)
    expect(matchesQuery(getLexemeByForm('喝')!, QUERY.predicateState)).toBe(true)
    expect(valid('我不去', 'F-negation')).toBe(true)
  })

  it('excludes bound morphemes from formula slots while keeping compound words', () => {
    const cases = [
      pair('我喝啤', 'F-svo', false),
      pair('我买裤', 'F-svo', false),
      pair('我喝啤酒', 'F-svo-long-object', true),
      pair('我买裤子', 'F-svo-long-object', true),
      pair('我喝咖', 'F-svo', false),
      pair('我喝咖啡', 'F-svo-long-object', true),
      pair('我买瘫', 'F-svo', false),
      pair('我买帮', 'F-svo', false),
      pair('我买害', 'F-svo', false),
      pair('我买仇', 'F-svo', false),
      pair('瘫很贵', 'F-long-degree', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))

    const diagnostic = validateAmuletSentence(ids('我买瘫'), 'F-svo')
    expect(diagnostic.valid).toBe(false)
    expect(diagnostic.slotDiagnostics.some(item => item.message?.includes('только в составе слова'))).toBe(true)
  })

  it('separates 穿 from 戴/脱 for hats, gloves and other clothing', () => {
    const cases = [
      pair('我穿裤子', 'F-svo-long-object', true),
      pair('我穿手套', 'F-svo-long-object', false),
      pair('我穿帽子', 'F-svo-long-object', false),
      pair('我戴手套', 'F-svo-long-object', true),
      pair('我戴帽子', 'F-svo-long-object', true),
      pair('我戴帽', 'F-svo', true),
      pair('我脱帽', 'F-svo', true),
      pair('我脱手套', 'F-svo-long-object', true),
      pair('我戴电脑', 'F-svo-long-object', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('covers natural objects of 学习 and 练习 without accepting a bare book', () => {
    const cases = [
      pair('我学习中文', 'F-svo-long-verb', true),
      pair('我学习音乐', 'F-svo-long-verb', true),
      pair('我学习书法', 'F-svo-long-verb', true),
      pair('我学习书', 'F-svo-long-verb', false),
      pair('我练习汉字', 'F-svo-long-verb', true),
      pair('我练习书法', 'F-svo-long-verb', true),
      pair('我练习音乐', 'F-svo-long-verb', true),
      pair('我练习书', 'F-svo-long-verb', false),
      pair('我交流文化', 'F-svo-long-verb', true),
      pair('我交流中文', 'F-svo-long-verb', false),
      pair('我参加比赛', 'F-svo-long-verb', true),
      pair('我参加考试', 'F-svo-long-verb', true),
      pair('我参加课', 'F-svo-long-verb', true),
      pair('我参加电视', 'F-svo-long-verb', false),
      pair('我参加茶', 'F-svo-long-verb', false),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })

  it('rejects non-collocating objects of 练习 and accepts 画 (L-FIX3)', () => {
    const cases = [
      pair('我练习画', 'F-svo-long-verb', true),
      pair('我练习字', 'F-svo-long-verb', true),
      pair('我练习词语', 'F-svo-long-verb', true),
      pair('我练习句子', 'F-svo-long-verb', true),
      pair('我练习课文', 'F-svo-long-verb', true),
      pair('我练习什么', 'F-svo-long-verb', true),
      pair('我练习故事', 'F-svo-long-verb', false),
      pair('我练习文章', 'F-svo-long-verb', false),
      pair('我练习新闻', 'F-svo-long-verb', false),
      pair('我练习地址', 'F-svo-long-verb', false),
      pair('我练习号码', 'F-svo-long-verb', false),
      pair('我练习词典', 'F-svo-long-verb', false),
      pair('我练习课本', 'F-svo-long-verb', false),
      pair('我练习笔记本', 'F-svo-long-verb', false),
      pair('我练习书法家', 'F-svo-long-verb', false),
      pair('我练习艺术家', 'F-svo-long-verb', false),
      pair('我参加聚会', 'F-svo-long-verb', true),
      pair('你参加什么', 'F-svo-long-verb', true),
    ]

    expect(cases).toEqual(cases.map(item => ({ ...item, valid: item.expected })))
  })
})
