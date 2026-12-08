import type { Character } from '../entities/character'
import type { Recipe } from '../entities/recipe'
import { describe, expect, it } from 'bun:test'
import { tryCraft } from './craft-service'

describe('CraftService', () => {
  const charMu: Character = {
    id: 'C-mu',
    pinyin: 'mù',
    translation: 'Омывать',
    symbol: '沐',
    tier: 1,
  }
  const recipe: Recipe = {
    componentAId: 'R-shui',
    componentBId: 'R-mu',
    result: charMu,
  }

  const recipes = [recipe]

  it('should successfully craft a character when components match', () => {
    // Вода (R-shui) + Дерево (R-mu)
    const result = tryCraft(recipes, 'R-shui', 'R-mu')

    expect(result.isSuccess).toBe(true)

    if (result.isSuccess) {
      expect(result.value.id).toBe('C-mu')
      expect(result.value.symbol).toBe('沐')
    }
  })

  it('should successfully craft a character regardless of component order', () => {
    // Дерево (R-mu) + Вода (R-shui)
    const result = tryCraft(recipes, 'R-mu', 'R-shui')

    expect(result.isSuccess).toBe(true)

    if (result.isSuccess) {
      expect(result.value.id).toBe('C-mu')
    }
  })

  it('should fail to craft when components do not match any recipe', () => {
    // Огонь (R-huo) + Вода (R-shui)
    const result = tryCraft(recipes, 'R-huo', 'R-shui')

    expect(result.isSuccess).toBe(false)

    if (!result.isSuccess) {
      expect(result.error).toBe('Рецепт для комбинации R-huo и R-shui не найден.')
    }
  })
})
