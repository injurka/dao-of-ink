import { describe, expect, it } from 'bun:test'
import { matchCharacterSearch } from './match-character-search'

const lin = { char: '林', pinyin: 'lin2', translation: 'лес' }
const lv = { char: '绿', pinyin: 'lü4', translation: 'зелёный' }
const nv = { char: '女', pinyin: 'nv3', translation: 'женщина' }
const today = { char: '今天', pinyin: 'jin1 tian1', translation: 'сегодня' }
const child = { char: '孩子', pinyin: 'hai2 zi5', translation: 'ребёнок' }

describe('match-character-search', () => {
  it('matches numbered, toned, toneless and compact pinyin', () => {
    for (const query of ['lin', 'lín', 'lin2']) {
      expect(matchCharacterSearch(query)(lin), query).toBe(true)
    }

    for (const query of ['jin', 'jīn', 'jintian', 'jin tian', 'jin1 tian1', 'jīn tiān', 'jīntiān']) {
      expect(matchCharacterSearch(query)(today), query).toBe(true)
    }
  })

  it('treats v, u: and ü as the same pinyin vowel', () => {
    for (const query of ['lü', 'lv', 'lǜ', 'lü4', 'lv4']) {
      expect(matchCharacterSearch(query)(lv), query).toBe(true)
      expect(matchCharacterSearch(query)(nv), query).toBe(false)
    }

    for (const query of ['nü', 'nv', 'nǚ', 'nv3']) {
      expect(matchCharacterSearch(query)(nv), query).toBe(true)
    }
  })

  it('keeps tone marks distinct when the query asks for a tone', () => {
    const lu = { char: '路', pinyin: 'lu4', translation: 'дорога' }

    expect(matchCharacterSearch('lǜ')(lu)).toBe(false)
    expect(matchCharacterSearch('lù')(lu)).toBe(true)
  })

  it('searches Russian translation only when explicitly enabled and normalizes ё', () => {
    expect(matchCharacterSearch('ребёнок')(child)).toBe(false)
    expect(matchCharacterSearch('ребёнок', { includeTranslation: true })(child)).toBe(true)
    expect(matchCharacterSearch('ребенок', { includeTranslation: true })(child)).toBe(true)
    expect(matchCharacterSearch('ЛЕС', { includeTranslation: true })(lin)).toBe(true)
  })
})
