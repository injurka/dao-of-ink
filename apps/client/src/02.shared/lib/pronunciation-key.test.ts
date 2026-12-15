import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getPronunciationKey, isPinyinPronunciationKey, pickRepresentativeCharacter } from './pronunciation-key'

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
})
