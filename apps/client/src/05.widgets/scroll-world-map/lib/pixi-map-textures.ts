import type { CharacterData } from '@dao-of-ink/data'
import type { GridConnection, PuzzleNode, ScrollMapNodeView, ScrollWorldRegion } from '~/04.features/research/types'
import { CanvasSource, Texture } from 'pixi.js'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { getHexCenter, getHexConnectionSegment } from './hex-geometry'
import { paintMedallion } from './paint-medallion'

const FONT_FAMILY = '"Maple Mono CN", monospace'

/** Ratio of canvas size to disc diameter for shared 1024px parchment textures (includes soft shadow margin). */
export const PARCHMENT_CANVAS_SIZE = 1024
export const PARCHMENT_DISC_RADIUS = 424
export const PARCHMENT_SPRITE_SCALE_RATIO = PARCHMENT_CANVAS_SIZE / (PARCHMENT_DISC_RADIUS * 2)
export const GLYPH_TEXTURE_OVERSAMPLE = 3

export interface LocalHitRect {
  id: string
  x: number
  y: number
  width: number
  height: number
}

export interface SizedTexture {
  texture: Texture
  width: number
  height: number
}

export interface IslandDetailBakeResult {
  texture: Texture
  chipRects: LocalHitRect[]
}

export interface SanctuaryIdleBakeResult {
  texture: Texture
  buttonRect: LocalHitRect
}

export interface SharedMapTextures {
  parchmentNormal: Texture
  parchmentCompleted: Texture
  parchmentMissing: Texture
  parchmentSanctuary: Texture
  dashedInnerRing: Texture
  selectedHalo: Texture
  readyBeacon: Texture
  finishedAura: Texture
  fogPartingRing: Texture
  glimpseMist: Texture
  glimpseOuterRing: Texture
  glimpseInnerRing: Texture
  qiOrb: Texture
  destroy: () => void
}

function createCanvas2d(width: number, height: number): { canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  return {
    canvas,
    ctx: canvas.getContext('2d'),
  }
}

/**
 * Wraps a world-space Canvas2D into a GPU Texture with mipmapping for smooth scaling.
 */
function createWorldTexture(canvas: HTMLCanvasElement): Texture {
  const source = new CanvasSource({
    resource: canvas,
    autoGenerateMipmaps: true,
    scaleMode: 'linear',
    antialias: true,
  })

  return new Texture({ source })
}

/**
 * Wraps a 1:1 screen-space UI Canvas2D (baked at native DPR) WITHOUT mipmap blur
 * so text maps pixel-for-pixel to physical screen pixels with HTML-level sharpness.
 */
function createScreenUiTexture(canvas: HTMLCanvasElement): Texture {
  const source = new CanvasSource({
    resource: canvas,
    autoGenerateMipmaps: false,
    scaleMode: 'linear',
    antialias: true,
  })

  return new Texture({ source })
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.roundRect(
    x,
    y,
    width,
    height,
    r,
  )
}

function drawYinYang(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
) {
  ctx.save()
  ctx.translate(cx, cy)

  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = Math.max(2, radius * 0.095)

  ctx.beginPath()
  ctx.arc(
    0,
    0,
    radius,
    0,
    Math.PI * 2,
  )
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(
    0,
    0,
    radius,
    -Math.PI / 2,
    Math.PI / 2,
  )
  ctx.arc(
    0,
    radius / 2,
    radius / 2,
    Math.PI / 2,
    -Math.PI / 2,
    true,
  )
  ctx.arc(
    0,
    -radius / 2,
    radius / 2,
    Math.PI / 2,
    -Math.PI / 2,
    false,
  )
  ctx.closePath()
  ctx.fill()

  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.arc(
    0,
    -radius / 2,
    radius * 0.16,
    0,
    Math.PI * 2,
  )
  ctx.fill()

  ctx.globalCompositeOperation = 'source-over'
  ctx.beginPath()
  ctx.arc(
    0,
    radius / 2,
    radius * 0.16,
    0,
    Math.PI * 2,
  )
  ctx.fill()

  ctx.restore()
}

interface ParchmentPalette {
  frameStops: readonly [string, string, string]
  surfaceStops: readonly [string, string, string]
  outerBorder: string
  innerBorder: string
  innerShadow: string
  outerGlowColor?: string
  alpha?: number
}

