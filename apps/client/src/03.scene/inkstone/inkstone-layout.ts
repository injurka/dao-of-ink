export type InkstoneTool = 'dropper' | 'stick' | 'brush' | 'cloth'

export interface ScenePoint {
  x: number
  y: number
}

export const STONE_RADIUS = { x: 147, y: 82 }
export const PAPER_SIZE = { x: 232, y: 150 }

export function getInkstoneLayout(portrait: boolean) {
  if (portrait) {
    return {
      width: 420,
      height: 550,
      stone: { x: 210, y: 164 },
      paper: { x: 224, y: 423 },
      tools: {
        dropper: { x: 123, y: 55 },
        stick: { x: 328, y: 57 },
        brush: { x: 142, y: 310 },
        cloth: { x: 345, y: 312 },
      },
    }
  }

  return {
    width: 800,
    height: 410,
    stone: { x: 294, y: 220 },
    paper: { x: 629, y: 236 },
    tools: {
      dropper: { x: 109, y: 83 },
      stick: { x: 382, y: 83 },
      brush: { x: 611, y: 95 },
      cloth: { x: 127, y: 332 },
    },
  }
}

export function isOnInkstone(point: ScenePoint, center: ScenePoint) {
  return ((point.x - center.x) / STONE_RADIUS.x) ** 2 + ((point.y - center.y) / STONE_RADIUS.y) ** 2 <= 1
}

export function isOnInkPaper(point: ScenePoint, center: ScenePoint) {
  return Math.abs(point.x - center.x) < PAPER_SIZE.x / 2 - 9
    && Math.abs(point.y - center.y) < PAPER_SIZE.y / 2 - 9
}
