import { describe, expect, it } from 'bun:test'
import { distinctTabletsHint } from './distinct-tablets-hint'

describe('distinctTabletsHint', () => {
  it('says how many different signs are still missing in the chain', () => {
    expect(distinctTabletsHint(0, 3)).toBe('нужно ещё 3 знака')
    expect(distinctTabletsHint(1, 3)).toBe('нужно ещё 2 знака')
    expect(distinctTabletsHint(2, 3)).toBe('нужен ещё 1 знак')
  })

  it('uses the right verb and plural form for the remaining count', () => {
    expect(distinctTabletsHint(0, 5)).toBe('нужно ещё 5 знаков')
    expect(distinctTabletsHint(1, 12)).toBe('нужно ещё 11 знаков')
    expect(distinctTabletsHint(1, 22)).toBe('нужен ещё 21 знак')
  })

  it('returns null once the threshold is reached', () => {
    expect(distinctTabletsHint(3, 3)).toBeNull()
    expect(distinctTabletsHint(4, 3)).toBeNull()
  })
})
