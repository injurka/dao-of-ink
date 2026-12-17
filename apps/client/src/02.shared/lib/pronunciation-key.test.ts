import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { allCharacters, customers } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getPronunciationKey, isPinyinPronunciationKey, pickRepresentativeCharacter, pronunciationKeyCandidates } from './pronunciation-key'

describe('pronunciation-key', () => {
  it('нормализует пиньинь с ü в v и берёт первое чтение у многозначных знаков', () => {
    expect(getPronunciationKey({ char: '木', pinyin: 'mu4' })).toBe('mu4')
    expect(getPronunciationKey({ char: '绿', pinyin: 'lü4' })).toBe('lv4')
    expect(getPronunciationKey({ char: '女', pinyin: 'nv3' })).toBe('nv3')
    expect(getPronunciationKey({ char: '得', pinyin: 'de2 / dei3 / de' })).toBe('de2')
    expect(getPronunciationKey({ char: '了', pinyin: 'le / liao3' })).toBe('le')
  })

  it('падает обратно на сам знак, если пиньинь не является чистым ASCII-чтением', () => {
    expect(getPronunciationKey({ char: '嗯', pinyin: 'n̩' })).toBe('嗯')
    expect(getPronunciationKey({ char: '死', pinyin: 'сі4' })).toBe('死')
    expect(isPinyinPronunciationKey('mu4')).toBe(true)
    expect(isPinyinPronunciationKey('嗯')).toBe(false)
  })

  it('предпочитает неполифонический знак-представитель в группе омофонов', () => {
    const picked = pickRepresentativeCharacter([
      { char: '得', pinyin: 'de2 / dei3 / de' },
      { char: '德', pinyin: 'de2' },
    ])

    expect(picked.char).toBe('德')
  })

  it('схлопывает весь каталог иероглифов в заметно меньшее число уникальных ключей', () => {
    const keys = new Set(allCharacters.map(getPronunciationKey))

    expect(keys.size).toBeLessThan(allCharacters.length / 2)
    expect(keys.size).toBeGreaterThan(1000)
  })

  it('выбирает озвучку по контекстному чтению studyLine, а не по чтению карточки (регрессия A-FIX2: 干 gān)', () => {
    const order = customers.find(customer => customer.id === 'NPC-resident-paper-5e72')
    const card = allCharacters.find(character => character.id === 'R-gn-5')

    expect(order?.studyLine).toEqual({ target: '干', chinese: '干', pinyin: 'gan1', translation: 'сухой' })
    expect(card?.pinyin).toBe('gan4 / gan1')
    expect(getPronunciationKey(card!)).toBe('gan4')

    const keys = pronunciationKeyCandidates(order!.studyLine!.chinese, order!.studyLine!.pinyin, getPronunciationKey(card!))
    const pronunciationDirectory = join(import.meta.dir, '../../../public/audio/pronunciation')
    const resolvedKey = keys.find(key => existsSync(join(pronunciationDirectory, `${key}.mp3`)))

    expect(keys).toEqual(['干', 'gan1', 'gan4'])
    expect(resolvedKey).toBe('gan1')

    // Без контекстного чтения старый путь выбрал бы gan4 — фиксируем границу регрессии.
    expect(pronunciationKeyCandidates('干', undefined, 'gan4')).toEqual(['干', 'gan4'])
    // Фразовое чтение не превращается в ключ отдельного слога.
    expect(pronunciationKeyCandidates('我喝茶', 'wo3 he1 cha2', undefined)).toEqual(['我喝茶'])
  })
})
