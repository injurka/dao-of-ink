import type { GlyphTextureCache } from './pixi-map-textures'
import type { GridConnection, PuzzleNode } from '~/04.features/research/types'
import { Container, Graphics, Sprite } from 'pixi.js'
import { getHexCenter, getHexConnectionSegment } from './hex-geometry'
import { GLYPH_TEXTURE_OVERSAMPLE } from './pixi-map-textures'

export interface ActiveBoardSyncState {
  visible: boolean
  worldX: number
  worldY: number
  nodes: readonly PuzzleNode[]
  connections: readonly GridConnection[]
  hexSize: number
  boardRadius: number
  isFinished: boolean
  hasSelectedTablet: boolean
  hoveredNodeId: string | null
}

interface CellVisual {
  root: Container
  pulseRing: Graphics
  bg: Graphics
  glyph: Sprite
  signature: string
  glyphSignature: string
  lastCharacter: string | undefined
  stampAgeMs: number
}

const STAMP_DURATION_MS = 420

function getCharFontPx(hexSize: number, symbol?: string): number {
  if (!symbol || symbol.length <= 1)
    return hexSize * 0.76

  if (symbol.length === 2)
    return hexSize * 0.52

  return hexSize * 0.36
}

function drawDashedRect(
  g: Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  lineWidth: number,
  dash = 5,
  gap = 4,
) {
  const edges: readonly (readonly [number, number, number, number])[] = [
    [x, y, x + w, y],
    [x + w, y, x + w, y + h],
    [x + w, y + h, x, y + h],
    [x, y + h, x, y],
  ]

  for (const [x1, y1, x2, y2] of edges) {
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.hypot(dx, dy)
    const ux = dx / len
    const uy = dy / len

    for (let d = 0; d < len; d += dash + gap) {
      const end = Math.min(d + dash, len)
      g.moveTo(x1 + ux * d, y1 + uy * d)
      g.lineTo(x1 + ux * end, y1 + uy * end)
    }
  }

  g.stroke({ width: lineWidth, color, cap: 'round' })
}

export class PixiActiveBoard {
  public readonly container = new Container({ label: 'active-hex-board' })
  private readonly connectionsGraphics = new Graphics({ label: 'active-connections' })
  private readonly cellsContainer = new Container({ label: 'active-cells' })
  private readonly glyphCache: GlyphTextureCache
  private readonly cells = new Map<string, CellVisual>()
  private lastConnSignature = ''
  private lastBoardIdentity = ''
  private activeStampCount = 0

  constructor(glyphCache: GlyphTextureCache) {
    this.glyphCache = glyphCache
    this.container.visible = false
    this.container.addChild(this.connectionsGraphics, this.cellsContainer)
  }

  public sync(state: ActiveBoardSyncState) {
    this.container.visible = state.visible && state.nodes.length > 0

    if (!this.container.visible)
      return

    const innerScale = state.boardRadius >= 5 ? 0.88 : 1
    this.container.position.set(state.worldX, state.worldY)
    this.container.scale.set(innerScale)

    const boardIdentity = `${state.worldX},${state.worldY},${state.hexSize},${state.boardRadius},${state.nodes.length}`
    const boardChanged = boardIdentity !== this.lastBoardIdentity
    this.lastBoardIdentity = boardIdentity

    this.syncConnections(state.connections, state.hexSize, state.isFinished)
    this.syncCells(state, boardChanged)
  }

  private syncConnections(connections: readonly GridConnection[], hexSize: number, isFinished: boolean) {
    const sig = `${hexSize}|${isFinished ? 1 : 0}|${connections.map(c => c.id).join(',')}`

    if (sig === this.lastConnSignature)
      return

    this.lastConnSignature = sig
    const g = this.connectionsGraphics
    g.clear()

    if (connections.length === 0)
      return

    if (isFinished) {
      for (const conn of connections) {
        const seg = getHexConnectionSegment(conn, hexSize)
        g.moveTo(seg.x1, seg.y1)
        g.lineTo(seg.x2, seg.y2)
      }

      g.stroke({ width: 9, color: 0x5AB484, alpha: 0.34, cap: 'round' })
    }

    for (const conn of connections) {
      const seg = getHexConnectionSegment(conn, hexSize)
      g.moveTo(seg.x1, seg.y1)
      g.lineTo(seg.x2, seg.y2)
    }

    g.stroke({
      width: 3.4,
      color: isFinished ? 0x3F845E : 0x4D6C58,
      alpha: isFinished ? 0.96 : 0.85,
      cap: 'round',
    })
  }

