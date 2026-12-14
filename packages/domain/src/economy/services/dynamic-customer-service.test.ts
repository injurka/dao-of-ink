import { allCharacters, customers, lexicon } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { generateDynamicHskCustomers, generateDynamicWordOrders } from './dynamic-customer-service'

describe('dynamic HSK customers and compound word orders', () => {
  it('generates regular guests only for unlocked HSK 1-3 signs not already in static customers', () => {
    const hsk3Extras = allCharacters
      .filter(c => c.hskLevel === 2 || c.hskLevel === 3)
      .slice(0, 12)
      .map(c => c.id)

    const generated = generateDynamicHskCustomers(
      ['R-shui', 'R-ri', ...hsk3Extras],
      customers,
      allCharacters,
      15,
      2,
    )

    expect(generated.length).toBeGreaterThan(0)
    expect(generated.length).toBeLessThanOrEqual(2)

    for (const guest of generated) {
      expect(guest.kind).toBe('regular')
      expect(guest.requestKind).toBe('character')
      expect(guest.requiredCharacterIds?.length).toBe(1)
      expect(guest.studyLine?.target).toBeDefined()
    }
  })

  it('builds compound word orders on the order board once both glyphs are unlocked', () => {
    const byGlyph = new Map(allCharacters.map(c => [c.char, c.id] as const))
    const unlocked = ['我', '喝', '茶', '看', '书', '朋', '友', '老', '师', '今', '天']
      .map(glyph => byGlyph.get(glyph)!)

    const orders = generateDynamicWordOrders(
      unlocked,
      lexicon,
      allCharacters,
      [],
      4,
    )

    expect(orders.length).toBeGreaterThan(0)
    expect(orders.every(o => o.id.startsWith('ORD-word-'))).toBe(true)

    const withoutFirst = generateDynamicWordOrders(
      unlocked,
      lexicon,
      allCharacters,
      [orders[0]!.id],
      4,
    )
    expect(withoutFirst.some(o => o.id === orders[0]!.id)).toBe(false)
  })
})
