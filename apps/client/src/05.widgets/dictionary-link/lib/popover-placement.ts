export interface AnchorRect {
  top: number
  bottom: number
  left: number
  width: number
}

export interface Size2D {
  width: number
  height: number
}

export interface PopoverPlacement {
  top: number
  left: number
  arrowLeft: number
  side: 'top' | 'bottom'
}

const VIEWPORT_EDGE = 10
const ANCHOR_GAP = 10
const ARROW_INSET = 20

export function computePopoverPlacement(anchor: AnchorRect, popover: Size2D, viewport: Size2D): PopoverPlacement {
  const spaceBelow = viewport.height - anchor.bottom - ANCHOR_GAP - VIEWPORT_EDGE
  const spaceAbove = anchor.top - ANCHOR_GAP - VIEWPORT_EDGE
  const side: 'top' | 'bottom' = spaceBelow >= popover.height || spaceBelow >= spaceAbove ? 'bottom' : 'top'

  const top = side === 'bottom'
    ? Math.min(anchor.bottom + ANCHOR_GAP, Math.max(VIEWPORT_EDGE, viewport.height - popover.height - VIEWPORT_EDGE))
    : Math.max(VIEWPORT_EDGE, anchor.top - ANCHOR_GAP - popover.height)

  const anchorCenterX = anchor.left + anchor.width / 2
  const maxLeft = Math.max(VIEWPORT_EDGE, viewport.width - popover.width - VIEWPORT_EDGE)
  const left = Math.max(VIEWPORT_EDGE, Math.min(anchorCenterX - popover.width / 2, maxLeft))

  const maxArrowLeft = Math.max(ARROW_INSET, popover.width - ARROW_INSET)
  const arrowLeft = Math.max(ARROW_INSET, Math.min(anchorCenterX - left, maxArrowLeft))

  return {
    top: Math.round(top),
    left: Math.round(left),
    arrowLeft: Math.round(arrowLeft),
    side,
  }
}
