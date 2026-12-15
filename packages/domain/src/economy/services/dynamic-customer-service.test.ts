import { allCharacters, customers } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { generateDynamicHskCustomers } from './dynamic-customer-service'

describe('dynamic HSK customers', () => {
  it('generates regular guests for unlocked signs not already requested by the available catalog', () => {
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

  it('finds guests for advanced HSK signs without raising payouts past the regular range', () => {
    const target = allCharacters.find(character => character.hskLevel === 9)!
    const [guest] = generateDynamicHskCustomers(
      [target.id],
      [],
      allCharacters,
      30,
    )

    expect(guest?.acceptedItemIds).toEqual([target.id])
    expect(guest?.reward).toEqual({ copper: 15, reputation: 3 })
  })
})