function createParchmentDiscTexture(palette: ParchmentPalette): Texture {
  const size = PARCHMENT_CANVAS_SIZE
  const half = size / 2
  const r = PARCHMENT_DISC_RADIUS
  const { canvas, ctx } = createCanvas2d(size, size)

  if (ctx) {
    ctx.save()
    ctx.globalAlpha = palette.alpha ?? 1

    if (palette.outerGlowColor) {
      const glow = ctx.createRadialGradient(
        half,
        half,
        r * 0.88,
        half,
        half,
        half,
      )
      glow.addColorStop(0, palette.outerGlowColor)
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(
        half,
        half,
        half,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }

    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)'
    ctx.shadowBlur = 52
    ctx.shadowOffsetY = 16

    const frameGrad = ctx.createRadialGradient(
      half,
      half * 0.94,
      0,
      half,
      half,
      r,
    )
    frameGrad.addColorStop(0, palette.frameStops[0])
    frameGrad.addColorStop(0.72, palette.frameStops[1])
    frameGrad.addColorStop(1, palette.frameStops[2])
    ctx.fillStyle = frameGrad
    ctx.beginPath()
    ctx.arc(
      half,
      half,
      r,
      0,
      Math.PI * 2,
    )
    ctx.fill()
    ctx.restore()

    ctx.strokeStyle = palette.outerBorder
    ctx.lineWidth = 4.5
    ctx.beginPath()
    ctx.arc(
      half,
      half,
      r - 2.25,
      0,
      Math.PI * 2,
    )
    ctx.stroke()

    const innerR = r * 0.93
    const surfaceGrad = ctx.createRadialGradient(
      half * 0.97,
      half * 0.92,
      0,
      half,
      half,
      innerR,
    )
    surfaceGrad.addColorStop(0, palette.surfaceStops[0])
    surfaceGrad.addColorStop(0.68, palette.surfaceStops[1])
    surfaceGrad.addColorStop(1, palette.surfaceStops[2])
    ctx.fillStyle = surfaceGrad
    ctx.beginPath()
    ctx.arc(
      half,
      half,
      innerR,
      0,
      Math.PI * 2,
    )
    ctx.fill()

    paintMedallion(ctx, innerR, palette.outerBorder)

    const insetGrad = ctx.createRadialGradient(
      half,
      half,
      innerR * 0.7,
      half,
      half,
      innerR,
    )
    insetGrad.addColorStop(0, 'rgba(0, 0, 0, 0)')
    insetGrad.addColorStop(1, palette.innerShadow)
    ctx.fillStyle = insetGrad
    ctx.beginPath()
    ctx.arc(
      half,
      half,
      innerR,
      0,
      Math.PI * 2,
    )
    ctx.fill()

    ctx.strokeStyle = palette.innerBorder
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(
      half,
      half,
      innerR - 1.5,
      0,
      Math.PI * 2,
    )
    ctx.stroke()

    ctx.restore()
  }

  return createWorldTexture(canvas)
}

function createDashedRingTexture(
  size: number,
  radius: number,
  lineWidth: number,
  dash: number[],
  color: string,
  alpha: number,
): Texture {
  const { canvas, ctx } = createCanvas2d(size, size)

  if (ctx) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = color
    ctx.lineWidth = lineWidth
    ctx.setLineDash(dash)
    ctx.beginPath()
    ctx.arc(
      size / 2,
      size / 2,
      radius,
      0,
      Math.PI * 2,
    )
    ctx.stroke()
    ctx.restore()
  }

  return createWorldTexture(canvas)
}

function createRadialHaloTexture(size: number, stops: readonly (readonly [number, string])[], strokeRing?: { radius: number, width: number, color: string }): Texture {
  const { canvas, ctx } = createCanvas2d(size, size)
  const half = size / 2

  if (ctx) {
    const grad = ctx.createRadialGradient(
      half,
      half,
      0,
      half,
      half,
      half,
    )

    for (const [offset, color] of stops)
      grad.addColorStop(offset, color)

    ctx.fillStyle = grad
    ctx.fillRect(
      0,
      0,
      size,
      size,
    )

    if (strokeRing) {
      ctx.strokeStyle = strokeRing.color
      ctx.lineWidth = strokeRing.width
      ctx.beginPath()
      ctx.arc(
        half,
        half,
        strokeRing.radius,
        0,
        Math.PI * 2,
      )
      ctx.stroke()
    }
  }

  return createWorldTexture(canvas)
}

export function createSharedMapTextures(): SharedMapTextures {
  const parchmentNormal = createParchmentDiscTexture({
    frameStops: ['#46564e', '#2f3c35', '#222b27'],
    surfaceStops: ['#e4e9e1', '#cbd6c9', '#a9bbac'],
    outerBorder: '#64796c',
    innerBorder: '#65796b',
    innerShadow: 'rgba(37, 55, 44, 0.3)',
  })

  const parchmentCompleted = createParchmentDiscTexture({
    frameStops: ['#46564e', '#2f3c35', '#222b27'],
    surfaceStops: ['#edece0', '#d8dfcf', '#bac8b4'],
    outerBorder: '#c2a25d',
    innerBorder: '#a38d57',
    innerShadow: 'rgba(62, 110, 78, 0.26)',
    outerGlowColor: 'rgba(130, 198, 146, 0.22)',
  })

  const parchmentMissing = createParchmentDiscTexture({
    frameStops: ['#46564e', '#2f3c35', '#222b27'],
    surfaceStops: ['#dcded5', '#bec8be', '#9cad9f'],
    outerBorder: '#847858',
    innerBorder: '#65796b',
    innerShadow: 'rgba(37, 55, 44, 0.32)',
    alpha: 0.92,
  })

  const parchmentSanctuary = createParchmentDiscTexture({
    frameStops: ['#554837', '#372d21', '#231c15'],
    surfaceStops: ['#efe8d8', '#d8d3bf', '#b9bcac'],
    outerBorder: '#a68854',
    innerBorder: '#8d764c',
    innerShadow: 'rgba(64, 52, 30, 0.28)',
    outerGlowColor: 'rgba(218, 178, 92, 0.2)',
  })

  const dashedInnerRing = createDashedRingTexture(
    PARCHMENT_CANVAS_SIZE,
    PARCHMENT_DISC_RADIUS * 0.93 * 0.92,
    4.2,
    [20, 16],
    '#ffffff',
    0.62,
  )

  const selectedHalo = createRadialHaloTexture(PARCHMENT_CANVAS_SIZE, [
    [0.74, 'rgba(240, 198, 108, 0)'],
    [0.86, 'rgba(240, 198, 108, 0.28)'],
    [1, 'rgba(240, 198, 108, 0)'],
  ], { radius: PARCHMENT_DISC_RADIUS + 14, width: 6.5, color: 'rgba(246, 212, 128, 0.65)' })

  const readyBeacon = createRadialHaloTexture(512, [
    [0.65, 'rgba(114, 212, 158, 0.24)'],
    [0.86, 'rgba(114, 212, 158, 0.08)'],
    [1, 'rgba(114, 212, 158, 0)'],
  ])

  const finishedAura = createRadialHaloTexture(512, [
    [0, 'rgba(220, 186, 108, 0.17)'],
    [0.48, 'rgba(96, 175, 130, 0.12)'],
    [0.76, 'rgba(96, 175, 130, 0)'],
  ])

  const fogPartingRing = createRadialHaloTexture(512, [
    [0, 'rgba(196, 214, 198, 0.45)'],
    [0.42, 'rgba(104, 134, 114, 0.28)'],
    [0.68, 'rgba(52, 74, 60, 0.12)'],
    [1, 'rgba(52, 74, 60, 0)'],
  ])

  const glimpseMist = createRadialHaloTexture(384, [
    [0, 'rgba(164, 198, 173, 0.2)'],
    [0.36, 'rgba(116, 152, 128, 0.11)'],
    [0.62, 'rgba(72, 102, 84, 0.04)'],
    [1, 'rgba(72, 102, 84, 0)'],
  ])

  const glimpseOuterRing = createDashedRingTexture(
    512,
    206,
    2.8,
    [6, 20],
    '#b9ccb9',
    0.34,
  )
  const glimpseInnerRing = createDashedRingTexture(
    512,
    158,
    3.4,
    [12, 16],
    '#d4be8e',
    0.54,
  )

  const qiOrb = createRadialHaloTexture(64, [
    [0, 'rgba(255, 255, 255, 0.98)'],
    [0.3, 'rgba(216, 255, 232, 0.85)'],
    [0.65, 'rgba(126, 226, 171, 0.28)'],
    [1, 'rgba(126, 226, 171, 0)'],
  ])

  return {
    parchmentNormal,
    parchmentCompleted,
    parchmentMissing,
    parchmentSanctuary,
    dashedInnerRing,
    selectedHalo,
    readyBeacon,
    finishedAura,
    fogPartingRing,
    glimpseMist,
    glimpseOuterRing,
    glimpseInnerRing,
    qiOrb,
    destroy() {
      parchmentNormal.destroy(true)
      parchmentCompleted.destroy(true)
      parchmentMissing.destroy(true)
      parchmentSanctuary.destroy(true)
      dashedInnerRing.destroy(true)
      selectedHalo.destroy(true)
      readyBeacon.destroy(true)
      finishedAura.destroy(true)
      fogPartingRing.destroy(true)
      glimpseMist.destroy(true)
      glimpseOuterRing.destroy(true)
      glimpseInnerRing.destroy(true)
      qiOrb.destroy(true)
    },
  }
}

