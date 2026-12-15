import type { GridConnection } from '~/04.features/research/types'

export interface HexPoint {
  x: number
  y: number
}

export interface HexLineSegment {
  x1: number
  y1: number
  x2: number
  y2: number
}

export function getHexCenter(q: number, r: number, hexSize: number): HexPoint {
  return {
    x: hexSize * Math.sqrt(3) * (q + r / 2),
    y: hexSize * (3 / 2) * r,
  }
}

export function getHexConnectionSegment(conn: GridConnection, hexSize: number, insetRatio = 0.62): HexLineSegment {
  const start = getHexCenter(conn.q1, conn.r1, hexSize)
  const end = getHexCenter(conn.q2, conn.r2, hexSize)
  const dx = end.x - start.x
  const dy = end.y - start.y
  const maxAxis = Math.max(Math.abs(dx), Math.abs(dy), 1)
  const inset = Math.min(0.45, (hexSize * insetRatio) / maxAxis)

  return {
    x1: start.x + dx * inset,
    y1: start.y + dy * inset,
    x2: end.x - dx * inset,
    y2: end.y - dy * inset,
  }
}
