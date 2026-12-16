import type { SharedMapTextures } from './pixi-map-textures'
import type { CameraSnapshot, WorldRect } from './use-world-camera'
import type { ScrollMapNodeView, ScrollWorldEdge, ScrollWorldRegion } from '~/04.features/research/types'
import { Container, Graphics, Sprite } from 'pixi.js'
import { createRegionBannerTexture } from './pixi-map-textures'

const COMPASS_RINGS = [460, 1080, 1950, 3100, 4400] as const

interface AnimatedEdgeCurve {
  fromX: number
  fromY: number
  ctrlX: number
  ctrlY: number
  toX: number
  toY: number
  minX: number
  maxX: number
  minY: number
  maxY: number
  tint: number
  speed: number
  phaseOffset: number
}

interface BannerEntry {
  signature: string
  region: ScrollWorldRegion
  sprite: Sprite
  width: number
  height: number
}

function drawDashedCircle(
  g: Graphics,
  radius: number,
  dashLength: number,
  gapLength: number,
  color: number,
  width: number,
  alpha: number,
) {
  const circumference = 2 * Math.PI * radius
  const stepAngle = ((dashLength + gapLength) / circumference) * Math.PI * 2
  const dashAngle = (dashLength / circumference) * Math.PI * 2
  const steps = Math.max(8, Math.floor((Math.PI * 2) / stepAngle))

  for (let i = 0; i < steps; i++) {
    const start = i * stepAngle
    const end = start + dashAngle
    g.moveTo(Math.cos(start) * radius, Math.sin(start) * radius)
    g.arc(
      0,
      0,
      radius,
      start,
      end,
    )
  }

  g.stroke({ width, color, alpha })
}

function drawDashedLine(
  g: Graphics,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  dashLength: number,
  gapLength: number,
  color: number,
  width: number,
  alpha: number,
) {
  const dx = x2 - x1
  const dy = y2 - y1
  const length = Math.hypot(dx, dy)

  if (length <= 0)
    return

  const ux = dx / length
  const uy = dy / length
  const step = dashLength + gapLength

  for (let d = 0; d < length; d += step) {
    const segEnd = Math.min(d + dashLength, length)
    g.moveTo(x1 + ux * d, y1 + uy * d)
    g.lineTo(x1 + ux * segEnd, y1 + uy * segEnd)
  }

  g.stroke({ width, color, alpha })
}

function evalQuadBezier(
  p0x: number,
  p0y: number,
  cx: number,
  cy: number,
  p1x: number,
  p1y: number,
  t: number,
): { x: number, y: number } {
  const inv = 1 - t

  return {
    x: inv * inv * p0x + 2 * inv * t * cx + t * t * p1x,
    y: inv * inv * p0y + 2 * inv * t * cy + t * t * p1y,
  }
}

function drawDashedQuadBezier(
  g: Graphics,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  dashLength: number,
  gapLength: number,
  color: number,
  width: number,
  startAlpha: number,
  endAlpha: number,
) {
  const approxLength = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)
  const sampleCount = Math.max(12, Math.min(80, Math.ceil(approxLength / 26)))
  const points: { x: number, y: number, dist: number }[] = []
  let totalDist = 0
  let prev = { x: x0, y: y0 }
  points.push({ x: x0, y: y0, dist: 0 })

  for (let i = 1; i <= sampleCount; i++) {
    const pt = evalQuadBezier(
      x0,
      y0,
      cx,
      cy,
      x1,
      y1,
      i / sampleCount,
    )
    totalDist += Math.hypot(pt.x - prev.x, pt.y - prev.y)
    points.push({ x: pt.x, y: pt.y, dist: totalDist })
    prev = pt
  }

  if (totalDist <= 1)
    return

  const uniformAlpha = Math.abs(startAlpha - endAlpha) < 0.01
  const step = dashLength + gapLength
  let idx = 0

  function sampleAtDist(targetDist: number): { x: number, y: number } {
    while (idx < points.length - 2 && points[idx + 1]!.dist < targetDist)
      idx++

    const a = points[idx]!
    const b = points[idx + 1]!
    const span = Math.max(0.001, b.dist - a.dist)
    const frac = Math.max(0, Math.min(1, (targetDist - a.dist) / span))

    return {
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
    }
  }

  for (let d = 0; d < totalDist; d += step) {
    const segEnd = Math.min(d + dashLength, totalDist)
    const startPt = sampleAtDist(d)
    const endPt = sampleAtDist(segEnd)
    g.moveTo(startPt.x, startPt.y)
    g.lineTo(endPt.x, endPt.y)

    if (!uniformAlpha) {
      const ratio = (d + segEnd) / (2 * totalDist)
      const alpha = startAlpha + (endAlpha - startAlpha) * ratio
      g.stroke({ width, color, alpha, cap: 'round' })
    }
  }

  if (uniformAlpha)
    g.stroke({ width, color, alpha: startAlpha, cap: 'round' })
}

