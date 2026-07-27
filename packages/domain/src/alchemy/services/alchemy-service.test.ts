import type { CharacterData } from '@dao-of-ink/data'
import { describe, expect, test } from 'bun:test'
import { tryCraftAlchemy } from './alchemy-service'

describe('AlchemyService (Functional)', () => {
  // Мокаем данные для независимости тестов
  const mockRecipes: CharacterData[] = [
    {
      id: 'C-lin',
      char: '林',
      variants: [],
      pinyin: 'lin2',
      translation: 'Лес',
      tier: 1,
      components: ['R-mu', 'R-mu'],
      isStandaloneWord: true,
      themeGroupId: 'TG-flora',
      etymology: '',
      partOfSpeech: [],
      hskLevel: 2,
      strokeCount: 8,
    },
    {
      id: 'C-sen',
      char: '森',
      variants: [],
      pinyin: 'sen1',
      translation: 'Чаща',
      tier: 2,
      components: ['R-mu', 'R-mu', 'R-mu'],
      isStandaloneWord: true,
      themeGroupId: 'TG-flora',
      etymology: '',
      partOfSpeech: [],
      hskLevel: 3,
      strokeCount: 12,
    },
    {
      id: 'C-xiu',
      char: '休',
      variants: [],
      pinyin: 'xiu1',
      translation: 'Отдыхать',
      tier: 1,
      components: ['R-ren', 'R-mu'],
      isStandaloneWord: true,
      themeGroupId: 'TG-human',
      etymology: '',
      partOfSpeech: [],
      hskLevel: 2,
      strokeCount: 6,
    },
  ]

  test('Должен успешно крафтить иероглиф из 2 компонентов', () => {
    const result = tryCraftAlchemy(['R-mu', 'R-mu'], mockRecipes)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.result.id).toBe('C-lin')
      expect(result.result.char).toBe('林')
    }
  })

  test('Должен успешно крафтить иероглиф из 3 компонентов', () => {
    const result = tryCraftAlchemy(['R-mu', 'R-mu', 'R-mu'], mockRecipes)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.result.id).toBe('C-sen')
    }
  })

  test('Крафт должен быть независим от порядка компонентов', () => {
    const result1 = tryCraftAlchemy(['R-ren', 'R-mu'], mockRecipes)
    const result2 = tryCraftAlchemy(['R-mu', 'R-ren'], mockRecipes)

    expect(result1.success).toBe(true)
    expect(result2.success).toBe(true)
  })

  test('Должен возвращать ошибку, если иероглифа нет в рецептах (несовместимые)', () => {
    const result = tryCraftAlchemy(['R-huo', 'R-mu'], mockRecipes) // Огонь + Дерево
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error).toBe('Такого иероглифа нет в словарях Империи')
    }
  })

  test('Должен возвращать ошибку, если передано меньше 2 компонентов', () => {
    const result = tryCraftAlchemy(['R-mu'], mockRecipes)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error).toBe('Для скрещивания нужно минимум 2 элемента')
    }
  })
})
