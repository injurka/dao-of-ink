import { describe, expect, it } from 'bun:test'
import { computePopoverPlacement } from './popover-placement'

describe('computePopoverPlacement', () => {
  it('places the popover below the anchor when space is available', () => {
    const result = computePopoverPlacement({ top: 120, bottom: 142, left: 400, width: 20 }, { width: 244, height: 180 }, { width: 1280, height: 720 })

    expect(result.side).toBe('bottom')
    expect(result.top).toBe(150)
    expect(result.left).toBe(288)
  })

  it('flips above the anchor when near the bottom edge', () => {
    const result = computePopoverPlacement({ top: 620, bottom: 642, left: 400, width: 20 }, { width: 244, height: 180 }, { width: 1280, height: 720 })

    expect(result.side).toBe('top')
    expect(result.top).toBe(432)
  })

  it('places to the right on short landscape viewports when neither top nor bottom fits', () => {
    const result = computePopoverPlacement({ top: 150, bottom: 172, left: 200, width: 20 }, { width: 244, height: 200 }, { width: 844, height: 360 })

    expect(result.side).toBe('right')
    expect(result.left).toBe(228)
    expect(result.top).toBe(61)
  })

  it('places to the left when right side lacks space on short viewports', () => {
    const result = computePopoverPlacement({ top: 150, bottom: 172, left: 660, width: 20 }, { width: 244, height: 200 }, { width: 844, height: 360 })

    expect(result.side).toBe('left')
    expect(result.left).toBe(408)
    expect(result.top).toBe(61)
  })

  it('clamps horizontally inside viewport', () => {
    const result = computePopoverPlacement({ top: 120, bottom: 142, left: 24, width: 20 }, { width: 244, height: 180 }, { width: 1280, height: 720 })

    expect(result.left).toBe(8)
  })
})
