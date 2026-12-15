import { describe, expect, it } from 'bun:test'
import { computePopoverPlacement } from './popover-placement'

describe('computePopoverPlacement', () => {
  it('places the popover below the anchor when space is available', () => {
    const result = computePopoverPlacement({ top: 120, bottom: 142, left: 400, width: 20 }, { width: 312, height: 220 }, { width: 1280, height: 720 })

    expect(result.side).toBe('bottom')
    expect(result.top).toBe(152)
    expect(result.left).toBe(254)
    expect(result.arrowLeft).toBe(156)
  })

  it('flips above the anchor when near the bottom edge', () => {
    const result = computePopoverPlacement({ top: 620, bottom: 642, left: 400, width: 20 }, { width: 312, height: 220 }, { width: 1280, height: 720 })

    expect(result.side).toBe('top')
    expect(result.top).toBe(390)
  })

  it('clamps horizontally inside viewport and keeps arrow aligned to anchor', () => {
    const result = computePopoverPlacement({ top: 120, bottom: 142, left: 24, width: 20 }, { width: 312, height: 220 }, { width: 1280, height: 720 })

    expect(result.left).toBe(10)
    expect(result.arrowLeft).toBe(24)
  })
})