  private syncCells(state: ActiveBoardSyncState, boardChanged: boolean) {
    const presentIds = new Set<string>()
    const cellW = state.hexSize * Math.sqrt(3) * 0.66
    const cellH = state.hexSize * 2 * 0.57

    for (const node of state.nodes) {
      presentIds.add(node.id)
      const pos = getHexCenter(node.q, node.r, state.hexSize)
      let visual = this.cells.get(node.id)

      if (!visual) {
        const root = new Container()
        const pulseRing = new Graphics()
        const bg = new Graphics()
        const glyph = new Sprite()
        glyph.anchor.set(0.5)
        root.addChild(pulseRing, bg, glyph)
        this.cellsContainer.addChild(root)

        visual = {
          root,
          pulseRing,
          bg,
          glyph,
          signature: '',
          glyphSignature: '',
          lastCharacter: node.character,
          stampAgeMs: STAMP_DURATION_MS,
        }
        this.cells.set(node.id, visual)
      }

      visual.root.position.set(pos.x, pos.y)

      const justPlaced = !boardChanged
        && node.type === 'empty'
        && Boolean(node.character)
        && node.character !== visual.lastCharacter

      visual.lastCharacter = node.character

      if (justPlaced) {
        if (visual.stampAgeMs >= STAMP_DURATION_MS)
          this.activeStampCount++

        visual.stampAgeMs = 0
      }
      else if (boardChanged) {
        if (visual.stampAgeMs < STAMP_DURATION_MS)
          this.activeStampCount = Math.max(0, this.activeStampCount - 1)

        visual.stampAgeMs = STAMP_DURATION_MS
        visual.pulseRing.clear()

        if (visual.glyph.texture.width > 0) {
          const baseLogical = visual.glyph.texture.width / GLYPH_TEXTURE_OVERSAMPLE
          visual.glyph.setSize(baseLogical, baseLogical)
        }

        visual.glyph.position.set(0, 0)
        visual.glyph.alpha = 1
      }

      const isInteractive = node.type === 'empty' && !state.isFinished
      const isHovered = isInteractive && state.hoveredNodeId === node.id
      const isSelectedTarget = isInteractive && state.hasSelectedTablet && !node.character
      const filled = Boolean(node.character)
      const isComponentSlot = Boolean(node.requiredCharacter)
      const isFinishedCell = state.isFinished && (node.type === 'anchor' || node.type === 'target' || filled)
      const isDimmed = state.isFinished && node.type === 'empty' && !filled

      const bgSig = `${node.type}|${filled ? 1 : 0}|${isComponentSlot ? 1 : 0}|${isFinishedCell ? 1 : 0}|${isDimmed ? 1 : 0}|${isHovered ? 1 : 0}|${isSelectedTarget ? 1 : 0}|${state.hexSize}`

      if (visual.signature !== bgSig) {
        visual.signature = bgSig
        this.drawCellBackground(visual.bg, {
          node,
          cellW,
          cellH,
          filled,
          isComponentSlot,
          isFinishedCell,
          isDimmed,
          isHovered,
          isSelectedTarget,
        })
      }

      // Glyph or component-slot '+' sprite
      const displayChar = node.character ?? (isComponentSlot ? '+' : '')

      if (!displayChar) {
        visual.glyph.visible = false
        visual.glyphSignature = ''
      }
      else {
        const fontPx = node.character ? getCharFontPx(state.hexSize, node.character) : 18
        const weight = node.type === 'target'
          ? (isFinishedCell ? '700' : '600')
          : node.type === 'anchor'
            ? '600'
            : '500'
        const color = !node.character
          ? '#45634d'
          : node.type === 'target'
            ? (isFinishedCell ? '#5a2b14' : 'rgba(116, 53, 30, 0.75)')
            : node.type === 'anchor'
              ? '#2b4a37'
              : isFinishedCell
                ? '#294735'
                : '#293d30'
        const glyphSig = `${displayChar}|${color}|${weight}|${Math.round(fontPx)}`

        if (visual.glyphSignature !== glyphSig) {
          visual.glyphSignature = glyphSig
          const tex = this.glyphCache.get(
            displayChar,
            color,
            weight,
            fontPx,
          )
          visual.glyph.texture = tex
          const logicalSize = tex.width / GLYPH_TEXTURE_OVERSAMPLE
          visual.glyph.setSize(logicalSize, logicalSize)
        }

        visual.glyph.visible = true
      }
    }

    for (const [id, visual] of this.cells) {
      if (presentIds.has(id))
        continue

      if (visual.stampAgeMs < STAMP_DURATION_MS)
        this.activeStampCount = Math.max(0, this.activeStampCount - 1)

      this.cellsContainer.removeChild(visual.root)
      visual.root.destroy({ children: true })
      this.cells.delete(id)
    }
  }

