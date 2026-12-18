import type { SpellFormulaId } from '@dao-of-ink/data'
import { allCharacters, constructionLessons, constructions, customers, lexicon, partOfSpeechLessons, practiceSentences } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { pinyinSyllables, pinyinTextIssue } from './grammar-audit'
import { validateAmuletSentence } from './grammar-service'
import { evaluateFormula } from './parser'
import { applyToneSandhi } from './realizer'

const byGlyph = new Map(allCharacters.map(character => [character.char, character.id]))
const catalog = new Map(allCharacters.map(character => [character.char, character]))
const formulasById = new Map(constructions.map(formula => [formula.id, formula]))

function ids(text: string): string[] {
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

/** Прямой прогон реалайзера без подстановки авторских studyLine/formula переводов. */
function parse(text: string, formula: SpellFormulaId) {
  const definition = formulasById.get(formula)

  if (!definition)
    throw new Error(`Нет формулы ${formula}`)

  return evaluateFormula([...text].map(glyph => catalog.get(glyph) ?? null), definition)
}

function normalized(text: string): string {
  return text.toLowerCase().replace(/\s+/g, '').replace(/[.,!?;:，。！？；：]/g, '')
}

describe('G04: Russian realizer agreement (gender and person)', () => {
  it('agrees past verbs by agent gender', () => {
    expect(parse('他买了书', 'F-completed').translation).toBe('Он купил книгу.')
    expect(parse('她买了书', 'F-completed').translation).toBe('Она купила книгу.')
    expect(parse('她没去', 'F-negation').translation).toBe('Она не пошла.')
  })

  it('agrees possessive pronouns with the owned noun', () => {
    expect(parse('我的书', 'F-possession').translation).toBe('Моя книга.')
    expect(parse('我的茶', 'F-possession').translation).toBe('Мой чай.')
    expect(parse('我的药', 'F-possession').translation).toBe('Моё лекарство.')
    expect(parse('她的书', 'F-possession').translation).toBe('Её книга.')
  })

  it('uses epenthetic н before prepositions for 3rd person pronouns', () => {
    expect(parse('他有书', 'F-have').translation).toBe('У него есть книга.')
    expect(parse('她有书', 'F-have').translation).toBe('У неё есть книга.')
    expect(parse('我有书', 'F-have').translation).toBe('У меня есть книга.')
    expect(parse('他没有书', 'F-no-have').translation).toBe('У него нет книги.')
    expect(parse('她没有书', 'F-no-have').translation).toBe('У неё нет книги.')
  })

  it('agrees gendered modal predicates and keeps следует impersonal', () => {
    expect(parse('她必须上班', 'F-modal-intransitive').translation).toBe('Она должна пойти на работу.')
    expect(parse('他必须上班', 'F-modal-intransitive').translation).toBe('Он должен пойти на работу.')
    expect(parse('她愿意做饭', 'F-modal-intransitive').translation).toBe('Она готова приготовить еду.')
    expect(parse('他愿意合作', 'F-modal-intransitive').translation).toBe('Он готов сотрудничать.')
    expect(parse('我应该上课', 'F-modal-intransitive').translation).toBe('Мне следует позаниматься на уроке.')
    expect(parse('你应该上课', 'F-modal-intransitive').translation).toBe('Тебе следует позаниматься на уроке.')
  })

  it('agrees analytic and synthetic comparatives with the subject', () => {
    expect(parse('她比我忙', 'F-comparison').translation).toBe('Она более занята, чем я.')
    expect(parse('他比我忙', 'F-comparison').translation).toBe('Он более занят, чем я.')
    expect(parse('我比你高', 'F-comparison').translation).toBe('Я выше тебя.')
  })

  it('agrees plural-only nouns like 钟 (часы)', () => {
    expect(parse('钟很贵', 'F-long-degree').translation).toBe('Часы дорогие.')
    expect(parse('妹妹很聪明', 'F-long-degree').translation).toBe('Младшая сестра умна.')
  })

  it('agrees 越来越 predicates with the person and number of the subject', () => {
    expect(parse('我越来越高', 'F-yueyue').translation).toBe('Я становлюсь всё выше.')
    expect(parse('你越来越好', 'F-yueyue').translation).toBe('Ты становишься всё лучше.')
    expect(parse('他越来越高', 'F-yueyue').translation).toBe('Он становится всё выше.')
    expect(parse('她越来越好', 'F-yueyue').translation).toBe('Она становится всё лучше.')
    expect(parse('钟越来越贵', 'F-yueyue').translation).toBe('Часы становятся всё дороже.')
  })

  it('agrees 感兴趣 with plural-only objects', () => {
    const plural = ['钱', '棋', '水果', '钟', '泪', '柴', '岁月', '裤子', '宾客', '剪刀', '香水', '秤']
    const expected = ['деньги', 'шахматы', 'фрукты', 'часы', 'слёзы', 'дрова', 'годы', 'брюки', 'гости', 'ножницы', 'духи', 'весы']

    plural.forEach((object, index) => {
      expect(parse(`我对${object}感兴趣`, 'F-interest').translation).toBe(`Меня интересуют ${expected[index]}.`)
    })
    expect(parse('我对茶感兴趣', 'F-interest').translation).toBe('Меня интересует чай.')
    expect(parse('她对他感兴趣', 'F-interest').translation).toBe('Её интересует он.')
  })
})

describe('G04: aspect and tense', () => {
  it('contrasts completed 了 and experiential 过', () => {
    expect(parse('我吃了饺子', 'F-completed').translation).toBe('Я съел пельмень.')
    expect(parse('我吃过饺子', 'F-experience').translation).toBe('Я раньше ел пельмень.')
  })

  it('uses perfective forms in resultative and already-completed formulas', () => {
    expect(parse('我喝完茶', 'F-resultative').translation).toBe('Я выпил чай.')
    expect(parse('我学完汉字', 'F-resultative').translation).toBe('Я выучил иероглиф.')
    expect(parse('他已经回家了', 'F-already-completed').translation).toBe('Он уже вернулся домой.')
    expect(parse('她已经睡觉了', 'F-already-completed').translation).toBe('Она уже легла спать.')
    expect(parse('你已经起床了', 'F-already-completed').translation).toBe('Ты уже встал.')
    expect(parse('他已经下班了', 'F-already-completed').translation).toBe('Он уже закончил работу.')
  })

  it('chooses past, present or future tense from the time word', () => {
    expect(parse('昨天她喝茶', 'F-time').translation).toBe('Вчера она пила чай.')
    expect(parse('今天她喝茶', 'F-time').translation).toBe('Сегодня она пьёт чай.')
    expect(parse('明天她喝茶', 'F-time').translation).toBe('Завтра она будет пить чай.')
    expect(parse('下午他来', 'F-time').translation).toBe('После обеда он придёт.')
    expect(parse('刚才他关门', 'F-time').translation).toBe('Только что он закрыл дверь.')
    expect(parse('后天他看书', 'F-time').translation).toBe('Послезавтра он будет читать книгу.')
    expect(parse('以前他看书', 'F-time').translation).toBe('Раньше он читал книгу.')
    expect(parse('以后他看书', 'F-time').translation).toBe('Позже он будет читать книгу.')
    expect(parse('后天她喝茶', 'F-time').translation).toBe('Послезавтра она будет пить чай.')
    expect(parse('以前我买菜', 'F-time').translation).toBe('Раньше я покупал овощи.')
  })

  it('contrasts 不 (habitual/imperfective) and 没 (past)', () => {
    expect(parse('我不喝茶', 'F-negation').translation).toBe('Я не пью чай.')
    expect(parse('我没喝茶', 'F-negation').translation).toBe('Я не пил чай.')
    expect(parse('我没能', 'F-negation').translation).toBe('Я не мог.')
    expect(parse('我没想', 'F-negation').translation).toBe('Я не хотел.')
  })

  it('keeps aspect-sensitive senses for 买/洗/做/养/看', () => {
    expect(parse('她买菜', 'F-svo').translation).toBe('Она покупает овощи.')
    expect(parse('我先洗菜再做饭', 'F-xianzai').translation).toBe('Я сначала мою овощи, затем готовлю еду.')
    expect(parse('她养小猫', 'F-svo-long-object').translation).toBe('Она держит котёнка.')
    expect(parse('她看过电影', 'F-experience').translation).toBe('Она раньше смотрела фильм.')
  })

  it('uses natural Russian lexical senses for 迷路/毕业/打招呼/亮/毛笔/作业', () => {
    expect(parse('他迷路', 'F-intransitive').translation).toBe('Он сбивается с пути.')
    expect(parse('他毕业', 'F-intransitive').translation).toBe('Он заканчивает учёбу.')
    expect(parse('她打招呼', 'F-intransitive').translation).toBe('Она здоровается.')
    expect(parse('火很亮', 'F-degree').translation).toBe('Огонь яркий.')
    expect(parse('城市越来越亮', 'F-yueyue').translation).toBe('Город становится всё ярче.')
    expect(parse('她买毛笔', 'F-svo-long-object').translation).toBe('Она покупает кисть для письма.')
    expect(parse('我完成作业', 'F-svo-long-verb').translation).toBe('Я выполняю домашнее задание.')
    expect(parse('身体很健康', 'F-long-degree').translation).toBe('Тело крепкое.')
    expect(parse('天气越来越热', 'F-yueyue').translation).toBe('Погода становится всё жарче.')
  })
})

describe('G04: ellipsis of objects and repeated objects', () => {
  it('omits generic 吃饭/喝茶 objects when appropriate', () => {
    expect(parse('我不喝', 'F-negation').translation).toBe('Я не пью.')
    expect(parse('我不喝茶', 'F-negation').translation).toBe('Я не пью чай.')
    expect(parse('我在吃饭', 'F-progressive').translation).toBe('Я сейчас ем.')
    expect(parse('我在吃鱼', 'F-progressive').translation).toBe('Я сейчас ем рыбу.')
  })

  it('handles both objects of 先…再 without leaking the first object', () => {
    expect(parse('我先吃饭再喝茶', 'F-xianzai').translation).toBe('Я сначала ем, затем пью чай.')
    expect(parse('我先吃鱼再喝茶', 'F-xianzai').translation).toBe('Я сначала ем рыбу, затем пью чай.')
  })

  it('keeps a topicalized 把/被 object instead of omitting it', () => {
    expect(parse('饭被我吃了', 'F-bei').translation).toBe('Еду съел я.')
    expect(parse('饭被他吃了', 'F-bei').translation).toBe('Еду съел он.')
  })
})

describe('G04: particles 了/过/的/得/地', () => {
  it('keeps neutral-tone 了 le5 in pinyin and marks completion', () => {
    expect(parse('我喝了茶', 'F-completed').pinyin).toBe('wo3 he1 le5 cha2')
    expect(parse('我喝了茶', 'F-completed').translation).toBe('Я выпил чай.')
  })

  it('keeps neutral-tone 过 guo5 and marks experience', () => {
    expect(parse('我吃过饺子', 'F-experience').pinyin).toBe('wo3 chi1 guo5 jiao3 zi5')
    expect(parse('我吃过饺子', 'F-experience').translation).toBe('Я раньше ел пельмень.')
  })

  it('keeps neutral-tone 的 de5 in possession and asks whose', () => {
    expect(parse('我的书', 'F-possession').pinyin).toBe('wo3 de5 shu1')
    expect(parse('我的书', 'F-possession').translation).toBe('Моя книга.')
    expect(parse('谁的茶', 'F-possession').translation).toBe('Чей чай.')
    expect(parse('谁的书', 'F-possession').translation).toBe('Чья книга.')
    expect(parse('谁的毛笔', 'F-long-possession').translation).toBe('Чья кисть для письма.')
  })

  it('keeps neutral-tone 得 de5 in manner complements', () => {
    expect(parse('他写得很好', 'F-manner-de').pinyin).toBe('ta1 xie3 de5 hen3 hao3')
    expect(parse('他写得很好', 'F-manner-de').translation).toBe('Он пишет очень хорошо.')
    expect(parse('他写得很慢', 'F-manner-de').translation).toBe('Он пишет очень медленно.')
  })

  it('documents that adverbial 地 (de5) is absent from all game phrases', () => {
    const phraseTexts = [
      ...constructions.map(formula => formula.exampleChinese),
      ...practiceSentences.map(sentence => sentence.chinese),
      ...Object.values(constructionLessons).flatMap(lesson => lesson.examples.map(example => example.chinese)),
      ...customers.flatMap(customer => customer.studyLine ? [customer.studyLine.target] : []),
    ]

    expect(phraseTexts.filter(text => text.includes('地'))).toEqual([])
    expect(lexicon.find(entry => entry.id === 'L-di')?.pinyin).toBe('di4')
  })
})

describe('G04: negation', () => {
  it('keeps 不 before non-4th tones and sandhi bú before 4th tones', () => {
    expect(parse('我不去', 'F-negation').pinyin).toBe('wo3 bu2 qu4')
    expect(parse('我不喝茶', 'F-negation').pinyin).toBe('wo3 bu4 he1 cha2')
    expect(parse('我不累', 'F-negation').pinyin).toBe('wo3 bu2 lei4')
  })

  it('rejects 没 with adjectives and accepts 不', () => {
    expect(validateAmuletSentence(ids('我没累'), 'F-negation').valid).toBe(false)
    expect(validateAmuletSentence(ids('我没冷'), 'F-negation').valid).toBe(false)
    expect(validateAmuletSentence(ids('我不累'), 'F-negation').translationSource).toBe('study')
    expect(parse('我不冷', 'F-negation').translation).toBe('Я не холодный.')
    expect(parse('她不冷', 'F-negation').translation).toBe('Она не холодная.')
  })

  it('uses past forms of modals after 没 when available', () => {
    expect(parse('我没能', 'F-negation').translation).toBe('Я не мог.')
    expect(parse('我没想', 'F-negation').translation).toBe('Я не хотел.')
  })
})

describe('G04: classifiers and numerals', () => {
  it('enforces classifier frame constraints on 本 and 杯', () => {
    expect(validateAmuletSentence(ids('一本书'), 'F-measure').valid).toBe(true)
    expect(validateAmuletSentence(ids('一杯茶'), 'F-measure').valid).toBe(true)
    expect(validateAmuletSentence(ids('一本茶'), 'F-measure').valid).toBe(false)
    expect(validateAmuletSentence(ids('一杯书'), 'F-measure').valid).toBe(false)
  })

  it('agrees one/few/many numerals with nouns', () => {
    expect(parse('一本书', 'F-measure').translation).toBe('Одна книга.')
    expect(parse('两本书', 'F-measure').translation).toBe('Две книги.')
    expect(parse('五本书', 'F-measure').translation).toBe('Пять книг.')
    expect(parse('十本书', 'F-measure').translation).toBe('Десять книг.')
    expect(parse('三个苹果', 'F-measure').translation).toBe('Три яблока.')
    expect(parse('八个苹果', 'F-measure').translation).toBe('Восемь яблок.')
    expect(parse('一个人', 'F-measure').translation).toBe('Один человек.')
    expect(parse('三个人', 'F-measure').translation).toBe('Три человека.')
  })

  it('renders unit measures (杯/张/块) with correct case', () => {
    expect(parse('一杯茶', 'F-measure').translation).toBe('Одна чашка чая.')
    expect(parse('两杯茶', 'F-measure').translation).toBe('Две чашки чая.')
    expect(parse('九杯茶', 'F-measure').translation).toBe('Девять чашек чая.')
    expect(parse('两杯水', 'F-measure').translation).toBe('Две чашки воды.')
    expect(parse('两张纸', 'F-measure').translation).toBe('Два листа бумаги.')
    expect(parse('六块豆腐', 'F-measure').translation).toBe('Шесть кусков тофу.')
  })

  it('agrees classifier-only measures through the counted noun', () => {
    expect(parse('五辆车', 'F-measure').translation).toBe('Пять машин.')
    expect(parse('七条鱼', 'F-measure').translation).toBe('Семь рыб.')
    expect(parse('三条街', 'F-measure').translation).toBe('Три улицы.')
    expect(parse('三架飞机', 'F-measure').translation).toBe('Три самолёта.')
    expect(parse('三朵莲花', 'F-measure').translation).toBe('Три лотоса.')
    expect(parse('两幅画', 'F-measure').translation).toBe('Две картины.')
    expect(parse('四片树叶', 'F-measure').translation).toBe('Четыре листа дерева.')
  })
})

describe('G04: polyphonic characters (多音字)', () => {
  it('distinguishes 教 jiāo (teach) and 教 jiào (classroom)', () => {
    const teach = translate('先生教汉字')
    const room = translate('老师在教室')

    expect(teach.valid).toBe(true)
    expect(teach.pinyin).toBe('xian1 sheng5 jiao1 han4 zi4')
    expect(teach.translation).toBe('Господин преподаёт иероглиф.')
    expect(room.valid).toBe(true)
    expect(room.pinyin).toBe('lao3 shi1 zai4 jiao4 shi4')
    expect(room.translation).toBe('Учитель в классе.')
  })

  it('distinguishes 觉 jiào (sleep) and 觉 jué (think)', () => {
    const sleep = translate('我睡觉')
    const think = translate('我觉得')

    expect(sleep.valid).toBe(true)
    expect(sleep.pinyin).toBe('wo3 shui4 jiao4')
    expect(sleep.translation).toBe('Я сплю.')
    expect(think.valid).toBe(true)
    expect(think.pinyin).toBe('wo3 jue2 de5')
    expect(think.translation).toBe('Я считаю.')
  })

  it('distinguishes 长 cháng (long) and 长 zhǎng (grow)', () => {
    const grow = translate('他长大')
    const long = lexicon.find(entry => entry.id === 'L-chang')

    expect(grow.valid).toBe(true)
    expect(grow.pinyin).toBe('ta1 zhang3 da4')
    expect(grow.translation).toBe('Он вырастает.')
    expect(long?.pinyin).toBe('chang2')
    expect(long?.gloss.lemma).toBe('длинный')
    expect(catalog.get('长')?.pinyin).toContain('chang2')
    expect(catalog.get('长')?.pinyin).toContain('zhang3')
  })
})

describe('G04: neutral tone and tone sandhi', () => {
  it('writes neutral-tone particles with 5', () => {
    expect(translate('我的书').pinyin).toBe('wo3 de5 shu1')
    expect(translate('你喝茶吗').pinyin).toBe('ni3 he1 cha2 ma5?')
    expect(translate('我吃过饺子').pinyin).toBe('wo3 chi1 guo5 jiao3 zi5')
    expect(translate('他写得很好').pinyin).toBe('ta1 xie3 de5 hen3 hao3')
    expect(parse('我买了书', 'F-completed').pinyin).toBe('wo3 mai3 le5 shu1')
  })

  it('applies 不 sandhi only before 4th tone', () => {
    expect(translate('我不去').pinyin).toBe('wo3 bu2 qu4')
    expect(translate('我不喝茶').pinyin).toBe('wo3 bu4 he1 cha2')
    expect(translate('我不累').pinyin).toBe('wo3 bu2 lei4')
  })

  it('applies 一 sandhi across slot boundaries including neutral 个', () => {
    expect(parse('一本书', 'F-measure').pinyin).toBe('yi4 ben3 shu1')
    expect(parse('一个人', 'F-measure').pinyin).toBe('yi2 ge5 ren2')
    expect(translate('一个人').pinyin).toBe('yi2 ge5 ren2')
    expect(translate('我一边喝茶一边看书').pinyin).toContain('yi4 bian1')
  })

  it('does not apply 一 sandhi inside multi-syllable lexemes (医生/医院)', () => {
    expect(parse('她是医生', 'F-copula').pinyin).toBe('ta1 shi4 yi1 sheng1')
    expect(parse('我去医院', 'F-destination').pinyin).toBe('wo3 qu4 yi1 yuan4')
    expect(parse('老师去医院', 'F-destination').pinyin).toBe('lao3 shi1 qu4 yi1 yuan4')
    expect(parse('从学校到医院', 'F-from-to').pinyin).toBe('cong2 xue2 xiao4 dao4 yi1 yuan4')
    expect(validateAmuletSentence(ids('我是医生'), 'F-copula').pinyin).toBe('wo3 shi4 yi1 sheng1')
  })

  it('keeps underlying 3rd tones (no 3-3 spelling change) as house convention', () => {
    expect(parse('我比你高', 'F-comparison').pinyin).toBe('wo3 bi3 ni3 gao1')
    expect(parse('你好吗', 'F-question').valid).toBe(false)
  })

  it('applies tone sandhi through the realizer API only across allowed boundaries', () => {
    expect(applyToneSandhi(['yi1', 'ge5'])).toEqual(['yi2', 'ge5'])
    expect(applyToneSandhi(['bu4', 'qu4'])).toEqual(['bu2', 'qu4'])
    expect(applyToneSandhi(['yi1', 'sheng1', 'bu4', 'qu4'], [false, true, true]))
      .toEqual(['yi1', 'sheng1', 'bu2', 'qu4'])
  })
})

describe('G04: dictionary reading versus contextual reading', () => {
  it('reads 行 as xíng in the catalogue but háng in 银行', () => {
    expect(catalog.get('行')?.pinyin).toContain('xing2')
    expect(catalog.get('行')?.pinyin).toContain('hang2')
    expect(lexicon.find(entry => entry.id === 'L-u-94f6-884c')?.pinyin).toBe('yin2 hang2')
    const sentence = translate('她在银行', 'F-location')
    expect(sentence.pinyin).toBe('ta1 zai4 yin2 hang2')
    expect(sentence.translation).toBe('Она в банке.')
  })

  it('reads 乐 as lè in the catalogue but yuè in 音乐', () => {
    expect(catalog.get('乐')?.pinyin).toBe('le4')
    expect(lexicon.find(entry => entry.id === 'L-yinyue')?.pinyin).toBe('yin1 yue4')
    const sentence = translate('他喜欢音乐', 'F-svo-long-verb')
    expect(sentence.pinyin).toBe('ta1 xi3 huan5 yin1 yue4')
    expect(sentence.translation).toBe('Он любит музыку.')
  })

  it('reads 便 as biàn in the catalogue but pián in 便宜', () => {
    expect(catalog.get('便')?.pinyin).toBe('bian4')
    expect(lexicon.find(entry => entry.id === 'L-u-4fbf-5b9c')?.pinyin).toBe('pian2 yi5')
    const sentence = translate('菜很便宜')
    expect(sentence.pinyin).toBe('cai4 hen3 pian2 yi5')
    expect(sentence.translation).toBe('Блюдо дешёвое.')
  })

  it('reads 坊 as fāng in the catalogue but fáng in 工坊', () => {
    expect(catalog.get('坊')?.pinyin).toBe('fang1')
    expect(lexicon.find(entry => entry.id === 'L-u-5de5-574a')?.pinyin).toBe('gong1 fang2')
    const sentence = translate('工坊有工具')
    expect(sentence.pinyin).toBe('gong1 fang2 you3 gong1 ju4')
    expect(sentence.translation).toBe('В мастерской есть инструмент.')
  })

  it('reads 匙 as chí in the catalogue but shi in 钥匙', () => {
    expect(catalog.get('匙')?.pinyin).toBe('chi2')
    expect(lexicon.find(entry => entry.id === 'L-u-94a5-5319')?.pinyin).toBe('yao4 shi5')
    const sentence = translate('他寻找钥匙')
    expect(sentence.pinyin).toBe('ta1 xun2 zhao3 yao4 shi5')
    expect(sentence.translation).toBe('Он ищет ключи.')
  })

  it('reads 干 as gān in the dry-paper study line, not gàn', () => {
    const dry = customers.find(customer => customer.studyLine?.target === '干' && customer.studyLine.translation === 'сухой')
    expect(dry?.studyLine?.pinyin).toBe('gan1')
    expect(catalog.get('干')?.pinyin).toContain('gan4')
    expect(catalog.get('干')?.pinyin).toContain('gan1')
    expect(lexicon.find(entry => entry.id === 'L-gan-dry')?.pinyin).toBe('gan1')
  })

  it('documents every contextual reading that differs from the character catalogue', () => {
    const base = (value: string) => value.toLowerCase().replace(/ü/g, 'v').replace(/[1-5]/g, '')
    const mismatches: string[] = []
    const syllableCountIssues: string[] = []

    for (const entry of lexicon) {
      const glyphs = [...entry.form]
      const syllables = entry.pinyin.split(/\s+/)

      if (glyphs.length !== syllables.length) {
        syllableCountIssues.push(`${entry.id}:${entry.form}:${entry.pinyin}`)
        continue
      }

      glyphs.forEach((glyph, index) => {
        const variants = catalog.get(glyph)?.pinyin.split('/').map(part => part.trim()).filter(Boolean) ?? []

        if (variants.length > 0 && !variants.map(base).includes(base(syllables[index]!)))
          mismatches.push(`${entry.id}:${glyph}→${syllables[index]}`)
      })
    }

    expect(syllableCountIssues).toEqual([])
    expect(mismatches.sort()).toEqual([
      'L-shui-who:谁→shui2',
      'L-shuijiao:觉→jiao4',
      'L-u-4e50-5e08:乐→yue4',
      'L-u-4fbf-5b9c:便→pian2',
      'L-u-6696-548c:和→huo5',
      'L-u-94a5-5319:匙→shi5',
      'L-v-5f52-8fd8:还→huan2',
      'L-w-76ee-7684:的→di4',
      'L-yinyue:乐→yue4',
    ])
  })

  it('keeps contextual neutral 看看 and 码头 readings in game phrases', () => {
    const look = customers.find(customer => customer.id === 'NPC-road-03-1')
    expect(look?.studyLine?.pinyin).toBe('wo3 men5 qu4 shan1 shang4 kan4 kan5.')
    expect(translate('他在码头', 'F-location').pinyin).toBe('ta1 zai4 ma3 tou5')
    expect(translate('从街道到码头', 'F-from-to').pinyin).toBe('cong2 jie1 dao4 dao4 ma3 tou5')
    expect(translate('从街道到码头', 'F-from-to').translation).toBe('От улицы до причала.')
  })
})

describe('G04: automatic gloss is not passed off as authored translation', () => {
  it('marks exact study lines and formula examples with their source', () => {
    expect(translate('你喝茶吗', 'F-question').translationSource).toBe('study')
    expect(translate('我是老师', 'F-copula').translationSource).toBe('formula')
    expect(translate('我是老师', 'F-copula').translation).toBe('Я — учитель')
    expect(translate('他喝茶吗', 'F-question').translationSource).toBe('construction')
    expect(translate('他喝茶吗', 'F-question').translation).toBe('Он пьёт чай?')
  })

  it('does not return an authored translation for a rejected parse', () => {
    const broken = translate('山喝茶', 'F-svo')
    expect(broken.valid).toBe(false)
    expect(broken.translationSource).toBe('rough')
    expect(broken.translation).not.toBe('Гора пьёт чай.')
  })

  it('reviews the auto-generated cup study line and keeps a natural authored one', () => {
    const cup = translate('一杯水', 'F-measure')
    expect(cup.translationSource).toBe('study')
    expect(cup.translation).toBe('Стакан воды.')
    expect(parse('一杯水', 'F-measure').translation).toBe('Одна чашка воды.')
  })

  it('generated F-measure sentences are labelled construction, not study', () => {
    const generated = translate('五辆车', 'F-measure')
    expect(generated.translationSource).toBe('construction')
    expect(generated.translation).toBe('Пять машин.')
  })
})

describe('G04: machine checks across all phrase corpora', () => {
  it('keeps every fixed slot pinyin explicit so multi-reading characters never leak', () => {
    const missing: string[] = []

    for (const formula of constructions) {
      for (const slot of formula.slots) {
        if (slot.fixedForm && !slot.pinyin)
          missing.push(`${formula.id}:${slot.role}:${slot.fixedForm}`)
      }
    }

    expect(missing).toEqual([])
    expect(parse('因为下雨所以我不去', 'F-cause').pinyin).toBe('yin1 wei4 xia4 yu3 suo3 yi3 wo3 bu2 qu4')
  })

  it('keeps part-of-speech lesson pinyin well-formed and toned', () => {
    const issues: string[] = []

    for (const [role, lesson] of Object.entries(partOfSpeechLessons)) {
      for (const example of lesson?.examples ?? []) {
        const issue = pinyinTextIssue(example.chinese, example.pinyin)

        if (issue)
          issues.push(`${role}:${example.chinese}: ${issue}`)
      }
    }

    expect(issues).toEqual([])
  })

  it('matches authored pinyin with the realizer for all playable formula, lesson and practice rows', () => {
    const rows: { id: string, formula: SpellFormulaId, chinese: string, pinyin: string }[] = []

    for (const formula of constructions)
      rows.push({ id: `formula:${formula.id}`, formula: formula.id, chinese: formula.exampleChinese, pinyin: formula.examplePinyin })

    for (const [formulaId, lesson] of Object.entries(constructionLessons)) {
      for (const example of lesson.examples) {
        if (example.referenceOnly)
          continue

        rows.push({ id: `lesson:${formulaId}:${example.chinese}`, formula: formulaId as SpellFormulaId, chinese: example.chinese, pinyin: example.pinyin })
      }
    }

    for (let index = 0; index < practiceSentences.length; index++) {
      const sentence = practiceSentences[index]!
      rows.push({ id: `practice:${sentence.formulaId}:${index}:${sentence.chinese}`, formula: sentence.formulaId, chinese: sentence.chinese, pinyin: sentence.pinyin })
    }

    for (const customer of customers) {
      if (customer.requestKind !== 'amulet' || !customer.studyLine || !customer.requiredFormulaId)
        continue

      rows.push({ id: `study:${customer.id}`, formula: customer.requiredFormulaId as SpellFormulaId, chinese: customer.studyLine.target, pinyin: customer.studyLine.pinyin })
    }

    const problems: string[] = []

    for (const row of rows) {
      const definition = formulasById.get(row.formula)
      const characters = [...row.chinese].filter(glyph => /\p{Script=Han}/u.test(glyph))
      const cells = characters.map(glyph => catalog.get(glyph) ?? null)

      if (!definition || cells.some(cell => !cell)) {
        problems.push(`${row.id}: нет формулы или знака`)
        continue
      }

      const parsed = evaluateFormula(cells, definition)

      if (!parsed.valid) {
        problems.push(`${row.id}: invalid (${parsed.firstError})`)
        continue
      }

      if (!pinyinSyllables(parsed.pinyin)) {
        problems.push(`${row.id}: неразобранный пиньинь реалайзера «${parsed.pinyin}»`)
        continue
      }

      if (normalized(parsed.pinyin) !== normalized(row.pinyin))
        problems.push(`${row.id}: authored=${row.pinyin} realizer=${parsed.pinyin}`)
    }

    expect(problems).toEqual([])
    expect(rows.length).toBeGreaterThan(1800)
  })
})