export class PixiMapPaths {
  public readonly container = new Container({ label: 'map-paths' })
  /** 1:1 Screen-space container for region banners (mounted above worldContainer). */
  public readonly bannersContainer = new Container({ label: 'screen-region-banners' })

  private readonly cartographyGraphics = new Graphics({ label: 'cartography-rings' })
  private readonly edgesGraphics = new Graphics({ label: 'constellation-edges' })
  private readonly pulsesContainer = new Container({ label: 'qi-pulses' })

  private readonly sharedTextures: SharedMapTextures
  private readonly uiDpr: number
  private readonly pulsePool: Sprite[] = []
  private readonly bannerMap = new Map<string, BannerEntry>()
  private animatedCurves: AnimatedEdgeCurve[] = []
  private lastEdgesSignature = ''

  constructor(sharedTextures: SharedMapTextures, uiDpr: number) {
    this.sharedTextures = sharedTextures
    this.uiDpr = uiDpr
    this.container.addChild(this.cartographyGraphics, this.edgesGraphics, this.pulsesContainer)
    this.buildCartographyBackdrop()
  }

  private buildCartographyBackdrop() {
    const g = this.cartographyGraphics
    g.clear()

    COMPASS_RINGS.forEach((radius, index) => {
      const dash = index % 2 === 0 ? 12 : 4
      const gap = index % 2 === 0 ? 22 : 16
      const alpha = Math.max(0.05, 0.14 - index * 0.02)
      drawDashedCircle(
        g,
        radius,
        dash,
        gap,
        0xC9B484,
        index === 0 ? 1.5 : 1.1,
        alpha,
      )
    })

    drawDashedLine(
      g,
      -5400,
      0,
      7200,
      0,
      6,
      28,
      0xA6BFA9,
      1.1,
      0.07,
    )
    drawDashedLine(
      g,
      0,
      -3600,
      0,
      3400,
      6,
      28,
      0xA6BFA9,
      1.1,
      0.07,
    )
  }

  public sync(
    nodes: readonly ScrollMapNodeView[],
    edges: readonly ScrollWorldEdge[],
    regions: readonly ScrollWorldRegion[],
    sanctuaryPosition: { x: number, y: number, radius: number },
    showSanctuary: boolean,
  ) {
    this.syncEdges(
      nodes,
      edges,
      sanctuaryPosition,
      showSanctuary,
    )
    this.syncBanners(regions)
  }