/**
 * 1:1 Screen-Space Regional Banner pill (baked at exact device DPR, zero mipmap blur).
 */
export function createRegionBannerTexture(region: ScrollWorldRegion, dpr: number): SizedTexture {
  const padX = 14
  const gap = 8
  const height = 28
  const numeralText = region.chineseNumeral
  const titleText = region.name.toUpperCase()
  const countText = `${region.completedCount}/${region.totalCount}`

  const measure = createCanvas2d(4, 4).ctx
  let numeralW = 15
  let titleW = titleText.length * 7.5
  let countW = 34

  if (measure) {
    measure.font = `600 14px ${FONT_FAMILY}`
    numeralW = Math.ceil(measure.measureText(numeralText).width)
    measure.font = `600 11px ${FONT_FAMILY}`
    titleW = Math.ceil(measure.measureText(titleText).width + 4)
    measure.font = `600 10px ${FONT_FAMILY}`
    countW = Math.ceil(measure.measureText(countText).width + 14)
  }

  const width = Math.ceil(padX * 2 + numeralW + gap + 1 + gap + titleW + gap + countW)
  const { canvas, ctx } = createCanvas2d(Math.ceil(width * dpr), Math.ceil(height * dpr))

  if (ctx) {
    ctx.scale(dpr, dpr)
    const midY = height / 2

    drawRoundedRectPath(
      ctx,
      0.75,
      0.75,
      width - 1.5,
      height - 1.5,
      (height - 1.5) / 2,
    )
    ctx.fillStyle = 'rgba(20, 30, 24, 0.93)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(212, 190, 142, 0.36)'
    ctx.lineWidth = 1
    ctx.stroke()

    let cursorX = padX

    ctx.font = `600 14px ${FONT_FAMILY}`
    ctx.fillStyle = '#edd59c'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(numeralText, cursorX, midY + 0.5)
    cursorX += numeralW + gap

    ctx.fillStyle = 'rgba(212, 190, 142, 0.32)'
    ctx.fillRect(
      cursorX,
      midY - 6,
      1,
      12,
    )
    cursorX += 1 + gap

    ctx.font = `600 11px ${FONT_FAMILY}`
    ctx.fillStyle = '#efe6cf'
    ctx.fillText(titleText, cursorX + 2, midY + 0.5)
    cursorX += titleW + gap

    drawRoundedRectPath(
      ctx,
      cursorX,
      midY - 8.5,
      countW,
      17,
      8.5,
    )
    ctx.fillStyle = 'rgba(52, 211, 153, 0.18)'
    ctx.fill()
    ctx.font = `600 10px ${FONT_FAMILY}`
    ctx.fillStyle = '#a7f3d0'
    ctx.textAlign = 'center'
    ctx.fillText(countText, cursorX + countW / 2, midY + 0.5)
  }

  return {
    texture: createScreenUiTexture(canvas),
    width,
    height,
  }
}

/**
 * Clean world-space Glimpse Seal Medallion (icon-only: bold 秘 or Yin-Yang, no tiny micro-text).
 */
