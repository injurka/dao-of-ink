import { describe, expect, test } from 'bun:test'
import { selectPickerCharacters } from './character-picker'

const filters = { query: '', kind: 'all', chapter: 'all' } as const
const items = [
  {
    id: 'forest',
    char: '林',
    pinyin: 'lin2',
    translation: 'лес',
    tier: 1,
    hskLevel: 4,
  },
  {
    id: 'tree',
    char: '木',
    pinyin: 'mu4',
    translation: 'дерево',
    tier: 0,
    hskLevel: null,
  },
  {
    id: 'another-tree',
    char: '树',
    pinyin: 'shu4',
    translation: 'дерево',
    tier: 1,
    hskLevel: 2,
  },
  {
    id: 'hidden',
    char: '石',
    pinyin: 'shi2',
    translation: 'камень',
    tier: 0,
    hskLevel: 3,
    masked: true,
  },
]

describe('character picker', () => {
  test('combines character search, type and HSK chapter', () => {
    const groups = selectPickerCharacters(items, { query: '树', kind: 'compounds', chapter: '2' }, false)
    expect(groups.flatMap(group => group.items.map(item => item.char))).toEqual(['树'])
  })

  test('ignores translations in search', () => {
    expect(selectPickerCharacters(items, { ...filters, query: 'дерево' }, false)[0]?.items).toEqual([])
  })

  test('matches pinyin with, without and instead of tone numbers', () => {
    for (const query of ['lin', 'lín', 'lin2']) {
      const groups = selectPickerCharacters(items, { ...filters, query }, false)
      expect(groups.flatMap(group => group.items.map(item => item.char))).toEqual(['林'])
    }
  })

  test('keeps masked recall signs out of search and HSK filters', () => {
    expect(selectPickerCharacters(items, { ...filters, query: 'shi2' }, false)[0]?.items).toEqual([])
    expect(selectPickerCharacters(items, { ...filters, chapter: '3' }, false)[0]?.items).toEqual([])
    expect(selectPickerCharacters(items, filters, true).map(group => group.label)).toEqual([
      'Текущий знак',
      'Глава HSK 2',
      'Глава HSK 4',
      'Вне глав HSK',
    ])
  })
})
