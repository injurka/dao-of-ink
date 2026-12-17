import { allCharacters, lexicon } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { validateAmuletSentence } from './grammar-service'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const id = (glyph: string) => byGlyph.get(glyph)!.id
const ids = (text: string) => [...text].map(id)

describe('expanded phrase lexicon', () => {
  it('keeps the phrase vocabulary balanced at 1850–2000 words', () => {
    expect(lexicon.length).toBeGreaterThanOrEqual(1850)
    expect(lexicon.length).toBeLessThanOrEqual(2000)
  })

  const cases: [string, Parameters<typeof validateAmuletSentence>[1]][] = [
    ['我吃肉', 'F-svo'],
    ['我的笔记本', 'F-long-possession'],
    ['我没有明信片', 'F-no-have'],
    ['院子有竹篮', 'F-existential'],
    ['他卖书', 'F-svo'],
    ['我做饭', 'F-svo'],
    ['我爱猫', 'F-svo'],
    ['山很高', 'F-degree'],
    ['水很冷', 'F-degree'],
    ['车很大', 'F-degree'],
    ['糖很甜', 'F-degree'],
    ['他比我高', 'F-comparison'],
    ['我喝茶吗', 'F-question'],
    ['因为下雨所以我不去', 'F-cause'],
  ]

  for (const [text, formula] of cases) {
    it(`parses ${text} as ${formula}`, () => {
      expect(validateAmuletSentence(ids(text), formula).valid).toBe(true)
    })
  }
})
