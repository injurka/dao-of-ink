import { allCharacters, lexicon } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import {
  buildReviewQuizQuestion,
  characterToQuizItem,
  generateToneDistractors,
  getUnlockedCompoundLexemes,
  pickSmartDistractors,
} from './review-quiz-service'

const catalogItems = allCharacters.map(characterToQuizItem)
const byId = new Map(catalogItems.map(item => [item.id, item]))

describe('Review Quiz Service (tones, smart distractors & compound words)', () => {
  it('generates alternative tone variants for single-syllable and multi-syllable pinyin', () => {
    const single = generateToneDistractors('shui3', 42)
    expect(single).toHaveLength(3)
    expect(new Set(single)).toEqual(new Set(['shui1', 'shui2', 'shui4']))

    const multi = generateToneDistractors('xia4 yu3', 42)
    expect(multi).toHaveLength(3)
    expect(multi.every(item => item !== 'xia4 yu3')).toBe(true)
    expect(new Set(multi).size).toBe(3)
  })

  it('prefers learned characters and similar components before falling back to full catalog', () => {
    const ri = byId.get('R-ri')!
    const yue = byId.get('R-yue')!
    const ming = byId.get('C-ming')!
    const shui = byId.get('R-shui')!
    const mu = byId.get('R-mu')!
    const learned = [ri, yue, ming, shui, mu]

    const picked = pickSmartDistractors(
      ri,
      learned,
      catalogItems,
      3,
      1,
    )
    expect(picked).toHaveLength(3)
    // Все 3 дистрактора должны прийти из изученного пула, причём 明 содержит компонент 日.
    expect(picked.every(item => learned.some(known => known.id === item.id))).toBe(true)
    expect(picked.some(item => item.id === 'C-ming')).toBe(true)
  })

  it('cycles through meaning and pinyin/tone quiz modes deterministically', () => {
    const learned = ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-ni', 'R-mai'].map(id => byId.get(id)!)
    const target = byId.get('R-shui')!

    const q0 = buildReviewQuizQuestion({
      target,
      learnedPool: learned,
      fallbackCatalog: catalogItems,
      reviewIndex: 0,
      seed: 10,
    })
    const q1 = buildReviewQuizQuestion({
      target,
      learnedPool: learned,
      fallbackCatalog: catalogItems,
      reviewIndex: 1,
      seed: 10,
    })
    const q2 = buildReviewQuizQuestion({
      target,
      learnedPool: learned,
      fallbackCatalog: catalogItems,
      reviewIndex: 2,
      seed: 10,
    })
    const q3 = buildReviewQuizQuestion({
      target,
      learnedPool: learned,
      fallbackCatalog: catalogItems,
      reviewIndex: 3,
      seed: 10,
    })

    expect(q0.mode).toBe('char-to-meaning')
    expect(q0.correctChoice).toBe(target.translation)
    expect(q0.choices).toHaveLength(4)

    expect(q1.mode).toBe('char-to-pinyin')
    expect(q1.correctChoice).toBe('shui3')
    expect(new Set(q1.choices)).toEqual(new Set(['shui1', 'shui2', 'shui3', 'shui4']))

    expect(q2.mode).toBe('meaning-to-char')
    expect(q2.correctChoice).toBe('水')
    expect(q2.choices).toHaveLength(4)

    expect(q3.mode).toBe('pinyin-to-char')
    expect(q3.prompt).toBe('shui3')
    expect(q3.correctChoice).toBe('水')
    expect(q3.choices).toHaveLength(4)
  })

  it('unlocks compound words only when all constituent characters are unlocked', () => {
    const onlyOne = getUnlockedCompoundLexemes(['R-he'], lexicon)
    expect(onlyOne.some(word => word.char === '喝茶')).toBe(false)

    const both = getUnlockedCompoundLexemes(['R-he', 'R-cha', 'R-mai', 'R-shui'], lexicon)
    expect(both.some(word => word.char === '喝茶')).toBe(true)
    expect(both.some(word => word.char === '买水')).toBe(true)
  })
})
