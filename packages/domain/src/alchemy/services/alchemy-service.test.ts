import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data'
import { describe, expect, test } from 'bun:test'
import {
  analyzeAlchemyTable,
  buildRecipeTree,
  listAlchemyRecipes,
  planDirectSynthesis,
  planSmartSynthesis,
  resolveAlchemySynthesis,
  tryCraftAlchemy,
} from './alchemy-service'

describe('AlchemyService (Functional)', () => {
  // Мокаем данные для независимости базовых юнит-тестов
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
    const result = tryCraftAlchemy(['R-huo', 'R-mu'], mockRecipes)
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

describe('AlchemyService (DAG Synthesis, Analysis & Planning)', () => {
  test('resolves multi-step composite synthesis from raw primitives (木+木+火 → 林+火 → 焚)', () => {
    const result = resolveAlchemySynthesis(['R-mu', 'R-huo', 'R-mu'], allCharacters)

    expect(result.success).toBe(true)

    if (result.success) {
      expect(result.result.id).toBe('C-fen')
      expect(result.result.char).toBe('焚')
      expect(result.isComposite).toBe(true)
      expect(result.steps).toHaveLength(2)
      expect(result.steps[0].output.id).toBe('C-lin')
      expect(result.steps[1].output.id).toBe('C-fen')
    }
  })

  test('resolves 3-tree composite synthesis to 森 (木+木+木 → 林+木 → 森)', () => {
    const result = resolveAlchemySynthesis(['R-mu', 'R-mu', 'R-mu'], allCharacters)

    expect(result.success).toBe(true)

    if (result.success) {
      expect(result.result.id).toBe('C-sen')
      expect(result.isComposite).toBe(true)
      expect(result.steps).toHaveLength(2)
    }
  })

  test('resolves 4-tablet Tier 3 synthesis from Tier 1 pieces (吉×4 → 喆×2 → 囍)', () => {
    const result = resolveAlchemySynthesis(['C-ji', 'C-ji', 'C-ji', 'C-ji'], allCharacters)

    expect(result.success).toBe(true)

    if (result.success) {
      expect(result.result.id).toBe('C-xi')
      expect(result.result.char).toBe('囍')
      expect(result.isComposite).toBe(true)
      expect(result.steps).toHaveLength(3)
    }
  })

  test('returns poetic contextual refusal for discordant elements (Огонь + Вода)', () => {
    const result = resolveAlchemySynthesis(['R-huo', 'R-shui'], allCharacters)

    expect(result.success).toBe(false)

    if (!result.success) {
      expect(result.error).toContain('Огонь и Вода')
      expect(result.nearMatchCount).toBe(0)
    }
  })

  test('analyzes alchemy table resonance for empty, partial, unknown and known states', () => {
    const empty = analyzeAlchemyTable([], ['R-mu'], allCharacters)
    expect(empty.status).toBe('empty')
    expect(empty.resonanceIntensity).toBe(0)

    const one = analyzeAlchemyTable(['R-mu'], ['R-mu'], allCharacters)
    expect(one.status).toBe('incomplete')
    expect(one.possibleCompletionsCount).toBeGreaterThan(0)

    const unknownExact = analyzeAlchemyTable(['R-mu', 'R-mu'], ['R-mu'], allCharacters)
    expect(unknownExact.status).toBe('exact-unknown')
    expect(unknownExact.isKnown).toBe(false)
    expect(unknownExact.match?.id).toBe('C-lin')

    const knownExact = analyzeAlchemyTable(['R-mu', 'R-mu'], ['R-mu', 'C-lin'], allCharacters)
    expect(knownExact.status).toBe('exact-known')
    expect(knownExact.isKnown).toBe(true)

    const partialComposite = analyzeAlchemyTable(['R-mu', 'R-huo'], ['R-mu', 'R-huo'], allCharacters)
    expect(partialComposite.status).toBe('partial-match')
    expect(partialComposite.possibleCompletionsCount).toBeGreaterThan(0)
  })

  test('builds recursive DAG tree and smart synthesis plan using existing intermediate stock', () => {
    const tree = buildRecipeTree('C-fen', { 'R-mu': 3, 'R-huo': 1, 'C-lin': 0 }, allCharacters)
    expect(tree?.character.id).toBe('C-fen')
    expect(tree?.children.map(c => c.character.id)).toEqual(['C-lin', 'R-huo'])
    expect(tree?.children[0].children.map(c => c.character.id)).toEqual(['R-mu', 'R-mu'])

    const directMissing = planDirectSynthesis('C-fen', { 'R-mu': 2, 'R-huo': 1 }, allCharacters)
    expect(directMissing?.feasible).toBe(false)
    expect(directMissing?.missing).toEqual({ 'C-lin': 1 })

    const smartFromPrimitives = planSmartSynthesis('C-fen', { 'R-mu': 2, 'R-huo': 1 }, allCharacters)
    expect(smartFromPrimitives?.feasible).toBe(true)
    expect(smartFromPrimitives?.isComposite).toBe(true)
    expect(smartFromPrimitives?.ingredients.sort()).toEqual(['R-huo', 'R-mu', 'R-mu'])

    const smartUsingIntermediate = planSmartSynthesis('C-fen', { 'C-lin': 1, 'R-huo': 1, 'R-mu': 2 }, allCharacters)
    expect(smartUsingIntermediate?.feasible).toBe(true)
    expect(smartUsingIntermediate?.isComposite).toBe(false)
    expect(smartUsingIntermediate?.ingredients.sort()).toEqual(['C-lin', 'R-huo'])
  })

  test('lists all craftable Tier 1..3 recipes sorted by tier', () => {
    const expectedCount = allCharacters.filter(c => c.tier > 0 && c.components.length >= 2).length
    const list = listAlchemyRecipes(['R-mu', 'C-lin'], { 'R-mu': 4, 'R-huo': 2 }, allCharacters)
    expect(list.length).toBe(expectedCount)
    expect(list[0].character.tier).toBe(1)
    expect(list[list.length - 1].character.tier).toBe(3)
    expect(list.find(item => item.character.id === 'C-lin')?.isUnlocked).toBe(true)
    expect(list.find(item => item.character.id === 'C-fen')?.compositePlan.feasible).toBe(true)
  })
})