  private syncEdges(
    nodes: readonly ScrollMapNodeView[],
    edges: readonly ScrollWorldEdge[],
    sanctuaryPosition: { x: number, y: number, radius: number },
    showSanctuary: boolean,
  ) {
    const nodeById = new Map(nodes.map(node => [node.id, node]))
    const visibleEdges = edges.filter(edge => edge.state !== 'hidden')
    const sig = `${showSanctuary ? 1 : 0}|${visibleEdges.map(e => `${e.id}:${e.state}`).join(',')}`

    if (sig === this.lastEdgesSignature)
      return

    this.lastEdgesSignature = sig
    const g = this.edgesGraphics
    g.clear()
    this.animatedCurves = []

    if (showSanctuary) {
      const origin = nodeById.get('scroll-ming')
      const sx = origin?.x ?? 0
      const sy = origin?.y ?? 0
      const tx = sanctuaryPosition.x
      const ty = sanctuaryPosition.y
      drawDashedQuadBezier(
        g,
        sx,
        sy,
        (sx + tx) / 2 - 48,
        (sy + ty) / 2,
        tx,
        ty,
        10,
        12,
        0xD4B06A,
        3,
        0.48,
        0.48,
      )
    }

    for (const edge of visibleEdges) {
      const from = nodeById.get(edge.fromId)
      const to = nodeById.get(edge.toId)

      if (!from || !to)
        continue

      const dx = to.x - from.x
      const dy = to.y - from.y
      const dist = Math.hypot(dx, dy) || 1
      const hash = edge.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
      const bendSign = hash % 2 === 0 ? 1 : -1
      const bend = Math.min(110, dist * 0.12) * bendSign
      const nx = -dy / dist
      const ny = dx / dist
      const cx = (from.x + to.x) / 2 + nx * bend
      const cy = (from.y + to.y) / 2 + ny * bend

      if (edge.state === 'completed') {
        g.moveTo(from.x, from.y)
        g.quadraticCurveTo(
          cx,
          cy,
          to.x,
          to.y,
        )
        g.stroke({ width: 16, color: 0xD7AE62, alpha: 0.16, cap: 'round' })

        g.moveTo(from.x, from.y)
        g.quadraticCurveTo(
          cx,
          cy,
          to.x,
          to.y,
        )
        g.stroke({ width: 5.4, color: 0xE6C47C, alpha: 0.82, cap: 'round' })

        this.animatedCurves.push({
          fromX: from.x,
          fromY: from.y,
          ctrlX: cx,
          ctrlY: cy,
          toX: to.x,
          toY: to.y,
          minX: Math.min(from.x, cx, to.x) - 40,
          maxX: Math.max(from.x, cx, to.x) + 40,
          minY: Math.min(from.y, cy, to.y) - 40,
          maxY: Math.max(from.y, cy, to.y) + 40,
          tint: 0x7EE2AB,
          speed: 0.14,
          phaseOffset: (hash % 17) / 17,
        })
      }
      else if (edge.state === 'active') {
        drawDashedQuadBezier(
          g,
          from.x,
          from.y,
          cx,
          cy,
          to.x,
          to.y,
          16,
          12,
          0x71B48E,
          5.2,
          0.72,
          0.72,
        )

        this.animatedCurves.push({
          fromX: from.x,
          fromY: from.y,
          ctrlX: cx,
          ctrlY: cy,
          toX: to.x,
          toY: to.y,
          minX: Math.min(from.x, cx, to.x) - 40,
          maxX: Math.max(from.x, cx, to.x) + 40,
          minY: Math.min(from.y, cy, to.y) - 40,
          maxY: Math.max(from.y, cy, to.y) + 40,
          tint: 0x8CE3B4,
          speed: 0.11,
          phaseOffset: (hash % 13) / 13,
        })
      }
      else {
        const fromRevealed = from.fogState === 'revealed'
        drawDashedQuadBezier(
          g,
          fromRevealed ? from.x : to.x,
          fromRevealed ? from.y : to.y,
          cx,
          cy,
          fromRevealed ? to.x : from.x,
          fromRevealed ? to.y : from.y,
          12,
          14,
          0x9ABBA2,
          4.2,
          0.48,
          0.1,
        )
      }
    }

    this.ensurePulsePool(this.animatedCurves.length * 2)
  }

  private ensurePulsePool(needed: number) {
    while (this.pulsePool.length < needed) {
      const sprite = new Sprite(this.sharedTextures.qiOrb)
      sprite.anchor.set(0.5)
      sprite.blendMode = 'add'
      sprite.visible = false
      this.pulsesContainer.addChild(sprite)
      this.pulsePool.push(sprite)
    }

    for (let i = needed; i < this.pulsePool.length; i++)
      this.pulsePool[i]!.visible = false
  }