  private drawCellBackground(g: Graphics, params: {
    node: PuzzleNode
    cellW: number
    cellH: number
    filled: boolean
    isComponentSlot: boolean
    isFinishedCell: boolean
    isDimmed: boolean
    isHovered: boolean
    isSelectedTarget: boolean
  }) {
    const {
      node,
      cellW,
      cellH,
      filled,
      isComponentSlot,
      isFinishedCell,
      isDimmed,
      isHovered,
      isSelectedTarget,
    } = params
    g.clear()
    g.alpha = isDimmed ? 0.36 : 1

    const halfW = cellW / 2
    const halfH = cellH / 2

    if (node.type === 'target') {
      if (isFinishedCell) {
        g.roundRect(
          -halfW - 4,
          -halfH - 4,
          cellW + 8,
          cellH + 8,
          10,
        )
          .fill({ color: 0xD4A853, alpha: 0.24 })
        g.roundRect(
          -halfW,
          -halfH,
          cellW,
          cellH,
          7,
        )
          .fill({ color: 0xF3E2BA })
          .stroke({ width: 1.8, color: 0xB5843B })
      }
      else {
        g.roundRect(
          -halfW - 3,
          -halfH - 3,
          cellW + 6,
          cellH + 6,
          9,
        )
          .fill({ color: 0xB47830, alpha: 0.14 })
        g.roundRect(
          -halfW,
          -halfH,
          cellW,
          cellH,
          7,
        )
          .fill({ color: 0xFFF0D2, alpha: 0.58 })
        drawDashedRect(
          g,
          -halfW,
          -halfH,
          cellW,
          cellH,
          0x9D6833,
          1.6,
        )
      }

      return
    }

    if (node.type === 'anchor') {
      g.roundRect(
        -halfW,
        -halfH + 1.5,
        cellW,
        cellH,
        7,
      )
        .fill({ color: 0x223A2C, alpha: 0.14 })
      g.roundRect(
        -halfW,
        -halfH,
        cellW,
        cellH,
        7,
      )
        .fill({ color: isFinishedCell ? 0xE4F2E5 : 0xD7E5D9 })
        .stroke({ width: 1.7, color: isFinishedCell ? 0x4F7E62 : 0x567661 })

      return
    }

    if (filled) {
      if (isFinishedCell) {
        g.roundRect(
          -halfW - 3,
          -halfH - 3,
          cellW + 6,
          cellH + 6,
          9,
        )
          .fill({ color: 0x40825C, alpha: 0.16 })
      }

      g.roundRect(
        -halfW,
        -halfH + 1.5,
        cellW,
        cellH,
        7,
      )
        .fill({ color: 0x223A2C, alpha: 0.14 })
      g.roundRect(
        -halfW,
        -halfH,
        cellW,
        cellH,
        7,
      )
        .fill({ color: isHovered ? 0xDCEFE1 : isFinishedCell ? 0xE4F2E5 : 0xEEF3EC })
        .stroke({ width: 1.6, color: isHovered ? 0x436E56 : isFinishedCell ? 0x4F7E62 : 0x819B88 })

      return
    }

    if (isHovered) {
      const hoverW = cellW * 1.04
      const hoverH = cellH * 1.04
      g.roundRect(
        -hoverW / 2,
        -hoverH / 2,
        hoverW,
        hoverH,
        8,
      )
        .fill({ color: 0xDCEFE1 })
        .stroke({ width: 1.8, color: 0x436E56 })

      return
    }

    if (isComponentSlot) {
      g.roundRect(
        -halfW,
        -halfH,
        cellW,
        cellH,
        7,
      )
        .fill({ color: isSelectedTarget ? 0xDCEFE1 : 0xE9F1E4 })
      drawDashedRect(
        g,
        -halfW,
        -halfH,
        cellW,
        cellH,
        0x567661,
        1.6,
      )

      return
    }

    if (isSelectedTarget) {
      g.roundRect(
        -9.5,
        -9.5,
        19,
        19,
        5,
      )
        .fill({ color: 0x436E56, alpha: 0.18 })
      g.roundRect(
        -6.5,
        -6.5,
        13,
        13,
        3.5,
      )
        .fill({ color: 0xDCEFE1 })
        .stroke({ width: 1.2, color: 0x5D856C })

      return
    }

    g.roundRect(
      -6,
      -6,
      12,
      12,
      3,
    )
      .fill({ color: 0xA0B2A2 })
      .stroke({ width: 1, color: 0x6A8271 })
  }