export function createGlimpseSealTexture(isMerchant: boolean, isSelected: boolean): Texture {
  const size = 256
  const cx = size / 2
  const cy = size / 2
  const coreR = 92
  const { canvas, ctx } = createCanvas2d(size, size)

  if (ctx) {
    ctx.save()
    ctx.shadowColor = isSelected ? 'rgba(235, 192, 102, 0.4)' : 'rgba(162, 198, 172, 0.22)'
    ctx.shadowBlur = 22
    ctx.fillStyle = 'rgba(22, 34, 27, 0.95)'
    ctx.beginPath()
    ctx.arc(
      cx,
      cy,
      coreR,
      0,
      Math.PI * 2,
    )
    ctx.fill()
    ctx.restore()

    ctx.strokeStyle = isSelected ? 'rgba(246, 208, 126, 0.9)' : 'rgba(214, 194, 148, 0.52)'
    ctx.lineWidth = isSelected ? 3.5 : 2.2
    ctx.beginPath()
    ctx.arc(
      cx,
      cy,
      coreR,
      0,
      Math.PI * 2,
    )
    ctx.stroke()

    if (isSelected) {
      ctx.strokeStyle = 'rgba(235, 192, 102, 0.25)'
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.arc(
        cx,
        cy,
        coreR + 6,
        0,
        Math.PI * 2,
      )
      ctx.stroke()
    }

    if (isMerchant) {
      ctx.font = `600 68px ${FONT_FAMILY}`
      ctx.fillStyle = 'rgba(253, 230, 138, 0.92)'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('秘', cx, cy + 3)
    }
    else {
      drawYinYang(
        ctx,
        cx,
        cy,
        34,
        'rgba(206, 222, 208, 0.9)',
      )
    }
  }

  return createWorldTexture(canvas)
}

/**
 * 1:1 Screen-Space Glimpse Caption Card (fades in via opacity only when zooming in).
 */
export function createGlimpseCaptionTexture(node: ScrollMapNodeView, isSelected: boolean, dpr: number): SizedTexture {
  const title = node.status === 'locked-merchant' ? 'Тайный свиток' : 'Нераскрытый свиток'
  const subtitle = node.status === 'locked-merchant'
    ? 'У Странствующего монаха'
    : node.scroll.studyUnlock
      ? `Глава HSK ${node.scroll.studyUnlock.level} · ${node.chapterOpenedCount}/${node.scroll.studyUnlock.opened}`
      : 'Скрыто в тумане'
  const hasBar = Boolean(node.scroll.studyUnlock)

  const measure = createCanvas2d(4, 4).ctx
  let titleW = 130
  let subW = 130

  if (measure) {
    measure.font = `600 12px ${FONT_FAMILY}`
    titleW = Math.ceil(measure.measureText(title).width)
    measure.font = `400 11px ${FONT_FAMILY}`
    subW = Math.ceil(measure.measureText(subtitle).width)
  }

  const width = Math.ceil(Math.max(titleW, subW, 118) + 26)
  const height = hasBar ? 54 : 44
  const { canvas, ctx } = createCanvas2d(Math.ceil(width * dpr), Math.ceil(height * dpr))

  if (ctx) {
    ctx.scale(dpr, dpr)
    const cx = width / 2

    drawRoundedRectPath(
      ctx,
      0.75,
      0.75,
      width - 1.5,
      height - 1.5,
      10,
    )
    ctx.fillStyle = 'rgba(20, 30, 24, 0.95)'
    ctx.fill()
    ctx.strokeStyle = isSelected ? 'rgba(253, 230, 138, 0.6)' : 'rgba(214, 194, 148, 0.32)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `600 12px ${FONT_FAMILY}`
    ctx.fillStyle = '#efe6cf'
    ctx.fillText(title, cx, 15)

    ctx.font = `400 11px ${FONT_FAMILY}`
    ctx.fillStyle = '#b9cabe'
    ctx.fillText(subtitle, cx, 31)

    if (node.scroll.studyUnlock && node.scroll.studyUnlock.opened > 0) {
      const ratio = Math.min(1, node.chapterOpenedCount / node.scroll.studyUnlock.opened)
      const barW = Math.min(96, width - 28)
      const barH = 3.5
      const barX = cx - barW / 2
      const barY = 43.5

      drawRoundedRectPath(
        ctx,
        barX,
        barY,
        barW,
        barH,
        2,
      )
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.fill()

      if (ratio > 0) {
        const grad = ctx.createLinearGradient(
          barX,
          0,
          barX + barW,
          0,
        )
        grad.addColorStop(0, 'rgba(52, 211, 153, 0.85)')
        grad.addColorStop(1, 'rgba(252, 211, 77, 0.95)')
        drawRoundedRectPath(
          ctx,
          barX,
          barY,
          Math.max(4, barW * ratio),
          barH,
          2,
        )
        ctx.fillStyle = grad
        ctx.fill()
      }
    }
  }

  return {
    texture: createScreenUiTexture(canvas),
    width,
    height,
  }
}