  private syncBanners(regions: readonly ScrollWorldRegion[]) {
    const activeIds = new Set<string>()

    for (const region of regions) {
      if (!region.visible)
        continue

      activeIds.add(region.id)
      const sig = `${region.name}|${region.chineseNumeral}|${region.completedCount}/${region.totalCount}`
      const existing = this.bannerMap.get(region.id)

      if (existing && existing.signature === sig) {
        existing.region = region
        continue
      }

      if (existing) {
        existing.sprite.texture.destroy(true)
        this.bannersContainer.removeChild(existing.sprite)
        existing.sprite.destroy()
      }

      const baked = createRegionBannerTexture(region, this.uiDpr)
      const sprite = new Sprite({ texture: baked.texture, roundPixels: true })
      sprite.anchor.set(0.5)
      sprite.setSize(baked.width, baked.height)
      this.bannersContainer.addChild(sprite)

      this.bannerMap.set(region.id, {
        signature: sig,
        region,
        sprite,
        width: baked.width,
        height: baked.height,
      })
    }

    for (const [id, entry] of this.bannerMap) {
      if (activeIds.has(id))
        continue

      entry.sprite.texture.destroy(true)
      this.bannersContainer.removeChild(entry.sprite)
      entry.sprite.destroy()
      this.bannerMap.delete(id)
    }
  }

  public invalidateTextTextures() {
    for (const [id, entry] of this.bannerMap) {
      entry.sprite.texture.destroy(true)
      const baked = createRegionBannerTexture(entry.region, this.uiDpr)
      entry.sprite.texture = baked.texture
      entry.sprite.setSize(baked.width, baked.height)
      entry.width = baked.width
      entry.height = baked.height
      this.bannerMap.set(id, entry)
    }
  }

  public update(timeSec: number, cam: CameraSnapshot, reducedMotion: boolean) {
    const visibleRect: WorldRect = cam.visibleWorldRect
    const cameraScale = cam.scale

    // Update Qi trail flow orbs
    const pulsesPerEdge = 2
    const showPulses = !reducedMotion && cameraScale >= 0.14

    if (!showPulses) {
      for (const sprite of this.pulsePool)
        sprite.visible = false
    }
    else {
      let poolIdx = 0

      for (const curve of this.animatedCurves) {
        const inView = curve.maxX >= visibleRect.minX
          && curve.minX <= visibleRect.maxX
          && curve.maxY >= visibleRect.minY
          && curve.minY <= visibleRect.maxY

        for (let k = 0; k < pulsesPerEdge; k++) {
          const sprite = this.pulsePool[poolIdx++]

          if (!sprite)
            continue

          if (!inView) {
            sprite.visible = false
            continue
          }

          const t = (timeSec * curve.speed + curve.phaseOffset + k / pulsesPerEdge) % 1
          const pos = evalQuadBezier(
            curve.fromX,
            curve.fromY,
            curve.ctrlX,
            curve.ctrlY,
            curve.toX,
            curve.toY,
            t,
          )
          const edgeFade = Math.sin(t * Math.PI)

          sprite.visible = true
          sprite.position.set(pos.x, pos.y)
          sprite.tint = curve.tint
          sprite.alpha = 0.72 * edgeFade
          const orbSize = 16 + edgeFade * 8
          sprite.setSize(orbSize, orbSize)
        }
      }
    }

    // Update 1:1 Retina screen-space regional banners (sharp at every zoom level!)
    const bannerAlpha = cameraScale <= 0.5
      ? 0.96
      : cameraScale >= 0.8
        ? 0.32
        : 0.96 - ((cameraScale - 0.5) / 0.3) * 0.64

    for (const entry of this.bannerMap.values()) {
      const sx = entry.region.centerX * cameraScale + cam.offsetX
      const sy = (entry.region.centerY - 48) * cameraScale + cam.offsetY
      const halfW = entry.width / 2
      const halfH = entry.height / 2
      const inView = sx + halfW >= -20
        && sx - halfW <= cam.viewportWidth + 20
        && sy + halfH >= -20
        && sy - halfH <= cam.viewportHeight + 20

      entry.sprite.visible = inView

      if (!inView)
        continue

      entry.sprite.position.set(sx, sy)
      entry.sprite.alpha = bannerAlpha
    }
  }

  public destroy() {
    for (const entry of this.bannerMap.values()) {
      entry.sprite.texture.destroy(true)
      entry.sprite.destroy()
    }

    this.bannerMap.clear()
    this.pulsePool.length = 0
    this.bannersContainer.destroy({ children: true })
    this.container.destroy({ children: true })
  }
}