  public invalidateGlyphTextures() {
    for (const visual of this.cells.values())
      visual.glyphSignature = ''
  }

  public update(deltaMs: number, reducedMotion: boolean) {
    if (this.activeStampCount <= 0)
      return

    for (const visual of this.cells.values()) {
      if (visual.stampAgeMs >= STAMP_DURATION_MS)
        continue

      visual.stampAgeMs = reducedMotion ? STAMP_DURATION_MS : Math.min(STAMP_DURATION_MS, visual.stampAgeMs + deltaMs)
      const t = visual.stampAgeMs / STAMP_DURATION_MS

      if (t >= 1) {
        visual.pulseRing.clear()

        if (visual.glyph.texture.width > 0) {
          const baseLogical = visual.glyph.texture.width / GLYPH_TEXTURE_OVERSAMPLE
          visual.glyph.setSize(baseLogical, baseLogical)
        }

        visual.glyph.position.set(0, 0)
        visual.glyph.alpha = 1
        this.activeStampCount = Math.max(0, this.activeStampCount - 1)
        continue
      }

      // Smooth calligraphic stamp settle
      const glyphScale = t < 0.45
        ? 1.3 - (0.36 * (t / 0.45))
        : 0.94 + Math.sin(((t - 0.45) / 0.55) * Math.PI) * 0.08 + 0.06 * ((t - 0.45) / 0.55)
      const offsetY = t < 0.45 ? -8 * (1 - t / 0.45) : 0
      const baseLogical = visual.glyph.texture.width / GLYPH_TEXTURE_OVERSAMPLE

      visual.glyph.setSize(baseLogical * glyphScale, baseLogical * glyphScale)
      visual.glyph.position.set(0, offsetY)
      visual.glyph.alpha = Math.min(1, t * 2.6)

      // Expanding jade placement pulse ring
      const ringRadius = 16 + t * 22
      const ringAlpha = (1 - t) * 0.5
      visual.pulseRing.clear()
      visual.pulseRing.circle(0, 0, ringRadius).stroke({ width: 2.5, color: 0x669776, alpha: ringAlpha })
    }
  }

  public destroy() {
    this.cells.clear()
    this.container.destroy({ children: true })
  }
}