export function createIslandOverviewTexture(node: ScrollMapNodeView, isCompleted: boolean): Texture {
  const size = 512
  const half = size / 2
  const { canvas, ctx } = createCanvas2d(size, size)

  if (ctx) {
    if (isCompleted && node.solution) {
      const hexSize = node.solution.hexSize
      const worldToCanvas = (size / (node.radius * 2)) * 0.78

      ctx.save()
      ctx.translate(half, half)
      ctx.strokeStyle = 'rgba(58, 133, 92, 0.34)'
      ctx.lineWidth = Math.max(4, 11 * worldToCanvas)
      ctx.lineCap = 'round'

      for (const conn of node.solution.connections) {
        const seg = getHexConnectionSegment(conn, hexSize, 0.2)
        ctx.beginPath()
        ctx.moveTo(seg.x1 * worldToCanvas, seg.y1 * worldToCanvas)
        ctx.lineTo(seg.x2 * worldToCanvas, seg.y2 * worldToCanvas)
        ctx.stroke()
      }

      for (const cell of node.solution.nodes) {
        if (!cell.character)
          continue

        const pos = getHexCenter(cell.q, cell.r, hexSize)
        const dotR = (cell.type === 'target' ? 22 : 14) * worldToCanvas
        ctx.fillStyle = cell.type === 'target' ? 'rgba(198, 147, 64, 0.36)' : 'rgba(74, 139, 102, 0.36)'
        ctx.beginPath()
        ctx.arc(
          pos.x * worldToCanvas,
          pos.y * worldToCanvas,
          dotR,
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }

      ctx.restore()
    }

    // Crisp ink kanji without milky shadowBlur halo so downscaling stays sharp
    const fontPx = node.radius <= 240 ? 204 : 228
    ctx.save()
    ctx.font = `600 ${fontPx}px ${FONT_FAMILY}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = isCompleted
      ? '#492611'
      : node.status === 'missing-components'
        ? 'rgba(65, 79, 68, 0.85)'
        : '#23382b'
    ctx.fillText(node.target.char, half, half + 8)
    ctx.restore()

    const badgeX = size - 74
    const badgeY = 74
    const badgeR = 36

    if (isCompleted || node.status === 'ready' || node.status === 'missing-components') {
      ctx.save()
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
      ctx.shadowBlur = 10
      ctx.beginPath()
      ctx.arc(
        badgeX,
        badgeY,
        badgeR,
        0,
        Math.PI * 2,
      )

      if (isCompleted) {
        ctx.fillStyle = '#1e3528'
        ctx.strokeStyle = '#d6b368'
      }
      else if (node.status === 'ready') {
        ctx.fillStyle = '#1b3025'
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.85)'
      }
      else {
        ctx.fillStyle = '#2a271f'
        ctx.strokeStyle = 'rgba(184, 155, 98, 0.85)'
      }

      ctx.fill()
      ctx.lineWidth = 5.5
      ctx.stroke()
      ctx.restore()

      ctx.save()
      ctx.translate(badgeX, badgeY)

      if (isCompleted) {
        ctx.strokeStyle = '#6ee7b7'
        ctx.lineWidth = 6
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(-12, 1)
        ctx.lineTo(-3, 11)
        ctx.lineTo(14, -9)
        ctx.stroke()
      }
      else if (node.status === 'ready') {
        ctx.fillStyle = '#fde68a'
        ctx.beginPath()
        ctx.moveTo(0, -16)
        ctx.quadraticCurveTo(
          3,
          -3,
          16,
          0,
        )
        ctx.quadraticCurveTo(
          3,
          3,
          0,
          16,
        )
        ctx.quadraticCurveTo(
          -3,
          3,
          -16,
          0,
        )
        ctx.quadraticCurveTo(
          -3,
          -3,
          0,
          -16,
        )
        ctx.fill()
      }
      else {
        ctx.strokeStyle = '#fde68a'
        ctx.lineWidth = 4.2
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.arc(
          -7,
          -1,
          7.5,
          0,
          Math.PI * 2,
        )
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0.5, -1)
        ctx.lineTo(15, -1)
        ctx.moveTo(9, -1)
        ctx.lineTo(9, 6)
        ctx.moveTo(14, -1)
        ctx.lineTo(14, 4.5)
        ctx.stroke()
      }

      ctx.restore()
    }
  }

  return createWorldTexture(canvas)
}

/**
 * 1:1 Screen-Space Island Nameplate pill (baked at exact device DPR, zero mipmap blur).
 */
export function createIslandNameplateTexture(node: ScrollMapNodeView, isCompleted: boolean, dpr: number): SizedTexture {
  const padX = 12
  const height = 28
  const charFont = 15
  const titleFont = 12
  const pinyinFont = 11
  const gap = 6
  const pinyin = formatPinyin(node.target.pinyin)
  const title = node.scroll.title
  const hasIndicator = isCompleted || node.status === 'ready'
  const indicatorW = hasIndicator ? 12 : 0

  const measure = createCanvas2d(4, 4).ctx
  let charW = 16
  let titleW = title.length * 7.5
  let pinyinW = pinyin.length * 6.5

  if (measure) {
    measure.font = `600 ${charFont}px ${FONT_FAMILY}`
    charW = Math.ceil(measure.measureText(node.target.char).width)
    measure.font = `500 ${titleFont}px ${FONT_FAMILY}`
    titleW = Math.min(188, Math.ceil(measure.measureText(title).width))
    measure.font = `400 ${pinyinFont}px ${FONT_FAMILY}`
    pinyinW = Math.ceil(measure.measureText(pinyin).width)
  }

  const width = Math.ceil(padX * 2
    + charW
    + gap
    + titleW
    + (pinyinW > 0 ? gap + pinyinW : 0)
    + (indicatorW > 0 ? gap + indicatorW : 0))
  const { canvas, ctx } = createCanvas2d(Math.ceil(width * dpr), Math.ceil(height * dpr))

  if (ctx) {
    ctx.scale(dpr, dpr)
    const midY = height / 2

    drawRoundedRectPath(
      ctx,
      0.75,
      0.75,
      width - 1.5,
      height - 1.5,
      10,
    )
    ctx.fillStyle = isCompleted
      ? 'rgba(25, 33, 25, 0.95)'
      : node.isActive || node.isSelected
        ? 'rgba(23, 36, 29, 0.96)'
        : 'rgba(22, 31, 26, 0.94)'
    ctx.fill()

    ctx.strokeStyle = isCompleted
      ? 'rgba(207, 168, 98, 0.52)'
      : node.isActive || node.isSelected
        ? 'rgba(110, 231, 183, 0.55)'
        : 'rgba(255, 255, 255, 0.18)'
    ctx.lineWidth = 1
    ctx.stroke()

    let cursorX = padX
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'

    ctx.font = `600 ${charFont}px ${FONT_FAMILY}`
    ctx.fillStyle = '#fde68a'
    ctx.fillText(node.target.char, cursorX, midY + 0.5)
    cursorX += charW + gap

    ctx.font = `500 ${titleFont}px ${FONT_FAMILY}`
    ctx.fillStyle = isCompleted ? '#f5e7c2' : node.isActive || node.isSelected ? '#fffbeb' : '#e7e5e4'
    ctx.fillText(
      title,
      cursorX,
      midY + 0.5,
      titleW + 2,
    )
    cursorX += titleW

    if (pinyinW > 0) {
      cursorX += gap
      ctx.font = `400 ${pinyinFont}px ${FONT_FAMILY}`
      ctx.fillStyle = 'rgba(252, 211, 77, 0.85)'
      ctx.fillText(pinyin, cursorX, midY + 0.5)
      cursorX += pinyinW
    }

    if (hasIndicator) {
      cursorX += gap + indicatorW / 2

      if (isCompleted) {
        const r = 5.5
        ctx.fillStyle = '#34d399'
        ctx.beginPath()
        ctx.arc(
          cursorX,
          midY,
          r,
          0,
          Math.PI * 2,
        )
        ctx.fill()
        ctx.strokeStyle = '#14231b'
        ctx.lineWidth = 1.6
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(cursorX - 2.3, midY + 0.3)
        ctx.lineTo(cursorX - 0.5, midY + 2.1)
        ctx.lineTo(cursorX + 2.5, midY - 1.8)
        ctx.stroke()
      }
      else {
        ctx.save()
        ctx.shadowColor = '#34d399'
        ctx.shadowBlur = 6
        ctx.fillStyle = '#34d399'
        ctx.beginPath()
        ctx.arc(
          cursorX,
          midY,
          3.5,
          0,
          Math.PI * 2,
        )
        ctx.fill()
        ctx.restore()
      }
    }
  }

  return {
    texture: createScreenUiTexture(canvas),
    width,
    height,
  }
}

function getCharFontPx(hexSize: number, symbol?: string): number {
  if (!symbol || symbol.length <= 1)
    return hexSize * 0.76

  if (symbol.length === 2)
    return hexSize * 0.52

  return hexSize * 0.36
}

function drawStaticHexBoard(
  ctx: CanvasRenderingContext2D,
  nodes: readonly PuzzleNode[],
  connections: readonly GridConnection[],
  hexSize: number,
  boardRadius: number,
  isCompleted: boolean,
  showReadyCue: boolean,
  islandRadius: number,
) {
  const innerScale = boardRadius >= 5 ? 0.88 : 1

  ctx.save()
  ctx.scale(innerScale, innerScale)

  if (connections.length > 0) {
    ctx.lineCap = 'round'

    if (isCompleted) {
      ctx.strokeStyle = 'rgba(90, 180, 132, 0.36)'
      ctx.lineWidth = 8.5

      for (const conn of connections) {
        const seg = getHexConnectionSegment(conn, hexSize)
        ctx.beginPath()
        ctx.moveTo(seg.x1, seg.y1)
        ctx.lineTo(seg.x2, seg.y2)
        ctx.stroke()
      }
    }

    ctx.strokeStyle = isCompleted ? 'rgba(63, 132, 94, 0.96)' : 'rgba(77, 108, 88, 0.85)'
    ctx.lineWidth = 3.2

    for (const conn of connections) {
      const seg = getHexConnectionSegment(conn, hexSize)
      ctx.beginPath()
      ctx.moveTo(seg.x1, seg.y1)
      ctx.lineTo(seg.x2, seg.y2)
      ctx.stroke()
    }
  }

  const cellW = hexSize * Math.sqrt(3) * 0.66
  const cellH = hexSize * 2 * 0.57

  for (const cell of nodes) {
    const pos = getHexCenter(cell.q, cell.r, hexSize)
    const filled = Boolean(cell.character)
    const isComponentSlot = Boolean(cell.requiredCharacter)
    const isFinishedCell = isCompleted && (cell.type === 'anchor' || cell.type === 'target' || filled)
    const isDimmed = isCompleted && cell.type === 'empty' && !filled

    ctx.save()
    ctx.translate(pos.x, pos.y)

    if (isDimmed)
      ctx.globalAlpha = 0.36

    if (cell.type === 'target') {
      drawRoundedRectPath(
        ctx,
        -cellW / 2,
        -cellH / 2,
        cellW,
        cellH,
        7,
      )

      if (isFinishedCell) {
        const grad = ctx.createLinearGradient(
          -cellW / 2,
          -cellH / 2,
          cellW / 2,
          cellH / 2,
        )
        grad.addColorStop(0, '#f8eccb')
        grad.addColorStop(1, '#e7d4a5')
        ctx.fillStyle = grad
        ctx.shadowColor = 'rgba(212, 168, 83, 0.45)'
        ctx.shadowBlur = 14
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.strokeStyle = '#b5843b'
        ctx.lineWidth = 1.6
        ctx.stroke()
      }
      else {
        ctx.fillStyle = 'rgba(255, 240, 210, 0.58)'
        ctx.fill()
        ctx.setLineDash([4, 3])
        ctx.strokeStyle = '#9d6833'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
    else if (cell.type === 'anchor') {
      drawRoundedRectPath(
        ctx,
        -cellW / 2,
        -cellH / 2,
        cellW,
        cellH,
        7,
      )
      ctx.fillStyle = isFinishedCell ? '#e4f2e5' : '#d7e5d9'
      ctx.fill()
      ctx.strokeStyle = isFinishedCell ? '#4f7e62' : '#567661'
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
    else if (filled) {
      drawRoundedRectPath(
        ctx,
        -cellW / 2,
        -cellH / 2,
        cellW,
        cellH,
        7,
      )
      ctx.fillStyle = isFinishedCell ? '#e4f2e5' : '#eef3ec'
      ctx.fill()
      ctx.strokeStyle = isFinishedCell ? '#4f7e62' : '#819b88'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
    else if (isComponentSlot) {
      drawRoundedRectPath(
        ctx,
        -cellW / 2,
        -cellH / 2,
        cellW,
        cellH,
        7,
      )
      ctx.fillStyle = '#e9f1e4'
      ctx.fill()
      ctx.setLineDash([4, 3])
      ctx.strokeStyle = '#567661'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.setLineDash([])

      ctx.font = `500 18px ${FONT_FAMILY}`
      ctx.fillStyle = '#45634d'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('+', 0, 1)
    }
    else {
      drawRoundedRectPath(
        ctx,
        -6,
        -6,
        12,
        12,
        3,
      )
      ctx.fillStyle = '#a0b2a2'
      ctx.fill()
      ctx.strokeStyle = '#6a8271'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    if (cell.character) {
      const fontSize = getCharFontPx(hexSize, cell.character)
      const weight = cell.type === 'target' ? (isFinishedCell ? '700' : '600') : cell.type === 'anchor' ? '600' : '500'
      ctx.font = `${weight} ${fontSize}px ${FONT_FAMILY}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = cell.type === 'target'
        ? (isFinishedCell ? '#5a2b14' : 'rgba(116, 53, 30, 0.72)')
        : cell.type === 'anchor'
          ? '#2b4a37'
          : isFinishedCell
            ? '#294735'
            : '#293d30'
      ctx.fillText(cell.character, 0, 1.5)
    }

    ctx.restore()
  }

  ctx.restore()

  if (showReadyCue) {
    const label = 'Нажмите, чтобы постичь'
    ctx.save()
    ctx.font = `500 13px ${FONT_FAMILY}`
    const textW = ctx.measureText(label).width
    const pillW = textW + 30
    const pillH = 28
    const pillY = islandRadius - 56

    drawRoundedRectPath(
      ctx,
      -pillW / 2,
      pillY - pillH / 2,
      pillW,
      pillH,
      pillH / 2,
    )
    ctx.fillStyle = 'rgba(28, 46, 36, 0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.48)'
    ctx.lineWidth = 1.2
    ctx.stroke()

    ctx.fillStyle = '#d1fae5'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 0, pillY + 0.5)
    ctx.restore()
  }
}

