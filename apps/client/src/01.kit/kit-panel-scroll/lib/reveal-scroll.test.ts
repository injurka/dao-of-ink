import { describe, expect, it } from 'bun:test'
import { getRevealScrollDelta } from './reveal-scroll'

describe('panel-local reveal scrolling', () => {
  const viewport = { top: 100, bottom: 300 }

  it('does not move the panel when the result is fully visible', () => {
    expect(getRevealScrollDelta({ top: 120, bottom: 280 }, viewport)).toBe(0)
  })

  it('scrolls only far enough to reveal a result below the viewport', () => {
    expect(getRevealScrollDelta({ top: 260, bottom: 350 }, viewport)).toBe(50)
  })

  it('reveals a target above the viewport', () => {
    expect(getRevealScrollDelta({ top: 80, bottom: 160 }, viewport)).toBe(-20)
  })

  it('starts at the beginning of a result taller than the viewport', () => {
    expect(getRevealScrollDelta({ top: 160, bottom: 500 }, viewport)).toBe(60)
  })
})
