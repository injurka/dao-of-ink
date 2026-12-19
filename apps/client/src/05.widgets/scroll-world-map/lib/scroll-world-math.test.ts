import type { PuzzleNode } from '~/04.features/research/types'
import { describe, expect, it } from 'bun:test'
import { findHexNodeAtLocalPoint, getHexCenter } from './hex-geometry'
import { computePinchCameraState, computeVisibleWorldRect, interpolateLogScale } from './use-world-camera'

describe('findHexNodeAtLocalPoint', () => {
  const nodes: PuzzleNode[] = [
    {
      id: 'target',
      q: 0,
      r: 0,
      type: 'target',
      character: '明',
    },
    {
      id: 'left',
      q: -1,
      r: 0,
      type: 'empty',
      requiredCharacter: '日',
    },
    {
      id: 'right',
      q: 1,
      r: 0,
      type: 'empty',
      requiredCharacter: '月',
    },
  ]

  it('finds the closest hex cell under a local board point', () => {
    const rightCenter = getHexCenter(1, 0, 38)
    const hit = findHexNodeAtLocalPoint(
      nodes,
      38,
      1,
      rightCenter.x + 6,
      rightCenter.y - 4,
      true,
    )

    expect(hit?.id).toBe('right')
  })

  it('accounts for innerGridScale on dense boards', () => {
    const leftCenter = getHexCenter(-1, 0, 38)
    const hit = findHexNodeAtLocalPoint(
      nodes,
      38,
      0.88,
      leftCenter.x * 0.88,
      leftCenter.y * 0.88,
      true,
    )

    expect(hit?.id).toBe('left')
  })

  it('ignores non-empty target cells when onlyEmpty is enabled', () => {
    expect(findHexNodeAtLocalPoint(
      nodes,
      38,
      1,
      0,
      0,
      true,
    )).toBeUndefined()
    expect(findHexNodeAtLocalPoint(
      nodes,
      38,
      1,
      0,
      0,
      false,
    )?.id).toBe('target')
  })
})

describe('world camera math', () => {
  it('keeps the edges of the whole map visible at phone overview scale', () => {
    const rect = computeVisibleWorldRect(
      422,
      195,
      0.02,
      844,
      390,
      0,
    )

    expect(rect).toEqual({ minX: -21100, maxX: 21100, minY: -9750, maxY: 9750 })
  })

  it('keeps the anchored world point fixed under the pinch midpoint during zoom', () => {
    const anchor = {
      startDistance: 100,
      startScale: 0.5,
      worldAnchorX: 300,
      worldAnchorY: -150,
    }
    const result = computePinchCameraState(
      anchor,
      420,
      260,
      200,
      640,
      360,
      0.11,
      1.45,
    )

    expect(result.scale).toBeCloseTo(1.0, 5)
    expect(result.wasScaleClamped).toBe(false)

    // Verify worldAnchor projects right back onto the midpoint (420, 260)
    const offsetX = 640 - result.x * result.scale
    const offsetY = 360 - result.y * result.scale
    expect(anchor.worldAnchorX * result.scale + offsetX).toBeCloseTo(420, 4)
    expect(anchor.worldAnchorY * result.scale + offsetY).toBeCloseTo(260, 4)
  })

  it('clamps scale and flags clamping when pinching past bounds', () => {
    const anchor = {
      startDistance: 100,
      startScale: 1.2,
      worldAnchorX: 0,
      worldAnchorY: 0,
    }
    const result = computePinchCameraState(
      anchor,
      500,
      300,
      400,
      500,
      300,
      0.11,
      1.45,
    )

    expect(result.scale).toBe(1.45)
    expect(result.wasScaleClamped).toBe(true)
  })

  it('interpolates scale logarithmically for uniform zoom speed', () => {
    expect(interpolateLogScale(0.25, 1, 0)).toBeCloseTo(0.25, 5)
    expect(interpolateLogScale(0.25, 1, 0.5)).toBeCloseTo(0.5, 5)
    expect(interpolateLogScale(0.25, 1, 1)).toBeCloseTo(1, 5)
  })

  it('computes expanded visible world bounds from camera offset and viewport size', () => {
    const rect = computeVisibleWorldRect(
      500,
      300,
      0.5,
      1000,
      600,
      200,
    )

    expect(rect.minX).toBeCloseTo(-1400, 4)
    expect(rect.maxX).toBeCloseTo(1400, 4)
    expect(rect.minY).toBeCloseTo(-1000, 4)
    expect(rect.maxY).toBeCloseTo(1000, 4)
  })
})