export function createStaticIslandDetailTexture(
  node: ScrollMapNodeView,
  isCompleted: boolean,
  requiredComponents: readonly CharacterData[],
  canvasSize: number,
): IslandDetailBakeResult {
  const { canvas, ctx } = createCanvas2d(canvasSize, canvasSize)
  const chipRects: LocalHitRect[] = []
  const worldDiameter = node.radius * 2
  const scale = canvasSize / worldDiameter

  if (ctx) {
    ctx.save()
    ctx.translate(canvasSize / 2, canvasSize / 2)
    ctx.scale(scale, scale)

    if (node.status === 'missing-components') {
      ctx.font = `600 84px ${FONT_FAMILY}`
      ctx.fillStyle = 'rgba(59, 75, 62, 0.68)'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(node.target.char, 0, -44)

      const badgeW = 120
      const badgeH = 26
      drawRoundedRectPath(
        ctx,
        -badgeW / 2,
        10,
        badgeW,
        badgeH,
        13,
      )
      ctx.fillStyle = 'rgba(223, 215, 195, 0.85)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(124, 106, 71, 0.48)'
      ctx.lineWidth = 1.2
      ctx.stroke()

      ctx.font = `500 12px ${FONT_FAMILY}`
      ctx.fillStyle = '#4a3c24'
      ctx.fillText('Нужны ключи', 0, 23.5)

      const chipSize = 38
      const chipGap = 10
      const totalW = requiredComponents.length * chipSize + Math.max(0, requiredComponents.length - 1) * chipGap
      let cursorX = -totalW / 2
      const chipY = 52

      for (const comp of requiredComponents) {
        drawRoundedRectPath(
          ctx,
          cursorX,
          chipY,
          chipSize,
          chipSize,
          8,
        )
        ctx.fillStyle = 'rgba(242, 232, 207, 0.92)'
        ctx.fill()
        ctx.strokeStyle = 'rgba(118, 96, 59, 0.5)'
        ctx.lineWidth = 1.3
        ctx.stroke()

        ctx.font = `600 19px ${FONT_FAMILY}`
        ctx.fillStyle = '#3f2c15'
        ctx.fillText(comp.char, cursorX + chipSize / 2, chipY + chipSize / 2 + 1)

        chipRects.push({
          id: comp.id,
          x: cursorX,
          y: chipY,
          width: chipSize,
          height: chipSize,
        })

        cursorX += chipSize + chipGap
      }
    }
    else {
      const boardNodes = isCompleted && node.solution
        ? node.solution.nodes
        : node.status === 'ready' && node.previewBoard
          ? node.previewBoard.nodes
          : []
      const boardConnections = isCompleted && node.solution ? node.solution.connections : []
      const boardHexSize = isCompleted && node.solution
        ? node.solution.hexSize
        : node.previewBoard?.hexSize ?? 38
      const boardRadius = isCompleted && node.solution
        ? node.solution.radius
        : node.previewBoard?.radius ?? 3

      if (boardNodes.length > 0) {
        drawStaticHexBoard(
          ctx,
          boardNodes,
          boardConnections,
          boardHexSize,
          boardRadius,
          isCompleted,
          node.status === 'ready' && !node.isActive,
          node.radius,
        )
      }
    }

    ctx.restore()
  }

  return {
    texture: createWorldTexture(canvas),
    chipRects,
  }
}

