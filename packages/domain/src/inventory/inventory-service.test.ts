import { describe, expect, test } from 'bun:test'
import { countCharacters, exchangeCharacters } from './inventory-service'

describe('inventory transactions', () => {
  test('repeated ingredients require separate copies and failure changes nothing', () => {
    const stock = { wood: 1, fire: 3 }

    expect(countCharacters(['wood', 'wood'])).toEqual({ wood: 2 })

    expect(exchangeCharacters(stock, ['wood', 'wood'], 'forest')).toBeNull()

    expect(stock).toEqual({ wood: 1, fire: 3 })
  })

  test('ingredients are consumed together and the output stacks', () => {
    const stock = { wood: 4, fire: 3, forest: 2 }

    expect(exchangeCharacters(stock, ['wood', 'wood'], 'forest')).toEqual({ wood: 2, fire: 3, forest: 3 })

    expect(stock.wood).toBe(4)
  })

  test('a missing ingredient cannot be created through an exchange', () => {
    expect(exchangeCharacters({ wood: 2 }, ['wood', 'fire'], 'forest')).toBeNull()
  })

  test('output cannot overflow the integer stock counter', () => {
    expect(exchangeCharacters({ wood: 1, forest: Number.MAX_SAFE_INTEGER }, ['wood'], 'forest')).toBeNull()
  })

  test('a result matching an ingredient is credited after consuming it', () => {
    expect(exchangeCharacters({ wood: 2 }, ['wood'], 'wood')).toEqual({ wood: 2 })
  })
})
