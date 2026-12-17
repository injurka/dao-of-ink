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

  it('selects Russian government and glosses for verbs with non-accusative objects (L-FIX1/L-FIX2)', () => {
    expect(translate('我学习中文', 'F-svo-long-verb').translation).toBe('Я изучаю китайский язык.')
    expect(translate('我练习汉字', 'F-svo-long-verb').translation).toBe('Я отрабатываю иероглиф.')
    expect(translate('我准备书', 'F-svo-long-verb').translation).toBe('Я подготавливаю книгу.')
    expect(translate('我告诉老师', 'F-svo-long-verb').translation).toBe('Я говорю учителю.')
    expect(translate('我帮助老师', 'F-svo-long-verb').translation).toBe('Я помогаю учителю.')
    expect(translate('我回答老师', 'F-svo-long-verb').translation).toBe('Я отвечаю учителю.')
    expect(translate('我回答问题', 'F-svo-long-verb').translation).toBe('Я отвечаю на вопрос.')
    expect(translate('我同意老师', 'F-svo-long-verb').translation).toBe('Я соглашаюсь с учителем.')
    expect(translate('我反对老师', 'F-svo-long-verb').translation).toBe('Я возражаю учителю.')
    expect(translate('我参加比赛', 'F-svo-long-verb').translation).toBe('Я участвую в соревновании.')
    expect(translate('我到达中国', 'F-svo-long-verb').translation).toBe('Я прибываю в Китай.')
    expect(translate('我进入房间', 'F-svo-long-verb').translation).toBe('Я вхожу в комнату.')
    expect(translate('我返回中国', 'F-svo-long-verb').translation).toBe('Я возвращаюсь в Китай.')
    expect(translate('我变成老师', 'F-svo-long-verb').translation).toBe('Я превращаюсь в учителя.')
    expect(translate('我属于公司', 'F-svo-long-verb').translation).toBe('Я принадлежу компании.')
    expect(translate('我交流文化', 'F-svo-long-verb').translation).toBe('Я обмениваюсь культурой.')
    expect(translate('我预习书', 'F-svo-long-verb').translation).toBe('Я заранее изучаю книгу.')
    expect(translate('我接电话', 'F-svo-long-object').translation).toBe('Я отвечаю по телефону.')
    expect(translate('我接老师', 'F-svo-long-object').translation).toBe('Я встречаю учителя.')
    expect(translate('我打开电视', 'F-svo-long-verb').translation).toBe('Я включаю телевизор.')
    expect(translate('我打开书', 'F-svo-long-verb').translation).toBe('Я открываю книгу.')
    expect(translate('我帮助我', 'F-svo-long-verb').translation).toBe('Я помогаю себе.')
  })

  it('uses idiomatic glosses for phone, agreement, exchange, practice and joining (L-FIX2)', () => {
    expect(translate('我接手机', 'F-svo-long-object').translation).toBe('Я отвечаю по телефону.')
    expect(translate('我接书', 'F-svo').translation).toBe('Я беру книгу.')
    expect(translate('我同意你', 'F-svo-long-verb').translation).toBe('Я соглашаюсь с тобой.')
    expect(translate('我同意我', 'F-svo-long-verb').translation).toBe('Я соглашаюсь с собой.')
    expect(translate('我练习音乐', 'F-svo-long-verb').translation).toBe('Я занимаюсь музыкой.')
    expect(translate('我练习书法', 'F-svo-long-verb').translation).toBe('Я занимаюсь каллиграфией.')
    expect(translate('我练习中文', 'F-svo-long-verb').translation).toBe('Я занимаюсь китайским языком.')
    expect(translate('我参加会议', 'F-svo-long-verb').translation).toBe('Я участвую в совещании.')
    expect(translate('我参加考试', 'F-svo-long-verb').translation).toBe('Я сдаю экзамен.')
    expect(translate('我参加课', 'F-svo-long-verb').translation).toBe('Я посещаю урок.')
  })

  it('uses со/во and н- with prepositions and narrows 练习 to natural objects (L-FIX3)', () => {
    expect(translate('我同意他', 'F-svo-long-verb').translation).toBe('Я соглашаюсь с ним.')
    expect(translate('我同意她', 'F-svo-long-verb').translation).toBe('Я соглашаюсь с ней.')
    expect(translate('他同意她', 'F-svo-long-verb').translation).toBe('Он соглашается с ней.')
    expect(translate('老师同意我', 'F-svo-long-verb').translation).toBe('Учитель соглашается со мной.')
    expect(translate('我同意哥哥', 'F-svo-long-verb').translation).toBe('Я соглашаюсь со старшим братом.')
    expect(translate('我同意姐姐', 'F-svo-long-verb').translation).toBe('Я соглашаюсь со старшей сестрой.')
    expect(translate('我同意姐', 'F-svo-long-verb').translation).toBe('Я соглашаюсь со старшей сестрой.')
    expect(translate('她同意他', 'F-svo-long-verb').translation).toBe('Она соглашается с ним.')
    expect(translate('谁同意我', 'F-svo-long-verb').translation).toBe('Кто соглашается со мной.')
    expect(translate('我同意这', 'F-svo-long-verb').translation).toBe('Я соглашаюсь с этим.')
    expect(translate('我同意我', 'F-svo-long-verb').translation).toBe('Я соглашаюсь с собой.')
    expect(translate('我同意什么', 'F-svo-long-verb').translation).toBe('Я соглашаюсь с чем.')
    expect(translate('我参加聚会', 'F-svo-long-verb').translation).toBe('Я участвую во встрече.')
    expect(translate('我参加比赛', 'F-svo-long-verb').translation).toBe('Я участвую в соревновании.')
    expect(translate('我变成什么', 'F-svo-long-verb').translation).toBe('Я превращаюсь во что.')
    expect(translate('我练习画', 'F-svo-long-verb').translation).toBe('Я занимаюсь живописью.')
    expect(translate('我练习词语', 'F-svo-long-verb').translation).toBe('Я отрабатываю слово.')
    expect(translate('我练习句子', 'F-svo-long-verb').translation).toBe('Я отрабатываю предложение.')
    expect(translate('我练习课文', 'F-svo-long-verb').translation).toBe('Я отрабатываю учебный текст.')
    expect(translate('我练习汉字', 'F-svo-long-verb').translation).toBe('Я отрабатываю иероглиф.')
  })

  it('chooses 烧 senses by object instead of burning water and food (L-FIX1)', () => {
    expect(translate('我烧水', 'F-svo').translation).toBe('Я кипячу воду.')
    expect(translate('我烧菜', 'F-svo').translation).toBe('Я готовлю блюдо.')
    expect(translate('我烧茶', 'F-svo').translation).toBe('Я кипячу чай.')
    expect(translate('我烧饭', 'F-svo').translation).toBe('Я готовлю еду.')
    expect(translate('我烧书', 'F-svo').translation).toBe('Я жгу книгу.')
  })

  it('agrees plural-only nouns with plural adjectives and possessives (L-FIX1)', () => {
    expect(translate('钟很贵', 'F-long-degree').translation).toBe('Часы дорогие.')
    expect(translate('钟很大', 'F-long-degree').translation).toBe('Часы большие.')
    expect(translate('钱很贵', 'F-degree').translation).toBe('Деньги дорогие.')
    expect(translate('裤子很贵', 'F-long-degree').translation).toBe('Брюки дорогие.')
    expect(translate('我的钟', 'F-possession').translation).toBe('Мои часы.')
    expect(translate('我的钱', 'F-possession').translation).toBe('Мои деньги.')
  })

  it('separates pinyin syllables for lexemes with glued readings (L-FIX1)', () => {
    expect(translate('女人喝茶', 'F-svo-long-agent').pinyin).toBe('nv3 ren2 he1 cha2')
    expect(translate('结果很好', 'F-long-degree').pinyin).toBe('jie2 guo3 hen3 hao3')
  })
})