export function createSanctuaryIdleTexture(radius: number, compositeCount: number, canvasSize: number): SanctuaryIdleBakeResult {
  const { canvas, ctx } = createCanvas2d(canvasSize, canvasSize)
  const scale = canvasSize / (radius * 2)

  const buttonW = 224
  const buttonH = 44
  const buttonX = -buttonW / 2
  const buttonY = 66

  if (ctx) {
    ctx.save()
    ctx.translate(canvasSize / 2, canvasSize / 2)
    ctx.scale(scale, scale)

    drawYinYang(
      ctx,
      0,
      -82,
      24,
      'rgba(110, 90, 54, 0.6)',
    )

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `600 22px ${FONT_FAMILY}`
    ctx.fillStyle = '#2d382b'
    ctx.fillText('Алтарь синтеза', 0, -28)

    ctx.font = `400 13px ${FONT_FAMILY}`
    ctx.fillStyle = '#425245'
    ctx.fillText('Пустой свиток для свободной сборки', 0, 4)
    ctx.fillText(`составных знаков (${compositeCount})`, 0, 24)

    const btnGrad = ctx.createLinearGradient(
      0,
      buttonY,
      0,
      buttonY + buttonH,
    )
    btnGrad.addColorStop(0, '#4f6452')
    btnGrad.addColorStop(1, '#344639')
    drawRoundedRectPath(
      ctx,
      buttonX,
      buttonY,
      buttonW,
      buttonH,
      12,
    )
    ctx.fillStyle = btnGrad
    ctx.fill()
    ctx.strokeStyle = '#8e6d39'
    ctx.lineWidth = 1.6
    ctx.stroke()

    ctx.font = `600 14px ${FONT_FAMILY}`
    ctx.fillStyle = '#f3ecdc'
    ctx.fillText('Выбрать составной знак', 0, buttonY + buttonH / 2 + 0.5)

    ctx.restore()
  }

  return {
    texture: createWorldTexture(canvas),
    buttonRect: {
      id: 'request-composite',
      x: buttonX,
      y: buttonY,
      width: buttonW,
      height: buttonH,
    },
  }
}

