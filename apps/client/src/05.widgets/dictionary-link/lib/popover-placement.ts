export type PopoverSide = 'top' | 'bottom' | 'left' | 'right'

export interface AnchorRect {
  top: number
  bottom: number
  left: number
  width: number
  right?: number
}

export interface Size2D {
  width: number
  height: number
}

export interface PopoverPlacement {
  top: number
  left: number
  side: PopoverSide
}

const VIEWPORT_EDGE = 8
const ANCHOR_GAP = 8

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

export function computePopoverPlacement(anchor: AnchorRect, popover: Size2D, viewport: Size2D): PopoverPlacement {
  const anchorRight = anchor.right ?? anchor.left + anchor.width
  const spaceBelow = viewport.height - anchor.bottom - ANCHOR_GAP - VIEWPORT_EDGE
  const spaceAbove = anchor.top - ANCHOR_GAP - VIEWPORT_EDGE
  const spaceRight = viewport.width - anchorRight - ANCHOR_GAP - VIEWPORT_EDGE
  const spaceLeft = anchor.left - ANCHOR_GAP - VIEWPORT_EDGE

  let side: PopoverSide

  if (spaceBelow >= popover.height) {
    side = 'bottom'
  }
  else if (spaceAbove >= popover.height) {
    side = 'top'
  }
  else if (spaceRight >= popover.width || spaceLeft >= popover.width) {
    side = spaceRight >= spaceLeft ? 'right' : 'left'
  }
  else {
    const candidates: Array<{ side: PopoverSide, ratio: number }> = [
      { side: 'bottom', ratio: spaceBelow / Math.max(1, popover.height) },
      { side: 'top', ratio: spaceAbove / Math.max(1, popover.height) },
      { side: 'right', ratio: spaceRight / Math.max(1, popover.width) },
      { side: 'left', ratio: spaceLeft / Math.max(1, popover.width) },
    ]
    candidates.sort((a, b) => b.ratio - a.ratio)
    side = candidates[0]!.side
  }

  if (side === 'left' || side === 'right') {
    const left = side === 'right'
      ? Math.min(anchorRight + ANCHOR_GAP, Math.max(VIEWPORT_EDGE, viewport.width - popover.width - VIEWPORT_EDGE))
      : Math.max(VIEWPORT_EDGE, anchor.left - ANCHOR_GAP - popover.width)

    const anchorCenterY = (anchor.top + anchor.bottom) / 2
    const maxTop = Math.max(VIEWPORT_EDGE, viewport.height - popover.height - VIEWPORT_EDGE)
    const top = clamp(anchorCenterY - popover.height / 2, VIEWPORT_EDGE, maxTop)

    return {
      top: Math.round(top),
      left: Math.round(left),
      side,
    }
  }

  const top = side === 'bottom'
    ? Math.min(anchor.bottom + ANCHOR_GAP, Math.max(VIEWPORT_EDGE, viewport.height - popover.height - VIEWPORT_EDGE))
    : Math.max(VIEWPORT_EDGE, anchor.top - ANCHOR_GAP - popover.height)

  const anchorCenterX = anchor.left + anchor.width / 2
  const maxLeft = Math.max(VIEWPORT_EDGE, viewport.width - popover.width - VIEWPORT_EDGE)
  const left = clamp(anchorCenterX - popover.width / 2, VIEWPORT_EDGE, maxLeft)

  return {
    top: Math.round(top),
    left: Math.round(left),
    side,
  }
}
