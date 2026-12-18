import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { validateAmuletSentence } from './grammar-service'
import { getLexemeByForm } from './lexicon-service'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))

function ids(text: string): string[] {
  return [...text].map((glyph) => {
    const character = byGlyph.get(glyph)

    if (!character)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return character.id
  })
}

describe('F-FIX4 regressions: 没-negation, 找/认识 perfectives and atelic F-completed', () => {
  it('glosses 没 + verb with the neutral Russian past for every F-FIX3 verb', () => {
    const cases: [string, string][] = [
      ['我没爱', 'Я не любил.'],
      ['我没听', 'Я не слушал.'],
      ['我没拿', 'Я не брал.'],
      ['我没放', 'Я не клал.'],
      ['我没找', 'Я не искал.'],
      ['我没送', 'Я не дарил.'],
      ['我没用', 'Я не использовал.'],
      ['我没切', 'Я не резал.'],
      ['我没煮', 'Я не варил.'],
      ['我没烧', 'Я не жёг.'],
      ['我没修', 'Я не чинил.'],
      ['我没教', 'Я не преподавал.'],
      ['我没问', 'Я не спрашивал.'],
      ['我没换', 'Я не менял.'],
      ['我没数', 'Я не считал.'],
      ['我没选', 'Я не выбирал.'],
      ['我没喜欢', 'Я не любил.'],
      ['我没知道', 'Я не знал.'],
      ['我没学习', 'Я не учился.'],
      ['我没工作', 'Я не работал.'],
      ['我没说话', 'Я не говорил.'],
      ['我没写字', 'Я не писал иероглиф.'],
      ['我没休息', 'Я не отдыхал.'],
      ['我没认识', 'Я не знал.'],
      ['我没介绍', 'Я не представлял.'],
      ['我没准备', 'Я не подготовился.'],
      ['我没开始', 'Я не начал.'],
      ['我没帮助', 'Я не помог.'],
      ['我没忘记', 'Я не забыл.'],
      ['我没记得', 'Я не помнил.'],
      ['我没旅游', 'Я не путешествовал.'],
      ['我没运动', 'Я не занимался спортом.'],
      ['我没跑步', 'Я не бегал.'],
      ['我没游泳', 'Я не плавал.'],
      ['我没唱歌', 'Я не пел.'],
      ['我没等', 'Я не ждал.'],
      ['我没见', 'Я не видел.'],
      ['我没见面', 'Я не встречался.'],
      ['我没坐', 'Я не сидел.'],
      ['我没站', 'Я не стоял.'],
      ['我没跑', 'Я не бегал.'],
      ['我没笑', 'Я не смеялся.'],
      ['我没哭', 'Я не плакал.'],
      ['我没打扫', 'Я не убирал.'],
      ['我没整理', 'Я не приводил в порядок.'],
      ['我没带', 'Я не взял с собой.'],
      ['我没搬', 'Я не переносил.'],
      ['我没推', 'Я не толкал.'],
      ['我没拉', 'Я не тянул.'],
      ['我没收', 'Я не получал.'],
      ['我没接', 'Я не встречал.'],
      ['我没种', 'Я не сажал.'],
      ['我没养', 'Я не выращивал.'],
      ['我没摘', 'Я не срывал.'],
      ['我没做饭', 'Я не готовил еду.'],
      ['我没洗手', 'Я не мыл руки.'],
      ['我没洗澡', 'Я не мылся.'],
      ['我没喝酒', 'Я не пил вино.'],
      ['我没听歌', 'Я не слушал песню.'],
      ['我没跳舞', 'Я не танцевал.'],
      ['我没散步', 'Я не гулял.'],
      ['我没上课', 'Я не был на уроке.'],
      ['我没下课', 'Я не закончил занятия.'],
      ['我没上班', 'Я не ходил на работу.'],
      ['我没放假', 'Я не был на каникулах.'],
      ['我没练习', 'Я не упражнялся.'],
      ['我没复习', 'Я не повторил.'],
      ['我没回答', 'Я не ответил.'],
      ['我没遇见', 'Я не встречал.'],
      ['我没明白', 'Я не понял.'],
      ['我没了解', 'Я не понял.'],
      ['我没决定', 'Я не решил.'],
      ['我没同意', 'Я не согласился.'],
      ['我没回来', 'Я не вернулся.'],
      ['我没回去', 'Я не вернулся.'],
      ['我没进去', 'Я не вошёл.'],
      ['我没出来', 'Я не вышел.'],
      ['我没到', 'Я не прибыл.'],
      ['我没进', 'Я не вошёл.'],
      ['我没出', 'Я не вышел.'],
      ['我没生病', 'Я не заболел.'],
      ['我没咳嗽', 'Я не кашлял.'],
      ['我没检查', 'Я не проверил.'],
      ['我没打开', 'Я не открыл.'],
      ['我没开门', 'Я не открывал дверь.'],
      ['我没感谢', 'Я не поблагодарил.'],
      ['我没欢迎', 'Я не поприветствовал.'],
      ['我没邀请', 'Я не пригласил.'],
      ['我没选择', 'Я не выбрал.'],
      ['我没使用', 'Я не использовал.'],
      ['我没寻找', 'Я не искал.'],
      ['我没参观', 'Я не посетил.'],
      ['我没出差', 'Я не отправился в командировку.'],
      ['我没开车', 'Я не вёл машину.'],
      ['我没放羊', 'Я не пас овец.'],
    ]

    const failures = cases
      .filter(([text, translation]) => {
        const parse = validateAmuletSentence(ids(text), null)

        return !parse.valid || parse.matchedFormula?.id !== 'F-negation' || parse.translation !== translation
      })
      .map(([text]) => text)

    expect(failures).toEqual([])
    expect(cases).toHaveLength(95)
  })

  it('glosses 找 and 寻找 as searching, not finding', () => {
    const completed: [string, string][] = [
      ['我找了钱', 'Я поискал деньги.'],
      ['我找了钱包', 'Я поискал кошелёк.'],
      ['我找了书', 'Я поискал книгу.'],
      ['我找了朋友', 'Я поискал друга.'],
      ['我寻找了', 'Я поискал.'],
    ]

    for (const [text, translation] of completed) {
      const parse = validateAmuletSentence(ids(text), null)

      expect({ text, valid: parse.valid }).toEqual({ text, valid: true })
      expect({ text, formula: parse.matchedFormula?.id }).toEqual({ text, formula: 'F-completed' })
      expect({ text, translation: parse.translation }).toEqual({ text, translation })
      expect(parse.translation).not.toContain('нашёл')
    }

    expect(validateAmuletSentence(ids('我没找'), null).translation).toBe('Я не искал.')
    expect(validateAmuletSentence(ids('我没寻找'), null).translation).toBe('Я не искал.')
  })

  it('keeps 认识 accusative in the present and с + instrumental in the perfective', () => {
    const present: [string, string][] = [
      ['我认识他', 'Я знаю его.'],
      ['我认识你', 'Я знаю тебя.'],
      ['我认识老师', 'Я знаю учителя.'],
      ['我认识学校', 'Я знаю школу.'],
    ]

    for (const [text, translation] of present) {
      const parse = validateAmuletSentence(ids(text), null)

      expect({ text, valid: parse.valid }).toEqual({ text, valid: true })
      expect({ text, translation: parse.translation }).toEqual({ text, translation })
    }

    const completed: [string, string][] = [
      ['我认识了他', 'Я познакомился с ним.'],
      ['我认识了你', 'Я познакомился с тобой.'],
      ['我认识了朋友', 'Я познакомился с другом.'],
      ['我认识了老师', 'Я познакомился с учителем.'],
      ['我认识了妈妈', 'Я познакомился с мамой.'],
    ]

    for (const [text, translation] of completed) {
      const parse = validateAmuletSentence(ids(text), null)

      expect({ text, valid: parse.valid }).toEqual({ text, valid: true })
      expect({ text, formula: parse.matchedFormula?.id }).toEqual({ text, formula: 'F-completed' })
      expect({ text, translation: parse.translation }).toEqual({ text, translation })
    }

    expect(validateAmuletSentence(ids('我认识了学校'), null).translation).toBe('Я узнал школу.')
    expect(validateAmuletSentence(ids('我没认识'), null).translation).toBe('Я не знал.')
    expect(validateAmuletSentence(ids('我没认识他'), null).translation).toBe('Я не знал его.')
  })

  it('does not accept atelic activity verbs in F-completed', () => {
    const atelic = [
      '爱',
      '喜欢',
      '记得',
      '教',
      '学习',
      '工作',
      '说话',
      '旅游',
      '跑步',
      '游泳',
      '等',
      '坐',
      '站',
      '跑',
      '跳舞',
      '练习',
      '放假',
      '放羊',
    ]

    const accepted: string[] = []

    for (const form of atelic) {
      const text = `我${form}了`
      const free = validateAmuletSentence(ids(text), null)
      const selected = validateAmuletSentence(ids(text), 'F-completed')

      if (free.valid || selected.valid)
        accepted.push(text)
    }

    expect(accepted).toEqual([])

    for (const form of atelic)
      expect({ form, completedM: getLexemeByForm(form)?.gloss.forms.completedM }).toEqual({ form, completedM: undefined })
  })

  it('glosses repaired verb pairs with their natural perfective', () => {
    const cases: [string, string][] = [
      ['我开车了', 'Я поехал на машине.'],
      ['我上课了', 'Я был на уроке.'],
      ['我下课了', 'Я закончил занятия.'],
      ['我笑了', 'Я засмеялся.'],
      ['我哭了', 'Я заплакал.'],
      ['我咳嗽了', 'Я кашлянул.'],
    ]

    for (const [text, translation] of cases) {
      const parse = validateAmuletSentence(ids(text), null)

      expect({ text, valid: parse.valid }).toEqual({ text, valid: true })
      expect({ text, formula: parse.matchedFormula?.id }).toEqual({ text, formula: 'F-completed' })
      expect({ text, translation: parse.translation }).toEqual({ text, translation })
    }

    expect(validateAmuletSentence(ids('宾客笑了'), null).translation).toBe('Гости засмеялись.')
  })

  it('keeps pastPerf only for verbs whose 没-negation is naturally perfective', () => {
    const withoutPastPerf = [
      '听',
      '拿',
      '放',
      '找',
      '送',
      '用',
      '切',
      '煮',
      '烧',
      '修',
      '教',
      '问',
      '换',
      '数',
      '选',
      '喜欢',
      '知道',
      '学习',
      '工作',
      '说话',
      '写字',
      '休息',
      '认识',
      '介绍',
      '记得',
      '旅游',
      '运动',
      '跑步',
      '游泳',
      '唱歌',
      '等',
      '见',
      '见面',
      '坐',
      '站',
      '跑',
      '笑',
      '哭',
      '打扫',
      '整理',
      '搬',
      '推',
      '拉',
      '收',
      '接',
      '种',
      '养',
      '摘',
      '做饭',
      '洗手',
      '洗澡',
      '喝酒',
      '听歌',
      '跳舞',
      '散步',
      '上班',
      '放假',
      '练习',
      '遇见',
      '咳嗽',
      '使用',
      '寻找',
      '开车',
    ]
    const withPastPerf = [
      '明白',
      '了解',
      '决定',
      '同意',
      '回来',
      '回去',
      '进去',
      '出来',
      '到',
      '进',
      '出',
      '生病',
      '忘记',
      '打开',
      '开门',
      '检查',
      '回答',
      '复习',
      '参观',
      '邀请',
      '感谢',
      '欢迎',
      '选择',
      '出差',
      '开始',
      '帮助',
      '准备',
      '带',
      '上课',
      '下课',
    ]

    const unexpected: string[] = []

    for (const form of withoutPastPerf) {
      if (getLexemeByForm(form)?.gloss.forms.pastPerfM)
        unexpected.push(form)
    }

    expect(unexpected).toEqual([])

    for (const form of withPastPerf)
      expect({ form, pastPerfM: Boolean(getLexemeByForm(form)?.gloss.forms.pastPerfM) }).toEqual({ form, pastPerfM: true })
  })
})
