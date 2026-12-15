export type CoachSide = 'top' | 'bottom' | 'left' | 'right'
export type CoachPlacement = CoachSide | 'auto'

export interface CoachRect {
  top: number
  bottom: number
  left: number
  right: number
}

export interface CoachViewport {
  width: number
  height: number
}

export interface CoachBubbleSize {
  width: number
  height: number
}

const ALL_SIDES: readonly CoachSide[] = ['top', 'bottom', 'right', 'left']

function fitsSide(
  side: CoachSide,
  space: Record<CoachSide, number>,
  bubble: CoachBubbleSize,
  margin: number,
): boolean {
  return (side === 'top' || side === 'bottom')
    ? space[side] >= bubble.height + margin
    : space[side] >= bubble.width + margin
}

export function chooseCoachSide(
  rect: CoachRect,
  bubble: CoachBubbleSize,
  viewport: CoachViewport,
  placement: CoachPlacement,
  gap = 12,
  margin = 12,
): CoachSide {
  const space: Record<CoachSide, number> = {
    top: rect.top - gap,
    bottom: viewport.height - rect.bottom - gap,
    left: rect.left - gap,
    right: viewport.width - rect.right - gap,
  }

  if (placement !== 'auto') {
    if (fitsSide(
      placement,
      space,
      bubble,
      margin,
    )) {
      return placement
    }

    const fallbacks: readonly CoachSide[] = (placement === 'left' || placement === 'right')
      ? ['bottom', 'top']
      : [placement === 'top' ? 'bottom' : 'top']

    for (const candidate of fallbacks) {
      if (fitsSide(
        candidate,
        space,
        bubble,
        margin,
      )) {
        return candidate
      }
    }
  }

  return ALL_SIDES.reduce<CoachSide>((best, side) => (space[side] > space[best] ? side : best), 'top')
}