/**
 * 1:1 Screen-Space Sanctuary Nameplate pill (baked at exact device DPR, zero mipmap blur).
 */
export function createSanctuaryNameplateTexture(targetChar: string | null, dpr: number): SizedTexture {
  const label = targetChar ? `Синтез: ${targetChar}` : 'Алтарь составных знаков'
  const height = 28
  const padX = 12

  const measure = createCanvas2d(4, 4).ctx
  let textW = label.length * 7.5

  if (measure) {
    measure.font = `500 12px ${FONT_FAMILY}`
    textW = Math.ceil(measure.measureText(label).width)
  }

  const width = Math.ceil(padX * 2 + 14 + textW)
  const { canvas, ctx } = createCanvas2d(Math.ceil(width * dpr), Math.ceil(height * dpr))

  if (ctx) {
    ctx.scale(dpr, dpr)
    const midY = height / 2

    drawRoundedRectPath(
      ctx,
      0.75,
      0.75,
      width - 1.5,
      height - 1.5,
      10,
    )
    ctx.fillStyle = 'rgba(27, 34, 26, 0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(252, 211, 77, 0.42)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = '#fcd34d'
    ctx.beginPath()
    ctx.moveTo(padX + 4, midY - 4.5)
    ctx.lineTo(padX + 8, midY)
    ctx.lineTo(padX + 4, midY + 4.5)
    ctx.lineTo(padX, midY)
    ctx.closePath()
    ctx.fill()

    ctx.font = `500 12px ${FONT_FAMILY}`
    ctx.fillStyle = '#fef3c7'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, padX + 14, midY + 0.5)
  }

  return {
    texture: createScreenUiTexture(canvas),
    width,
    height,
  }
}

/**
 * Reusable glyph texture cache for the interactive active hex board so placing,
 * removing, or hovering tablets never re-rasterizes already-rendered glyphs.
 */
export class GlyphTextureCache {
  private readonly cache = new Map<string, Texture>()

  public get(
    text: string,
    color: string,
    weight: string,
    fontSizePx: number,
  ): Texture {
    const roundedSize = Math.max(10, Math.round(fontSizePx))
    const key = `${text}|${color}|${weight}|${roundedSize}`
    const existing = this.cache.get(key)

    if (existing)
      return existing

    const scale = GLYPH_TEXTURE_OVERSAMPLE
    const canvasSize = Math.ceil(roundedSize * 1.9 * scale)
    const { canvas, ctx } = createCanvas2d(canvasSize, canvasSize)

    if (ctx) {
      ctx.scale(scale, scale)
      const center = canvasSize / (2 * scale)
      ctx.font = `${weight} ${roundedSize}px ${FONT_FAMILY}`
      ctx.fillStyle = color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, center, center + 1)
    }

    const texture = createWorldTexture(canvas)
    this.cache.set(key, texture)

    return texture
  }

  public clear() {
    for (const tex of this.cache.values())
      tex.destroy(true)

    this.cache.clear()
  }
}
