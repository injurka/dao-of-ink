import { dictionaryNotes, lexicon } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'

const REQUIRED: Record<string, readonly string[]> = {
  noun: ['nom', 'gen', 'dat', 'acc'],
  verb: ['inf', 'infModal', 'pres1', 'pres2', 'pres3', 'pastM', 'pastF'],
  modal_verb: ['pres1', 'pres2', 'pres3'],
  adjective: ['predM', 'predF', 'predN', 'predPl', 'comp'],
  pronoun: ['nom', 'acc'],
  adverb: ['adv'],
  time_word: ['adv'],
}

const lexeme = (id: string) => lexicon.find(entry => entry.id === id)!

describe('lexicon gloss forms', () => {
  it('keeps the L01-1 batch readings, translations and Russian forms consistent', () => {
    expect(lexeme('L-c-820d')).toMatchObject({ form: '舍', pinyin: 'she4' })
    expect(lexeme('L-c-755c').gloss.forms.acc).toBe('домашний скот')
    expect(lexeme('L-c-9e64').gloss.forms.acc).toBe('журавля')
    expect(lexeme('L-w-9999-6c34').gloss.forms.acc).toBe('духи')
    expect(lexeme('L-a-9ad8-7ea7').gloss.forms).toMatchObject({
      predM: 'высший',
      predF: 'высшая',
      predN: 'высшее',
      comp: 'выше',
    })
    expect(lexeme('L-yi-chair').gloss).toMatchObject({
      lemma: 'стул',
      gender: 'm',
      forms: { nom: 'стул', gen: 'стула', dat: 'стулу', acc: 'стул' },
    })
    expect(lexeme('L-v-5f00-8f66').gloss).toMatchObject({
      lemma: 'вести машину',
      forms: { inf: 'вести машину', pres1: 'веду машину', pastF: 'вела машину' },
    })
    expect(lexeme('L-v-671f-5f85').gloss.forms).toMatchObject({ infModal: 'ожидать', fut1: 'буду ожидать' })
    expect(lexeme('L-v-671f-5f85').gloss.forms.completedM).toBeUndefined()
    expect(lexeme('L-v-9700-8981').gloss.forms).toMatchObject({ infModal: 'нуждаться', fut1: 'буду нуждаться' })
    expect(lexeme('L-v-9700-8981').gloss.forms.fut3).not.toBe('понадобится')
    expect(lexeme('L-w-51fa-5dee')).toMatchObject({
      form: '出差',
      pos: ['verb'],
      sem: ['travel'],
      gloss: { lemma: 'отправляться в командировку', forms: { inf: 'отправляться в командировку' } },
    })
  })

  it('keeps the L01-2 batch readings, genders and Russian forms consistent', () => {
    expect(lexeme('L-c-4f5b')).toMatchObject({ form: '佛', pinyin: 'fo2' })
    expect(lexeme('L-c-66f2')).toMatchObject({ form: '曲', pinyin: 'qu3' })
    expect(lexeme('L-bao-bag').gloss).toMatchObject({ lemma: 'сумка', gender: 'f' })
    expect(lexeme('L-c-7ae0').gloss).toMatchObject({ lemma: 'глава', gender: 'f' })
    expect(lexeme('L-c-518c').gloss.forms.acc).toBe('том')
    expect(lexeme('L-c-8230').gloss.forms.acc).toBe('военный корабль')
    expect(lexeme('L-a-6fc0-52a8').gloss).toMatchObject({
      lemma: 'взволнованный',
      forms: {
        predM: 'взволнованный',
        predF: 'взволнованная',
        predN: 'взволнованное',
        comp: 'взволнованнее',
      },
    })
    expect(lexeme('L-v-722c-5c71').gloss).toMatchObject({
      lemma: 'подниматься в горы',
      forms: {
        inf: 'подниматься в горы',
        infModal: 'подняться в горы',
        pres1: 'поднимаюсь в горы',
        pastF: 'поднималась в горы',
        fut1: 'поднимусь в горы',
      },
    })
    expect(lexeme('L-v-79bb-5f00').gloss).toMatchObject({
      lemma: 'покидать',
      forms: {
        inf: 'покидать',
        infModal: 'покинуть',
        pres1: 'покидаю',
        pastM: 'покидал',
        completedF: 'покинула',
        fut3: 'покинет',
      },
    })
    expect(lexeme('L-yundong').gloss.forms).toMatchObject({
      inf: 'заниматься спортом',
      infModal: 'заняться спортом',
      fut1: 'буду заниматься спортом',
      fut3: 'будет заниматься спортом',
      pastF: 'занималась спортом',
    })
    expect(lexeme('L-u-4e0a-8bfe').gloss.forms.infModal).toBe('позаниматься на уроке')
  })

  it('keeps the L01-3 batch readings, translations and Russian forms consistent', () => {
    expect(lexeme('L-c-72c8').gloss.forms.acc).toBe('легендарного зверя')
    expect(lexeme('L-c-8f9b')).toMatchObject({
      form: '辛',
      pinyin: 'xin1',
      pos: ['adjective'],
      gloss: {
        lemma: 'горький',
        forms: { predM: 'горький', predF: 'горькая', predN: 'горькое', comp: 'горче' },
      },
    })
    expect(lexeme('L-f-7ed9').gloss).toMatchObject({ lemma: 'для', forms: { inv: 'для' } })
    expect(lexeme('L-v-9a91-8f66').gloss).toMatchObject({
      lemma: 'ехать на велосипеде',
      forms: { inf: 'ехать на велосипеде', infModal: 'поехать на велосипеде', pres1: 'еду на велосипеде' },
    })
    expect(lexeme('L-v-63e1-624b').gloss).toMatchObject({
      lemma: 'пожимать руку',
      forms: { inf: 'пожимать руку', infModal: 'пожать руку', pres1: 'пожимаю руку', fut3: 'пожмёт руку' },
    })
    expect(lexeme('L-v-7ed3-5a5a').gloss).toMatchObject({
      lemma: 'вступать в брак',
      forms: { inf: 'вступать в брак', infModal: 'вступить в брак', pastF: 'вступала в брак', fut1: 'вступлю в брак' },
    })
    expect(lexeme('L-v-8d1f-8d23').gloss).toMatchObject({
      lemma: 'нести ответственность',
      forms: { inf: 'нести ответственность', pres1: 'несу ответственность', pastM: 'нёс ответственность' },
    })
    expect(lexeme('L-v-7533-8bf7').gloss).toMatchObject({
      lemma: 'подавать заявление',
      forms: { inf: 'подавать заявление', pres1: 'подаю заявление', completedM: 'подал заявление' },
    })
    expect(lexeme('L-shao').gloss).toMatchObject({
      lemma: 'жечь',
      forms: {
        inf: 'жечь',
        infModal: 'сжечь',
        pres1: 'жгу',
        pastM: 'жёг',
        pastF: 'жгла',
      },
    })
    expect(lexeme('L-c-6d41').gloss).toMatchObject({
      lemma: 'поток',
      gender: 'm',
      forms: { nom: 'поток', gen: 'потока', dat: 'потоку', acc: 'поток' },
    })
    expect(lexeme('L-m-904d')).toMatchObject({ gloss: { lemma: 'раз', forms: { nom: 'раз' } } })
    expect(lexeme('L-d-4e00-5b9a')).toMatchObject({ form: '一定', pinyin: 'yi2 ding4' })
    expect(lexeme('L-u-5de5-574a')).toMatchObject({ form: '工坊', pinyin: 'gong1 fang2' })
    expect(lexeme('L-w-4e66-672c')).toMatchObject({ form: '书本', pinyin: 'shu1 ben3' })
    expect(lexeme('L-w-5c0f-9a6c')).toMatchObject({ form: '小马', pinyin: 'xiao3 ma3' })
    expect(lexeme('L-w-5fc3-60c5')).toMatchObject({ form: '心情', pinyin: 'xin1 qing2' })
  })

  it('keeps the L01-4 batch readings, translations and Russian forms consistent', () => {
    expect(lexeme('L-c-671d')).toMatchObject({ form: '朝', pinyin: 'zhao1' })
    expect(lexeme('L-c-53f3').gloss).toMatchObject({
      lemma: 'правая сторона',
      gender: 'f',
      forms: {
        nom: 'правая сторона',
        gen: 'правой стороны',
        dat: 'правой стороне',
        acc: 'правую сторону',
      },
    })
    expect(lexeme('L-c-6f9c').gloss.forms).toMatchObject({
      gen: 'большой волны',
      dat: 'большой волне',
      acc: 'большую волну',
    })
    expect(lexeme('L-c-85af').gloss.forms.acc).toBe('съедобный клубень')
    expect(lexeme('L-c-8c46').gloss.forms.acc).toBe('боб')
    expect(lexeme('L-a-4f4e-7ea7').gloss).toMatchObject({
      lemma: 'низший',
      forms: { predM: 'низший', predF: 'низшая', predN: 'низшее', comp: 'ниже' },
    })
    expect(lexeme('L-a-5931-671b').gloss).toMatchObject({
      lemma: 'разочарованный',
      forms: {
        predM: 'разочарованный',
        predF: 'разочарованная',
        predN: 'разочарованное',
        comp: 'разочарованнее',
      },
    })
    expect(lexeme('L-u-949f').gloss).toMatchObject({
      lemma: 'часы',
      forms: { nom: 'часы', gen: 'часов', dat: 'часам', acc: 'часы' },
    })
    expect(lexeme('L-v-6ce8-610f').gloss).toMatchObject({
      lemma: 'обращать внимание',
      forms: {
        inf: 'обращать внимание',
        infModal: 'обратить внимание',
        pres1: 'обращаю внимание',
        fut3: 'обратит внимание',
      },
    })
    expect(lexeme('L-v-8ba4-4e3a').gloss).toMatchObject({
      lemma: 'считать',
      forms: { infModal: 'счесть', completedM: 'счёл', fut1: 'сочту' },
    })
    expect(lexeme('L-juede').gloss).toMatchObject({
      lemma: 'считать',
      forms: { inf: 'считать', infModal: 'счесть', completedM: 'счёл', fut3: 'сочтёт' },
    })
    expect(lexeme('L-v-966a').gloss).toMatchObject({
      lemma: 'сопровождать',
      forms: { infModal: 'сопроводить', completedM: 'сопроводил', fut1: 'сопровожу' },
    })
    expect(lexeme('L-w-4e70-5356').pinyin).toBe('mai3 mai4')
    expect(lexeme('L-w-4eba-6c11').pinyin).toBe('ren2 min2')
    expect(lexeme('L-w-51fa-53e3').pinyin).toBe('chu1 kou3')
    expect(lexeme('L-w-571f-5730').pinyin).toBe('tu3 di4')
    expect(lexeme('L-w-5c0f-9c7c').pinyin).toBe('xiao3 yu2')
    expect(lexeme('L-w-706b-5c71').pinyin).toBe('huo3 shan1')
  })

  it('separates pinyin syllables and keeps L-FIX1 plural and bound markers', () => {
    const expectedPinyin: Record<string, string> = {
      'L-jintian': 'jin1 tian1',
      'L-w-5973-4eba': 'nv3 ren2',
      'L-w-5927-4eba': 'da4 ren2',
      'L-w-5c0f-6cb3': 'xiao3 he2',
      'L-w-6811-6728': 'shu4 mu4',
      'L-w-6811-6797': 'shu4 lin2',
      'L-w-96ea-4eba': 'xue3 ren2',
      'L-w-4eba-53e3': 'ren2 kou3',
      'L-w-7ed3-679c': 'jie2 guo3',
      'L-w-5c0f-82b1': 'xiao3 hua1',
    }

    for (const [id, pinyin] of Object.entries(expectedPinyin))
      expect(lexeme(id).pinyin, id).toBe(pinyin)

    const glued = lexicon
      .filter(entry => [...entry.form].length > 1)
      .filter(entry => entry.pinyin.split(/\s+/).filter(Boolean).length !== [...entry.form].length)
      .map(entry => entry.id)

    expect(glued).toEqual([])

    expect(lexeme('L-u-949f').gloss).toMatchObject({ pluralOnly: true, forms: { nom: 'часы', acc: 'часы' } })
    expect(lexeme('L-u-949f').pos).toContain('noun')
    expect(lexeme('L-da').gloss.forms.predPl).toBe('большие')
    expect(lexeme('L-rongyi').gloss.forms.predPl).toBe('легки')
    expect(lexeme('L-kaixin').gloss.forms.predPl).toBe('рады')
    expect(lexeme('L-wo').gloss.forms.possPl).toBe('мои')

    expect(lexeme('L-c-5564')).toMatchObject({ bound: true })
    expect(lexeme('L-c-88e4')).toMatchObject({ bound: true })
    expect(lexeme('L-c-762b')).toMatchObject({ bound: true })
    expect(lexeme('L-c-5e2e')).toMatchObject({ bound: true })
    expect(lexeme('L-c-5bb3')).toMatchObject({ bound: true })
    expect(lexeme('L-c-4ec7')).toMatchObject({ bound: true })
    expect(lexeme('L-c-5e3d').bound).toBeUndefined()
    expect(lexeme('L-u-63a5').bound).toBeUndefined()
    expect(lexeme('L-laoshi').gloss.forms.ins).toBe('учителем')
    expect(lexeme('L-w-6bd4-8d5b').gloss.forms.prep).toBe('соревновании')
    expect(lexicon.filter(entry => entry.bound).every(entry => [...entry.form].length === 1)).toBe(true)
    expect(lexicon.filter(entry => entry.bound).length).toBeGreaterThan(150)

    const springNote = (dictionaryNotes as Record<string, { structure?: { note?: string } }>)['泉']?.structure?.note ?? ''
    expect(springNote).toContain('изображение источника')
    expect(springNote).not.toContain('изображение水源')
  })

  it('describes every Russian form the glosser can ask for', () => {
    const missing: string[] = []

    for (const lexeme of lexicon) {
      for (const pos of lexeme.pos) {
        for (const form of (pos === 'adverb' && lexeme.sem.includes('negation') ? ['neg'] : REQUIRED[pos] ?? [])) {
          if (!lexeme.gloss.forms[form])
            missing.push(`${lexeme.id} (${lexeme.form}): ${form}`)
        }
      }
    }

    expect(missing).toEqual([])
  })
})
