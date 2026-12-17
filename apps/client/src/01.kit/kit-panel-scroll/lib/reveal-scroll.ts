interface VerticalBounds {
  top: number
  bottom: number
}

/** Scroll the minimum necessary distance to reveal a target in a panel. */
export function getRevealScrollDelta(target: VerticalBounds, viewport: VerticalBounds): number {
  if (target.bottom - target.top > viewport.bottom - viewport.top || target.top < viewport.top)
    return target.top - viewport.top

  if (target.bottom > viewport.bottom)
    return target.bottom - viewport.bottom

  return 0
}
