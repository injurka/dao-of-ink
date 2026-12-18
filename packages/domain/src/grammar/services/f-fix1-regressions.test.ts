import { allCharacters, constructionLessons, customers, lexicon, practiceSentences } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getSpellFormulaById, validateAmuletSentence } from './grammar-service'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))

function ids(text: string): string[] {
  return [...text].map((glyph) => {
    const character = byGlyph.get(glyph)

    if (!character)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return character.id
  })
}

function lexeme(id: string) {
  return lexicon.find(entry => entry.id === id)
}

describe('F-FIX1 regressions: opaque words, collocations and gloss agreement', () => {
  it('does not split opaque two-character lexemes into wrong SVO or 有 parses', () => {
    const drive = validateAmuletSentence(ids('我开车'), null)

    expect(drive.valid).toBe(true)
    expect(drive.matchedFormula?.id).toBe('F-intransitive')
    expect(drive.translation).toBe('Я веду машину.')
    expect(validateAmuletSentence(ids('我开车'), 'F-svo').valid).toBe(false)

    for (const word of ['开心', '放心', '有名', '有时', '有效', '数字', '买家', '卖家']) {
      const freehand = validateAmuletSentence(ids(`我${word}`), null)

      expect({ word, valid: freehand.valid }).toEqual({ word, valid: false })
      expect({ word, svo: validateAmuletSentence(ids(`我${word}`), 'F-svo').valid }).toEqual({ word, svo: false })
    }

    for (const word of ['有名', '有时', '有效'])
      expect({ word, have: validateAmuletSentence(ids(`我${word}`), 'F-have').valid }).toEqual({ word, have: false })

    for (const id of [
      'L-v-5f00-8f66',
      'L-kaixin',
      'L-a-653e-5fc3',
      'L-a-6709-540d',
      'L-d-6709-65f6',
      'L-a-6709-6548',
      'L-w-6570-5b57',
      'L-w-4e70-5bb6',
      'L-w-5356-5bb6',
    ])
      expect(lexeme(id)?.preferWhole, id).toBe(true)
  })

  it('resolves the missing collocation verbs as whole words with dictionary glosses', () => {
    const cases: [string, string][] = [
      ['放羊', 'Я пасу овец.'],
      ['带路', 'Я показываю путь.'],
      ['找钱', 'Я даю сдачу.'],
      ['送货', 'Я доставляю товар.'],
      ['送信', 'Я доставляю письмо.'],
      ['切菜', 'Я режу овощи.'],
      ['开船', 'Я отплываю.'],
    ]

    for (const [word, translation] of cases) {
      const freehand = validateAmuletSentence(ids(`我${word}`), null)

      expect({ word, valid: freehand.valid }).toEqual({ word, valid: true })
      expect({ word, formula: freehand.matchedFormula?.id }).toEqual({ word, formula: 'F-intransitive' })
      expect({ word, translation: freehand.translation }).toEqual({ word, translation })
      expect({ word, svo: validateAmuletSentence(ids(`我${word}`), 'F-svo').valid }).toEqual({ word, svo: false })
    }

    expect(validateAmuletSentence(ids('我关心'), null).valid).toBe(false)
    expect(validateAmuletSentence(ids('我关心他'), 'F-svo-long-verb').translation).toBe('Я забочусь о нём.')
    expect(validateAmuletSentence(ids('我关心你'), null).translation).toBe('Я забочусь о тебе.')
    expect(validateAmuletSentence(ids('他关心朋友'), null).translation).toBe('Он заботится о друге.')

    expect(validateAmuletSentence(ids('我开花'), null).valid).toBe(false)
    expect(validateAmuletSentence(ids('他开花'), null).valid).toBe(false)
    expect(validateAmuletSentence(ids('花开了'), null).translation).toBe('Цветок зацвёл.')
    expect(validateAmuletSentence(ids('树开花了'), null).translation).toBe('Дерево зацвело.')

    expect(validateAmuletSentence(ids('我借书'), null).translation).toBe('Я беру книгу взаймы.')
    expect(validateAmuletSentence(ids('我借钱'), null).translation).toBe('Я беру деньги в долг.')
    expect(validateAmuletSentence(ids('你借什么'), null).translation).toBe('Что ты берёшь взаймы?')
  })

  it('fixes gender and pluralia tantum agreement for 木, 树木 and 翅', () => {
    expect(lexeme('L-mu')?.gloss.gender).toBe('f')

    expect(validateAmuletSentence(ids('木很红'), null).translation).toBe('Древесина красная.')
    expect(validateAmuletSentence(ids('木很白'), null).translation).toBe('Древесина белая.')
    expect(validateAmuletSentence(ids('木很好'), null).translation).toBe('Древесина хорошая.')
    expect(validateAmuletSentence(ids('木太红了'), 'F-tai-le').translation).toBe('Древесина слишком красная.')

    expect(lexeme('L-w-6811-6728')?.gloss.pluralOnly).toBe(true)
    expect(validateAmuletSentence(ids('树木很漂亮'), null).translation).toBe('Деревья красивые.')
    expect(validateAmuletSentence(ids('树木很好'), null).translation).toBe('Деревья хорошие.')

    expect(lexeme('L-c-7fc5')?.gloss.pluralOnly).toBe(true)
  })

  it('accepts disyllabic adjectives in 太…了 while keeping monosyllabic phrases', () => {
    const pretty = validateAmuletSentence(ids('她太漂亮了'), null)

    expect(pretty.valid).toBe(true)
    expect(pretty.matchedFormula?.id).toBe('F-tai-le')
    expect(pretty.translation).toBe('Она слишком красива.')
    expect(validateAmuletSentence(ids('她太漂亮了'), 'F-tai-le').valid).toBe(true)

    const cheap = validateAmuletSentence(ids('茶太贵了'), null)

    expect(cheap.valid).toBe(true)
    expect(cheap.matchedFormula?.id).toBe('F-tai-le')
    expect(cheap.translation).toBe('Чай слишком дорогой')
  })

  it('keeps F-time steps, the 把 slot label and authored translations consistent', () => {
    const timeSteps = constructionLessons['F-time'].steps

    expect(timeSteps[0]).toBe('Время')
    expect(timeSteps.indexOf('Кто')).toBeLessThan(timeSteps.indexOf('Действие'))

    const ba = getSpellFormulaById('F-ba')!.slots.find(slot => slot.role === 'ba')!

    expect(ba.label).not.toBe('Объект после 把')
    expect(ba.label).toContain('Показатель')

    const byId = new Map(customers.map(customer => [customer.id, customer]))

    expect(byId.get('NPC-local-guest-416')?.studyLine?.translation).toBe('Он пьёт чёрный чай.')
    expect(byId.get('NPC-local-guest-451')?.studyLine?.translation).toBe('Моя шапка.')
    expect(byId.get('NPC-local-guest-377')?.studyLine?.translation).toBe('Цветок красный.')
    expect(byId.get('NPC-local-guest-468')?.studyLine?.translation).toBe('Дорога становится всё дальше.')

    const practice = new Map(practiceSentences.map(sentence => [sentence.chinese, sentence.translation]))

    expect(practice.get('花很红')).toBe('Цветок красный')
    expect(practice.get('路越来越远')).toBe('Дорога становится всё дальше')
    expect(practice.get('我练习汉字')).toBe('Я отрабатываю иероглиф')
  })
})
