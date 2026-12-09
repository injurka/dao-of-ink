import type { ScenePoint } from './inkstone-layout'
import { Container, Graphics } from 'pixi.js'
import { STONE_RADIUS } from './inkstone-layout'

interface Fleck extends ScenePoint {
  age: number
  type: 'drop' | 'ink'
}

export function createInkstoneLiquid() {
  const view = new Container()
  const interior = new Container()
  const mask = new Graphics().ellipse(
    0,
    0,
    STONE_RADIUS.x,
    STONE_RADIUS.y,
  ).fill(0xFFFFFF)
  const pool = new Graphics()
  const ripples = new Graphics()
  const falling = new Graphics()
  const flecks: Fleck[] = []

  interior.addChild(pool, ripples)
  interior.mask = mask
  view.addChild(mask, interior, falling)

  let radius = 0
  let darkness = 0
  let previousRadius = -1
  let previousDarkness = -1

  function updatePool(drops: number, ground: number, frames: number) {
    const targetRadius = drops ? 0.53 + drops * 0.068 : 0
    const targetDarkness = Math.min(1, ground * (drops > 4 ? 0.62 : drops <= 2 ? 1 : 0.89))
    const ease = 1 - 0.88 ** frames

    radius += (targetRadius - radius) * ease
    darkness += (targetDarkness - darkness) * ease

    if (Math.abs(radius - previousRadius) < 0.002 && Math.abs(darkness - previousDarkness) < 0.002)
      return

    previousRadius = radius
    previousDarkness = darkness
    pool.clear()

    if (radius < 0.01)
      return

    const x = STONE_RADIUS.x * radius
    const y = STONE_RADIUS.y * radius

    pool.ellipse(
      0,
      3,
      x,
      y,
    ).fill({ color: 0x171F20, alpha: 0.85 }).ellipse(
      0,
      2,
      x - 1,
      y - 1,
    ).fill({ color: 0x8CA49B, alpha: 0.43 }).ellipse(
      0,
      2,
      x - 1,
      y - 1,
    ).fill({ color: 0x0B0B10, alpha: darkness * 0.96 }).ellipse(
      0,
      2,
      x - 1,
      y - 1,
    ).stroke({ width: 1.4, color: 0xCED3BB, alpha: 0.37 - darkness * 0.14 }).ellipse(
      -x * 0.27,
      -y * 0.52,
      x * 0.34,
      y * 0.09,
    ).fill({ color: 0xDBE4D0, alpha: 0.09 - darkness * 0.04 })
  }

  function updateFlecks(frames: number) {
    if (!flecks.length)
      return

    ripples.clear()
    falling.clear()

    for (let i = flecks.length - 1; i >= 0; i--) {
      const fleck = flecks[i]!
      fleck.age += frames
      const { x, y, age, type } = fleck

      if (age > 42) {
        flecks.splice(i, 1)
        continue
      }

      if (type === 'drop' && age < 10) {
        falling.ellipse(
          x,
          y - 21 * (1 - (age / 10) ** 2),
          3,
          4,
        )
          .fill(0xC9DCCA)
      }
      else if (type === 'drop') {
        const spread = age - 9

        ripples.ellipse(
          x,
          y,
          spread * 1.48,
          spread * 0.7,
        )
          .stroke({ width: 1.5, color: 0xC3E0D9, alpha: 0.65 * (1 - age / 43) })
      }
      else {
        ripples.ellipse(
          x,
          y,
          7 + age * 0.26,
          2 + age * 0.14,
        )
          .fill({ color: 0x0B0A10, alpha: 0.42 * (1 - age / 43) })
          .circle(x + 5 + age * 0.46, y - 4 - age * 0.13, 1.2)
          .fill({ color: 0xC1B8A0, alpha: 0.38 * (1 - age / 43) })
      }
    }
  }

  function splash(point: ScenePoint, type: Fleck['type']) {
    flecks.push({ ...point, type, age: 0 })
  }

  function clear() {
    flecks.length = 0
    ripples.clear()
    falling.clear()
  }

  return {
    view,
    updatePool,
    updateFlecks,
    splash,
    clear,
  }
}

export function paintInkSample(
  graphics: Graphics,
  start: ScenePoint,
  end: ScenePoint,
  distance: number,
  drops: number,
) {
  const darkness = drops > 4 ? 0.43 : drops <= 2 ? 0.96 : 0.82
  const width = Math.max(3, (drops <= 2 ? 14 : 11) - distance * 0.26)
  const opacity = 0.55 + Math.min(0.45, distance * 0.12)

  graphics.moveTo(start.x, start.y).lineTo(end.x, end.y).stroke({ width, cap: 'round', color: 0x241A12, alpha: darkness * 0.16 * opacity }).moveTo(start.x, start.y).lineTo(end.x, end.y).stroke({ width: width * 0.68, cap: 'round', color: 0x130F10, alpha: darkness * opacity })
}
