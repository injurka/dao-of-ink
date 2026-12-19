import type { CharacterData } from '@dao-of-ink/data'
import type { Texture } from 'pixi.js'
import type { LocalHitRect, SharedMapTextures } from './pixi-map-textures'
import type { WorldCameraController } from './use-world-camera'
import type { GridConnection, PuzzleNode, ScrollMapNodeView, ScrollWorldEdge, ScrollWorldRegion } from '~/04.features/research/types'
import { allCharacters } from '@dao-of-ink/data'
import { Application, Container, Sprite } from 'pixi.js'
import { SANCTUARY_NODE_ID } from '~/04.features/research/types'
import { findHexNodeAtLocalPoint, getHexCenter } from './hex-geometry'
import { PixiActiveBoard } from './pixi-active-board'
import { PixiMapPaths } from './pixi-map-paths'
import {
  createGlimpseCaptionTexture,
  createGlimpseSealTexture,
  createIslandNameplateTexture,
  createIslandOverviewTexture,
  createSanctuaryIdleTexture,
  createSanctuaryNameplateTexture,
  createSharedMapTextures,
  createStaticIslandDetailTexture,
  GlyphTextureCache,
  PARCHMENT_SPRITE_SCALE_RATIO,
} from './pixi-map-textures'

export interface ScrollWorldEngineSnapshot {
  nodes: readonly ScrollMapNodeView[]
  edges: readonly ScrollWorldEdge[]
  regions: readonly ScrollWorldRegion[]
  sanctuaryPosition: { x: number, y: number, radius: number }
  showSanctuary: boolean
  isSanctuarySelected: boolean
  isSanctuaryActive: boolean
  sanctuaryTargetChar: string | null
  compositeCount: number
  activeGrid: readonly PuzzleNode[]
  activeConnections: readonly GridConnection[]
  activeHexSize: number
  activeBoardRadius: number
  isFinished: boolean
  hasSelectedTablet: boolean
  dragHoveredNodeId: string | null
}

export type MapHitResult
  = | { type: 'active-cell', node: PuzzleNode }
    | { type: 'missing-chip', characterId: string }
    | { type: 'sanctuary-composite' }
    | { type: 'sanctuary' }
    | { type: 'island', nodeId: string }
    | { type: 'glimpse', nodeId: string }
    | { type: 'backdrop' }

export interface FloatingBadgeAnchor {
  visible: boolean
  x: number
  y: number
  opacity: number
}

interface RevealedIslandVisual {
  node: ScrollMapNodeView
  root: Container
  readyBeacon: Sprite
  selectedHalo: Sprite
  disc: Sprite
  dashedRing: Sprite
  finishedAura: Sprite
  detailSprite: Sprite
  overviewSprite: Sprite
  fogParting: Sprite
  /** 1:1 Screen-space nameplate sprite (mounted in screenLabelsContainer). */
  nameplate: Sprite
  detailSignature: string
  overviewSignature: string
  nameplateSig: string
  detailBuilt: boolean
  overviewBuilt: boolean
  nameplateBuilt: boolean
  ownedDetailTex: Texture | null
  ownedOverviewTex: Texture | null
  ownedNameplateTex: Texture | null
  nameplateSize: { w: number, h: number }
  chipRects: LocalHitRect[]
  fogStartMs: number | null
  wasNewlyRevealed: boolean
}

interface GlimpseVisual {
  node: ScrollMapNodeView
  root: Container
  mist: Sprite
  outerRing: Sprite
  innerRing: Sprite
  seal: Sprite
  /** 1:1 Screen-space caption card (fades in smoothly via opacity when zooming in). */
  caption: Sprite
  sealSignature: string
  captionSignature: string
  ownedSealTex: Texture | null
  ownedCaptionTex: Texture | null
  captionSize: { w: number, h: number }
}

interface SanctuaryVisual {
  root: Container
  seal: Sprite
  selectedHalo: Sprite
  disc: Sprite
  dashedRing: Sprite
  idleSprite: Sprite
  /** 1:1 Screen-space sanctuary nameplate. */
  nameplate: Sprite
  idleSignature: string
  nameplateSignature: string
  ownedIdleTex: Texture | null
  ownedNameplateTex: Texture | null
  buttonRect: LocalHitRect
  nameplateSize: { w: number, h: number }
}

const LOD_FADE_START = 0.36
const LOD_FADE_END = 0.56
/** Zoom threshold where "Нераскрытый свиток / Тайный свиток" plaques smoothly fade in via opacity. */
const GLIMPSE_CAPTION_FADE_START = 0.31
const GLIMPSE_CAPTION_FADE_END = 0.45
/** Zoom threshold where non-active island nameplates smoothly fade in via opacity. */
const ISLAND_NAMEPLATE_FADE_START = 0.32
const ISLAND_NAMEPLATE_FADE_END = 0.42
const ACTIVE_NAMEPLATE_FADE_START = 0.15
const ACTIVE_NAMEPLATE_FADE_END = 0.24

const MAX_BAKES_PER_FRAME = 4
const FOG_REVEAL_DURATION_MS = 1450

const characterById = new Map<string, CharacterData>(allCharacters.map(item => [item.id, item]))

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function getRingAccentHex(node: ScrollMapNodeView, isCompleted: boolean): number {
  if (isCompleted)
    return 0xC89B4B

  if (node.status === 'missing-components')
    return 0x9A7A48

  if (node.isActive || node.isSelected)
    return 0x6CA882

  return 0x536C5C
}

function hitRect(rect: LocalHitRect, lx: number, ly: number): boolean {
  return lx >= rect.x && lx <= rect.x + rect.width && ly >= rect.y && ly <= rect.y + rect.height
}

function hitScreenSprite(
  sprite: Sprite,
  size: { w: number, h: number },
  localX: number,
  localY: number,
): boolean {
  if (!sprite.visible || sprite.alpha < 0.35 || size.w <= 0)
    return false

  return Math.abs(localX - sprite.x) <= size.w / 2 && Math.abs(localY - sprite.y) <= size.h / 2
}

export class ScrollWorldEngine {
  private readonly camera: WorldCameraController
  private readonly onBadgeAnchor?: (anchor: FloatingBadgeAnchor) => void

  private app: Application | null = null
  private sharedTextures: SharedMapTextures | null = null
  private readonly glyphCache = new GlyphTextureCache()
  private paths: PixiMapPaths | null = null
  private activeBoard: PixiActiveBoard | null = null

  private worldContainer: Container | null = null
  private glimpsesContainer: Container | null = null
  private islandsContainer: Container | null = null
  private sanctuaryVisual: SanctuaryVisual | null = null

  /** Unscaled 1:1 screen-space layer for razor-sharp UI typography at every zoom level. */
  private screenLabelsContainer: Container | null = null
  private glimpseCaptionsContainer: Container | null = null
  private islandNameplatesContainer: Container | null = null

  private readonly islands = new Map<string, RevealedIslandVisual>()
  private readonly glimpses = new Map<string, GlimpseVisual>()

  private snapshot: ScrollWorldEngineSnapshot | null = null
  private pointerHoveredNodeId: string | null = null
  private resizeObserver: ResizeObserver | undefined
  private fontRefreshTimer: ReturnType<typeof setTimeout> | undefined
  private removeFontListener: (() => void) | undefined

  private isDestroyed = false
  private isActiveScreen = true
  private isCoarsePointer = false
  private reducedMotion = false
  private uiDpr = 2
  private detailCanvasSize = 1024
  private elapsedSec = 0
  private lastBadgeAnchor: FloatingBadgeAnchor = { visible: false, x: 0, y: 0, opacity: 0 }

  constructor(camera: WorldCameraController, onBadgeAnchor?: (anchor: FloatingBadgeAnchor) => void) {
    this.camera = camera
    this.onBadgeAnchor = onBadgeAnchor
  }

  public async mount(host: HTMLElement): Promise<void> {
    if (this.isDestroyed || this.app)
      return

    this.isCoarsePointer = window.matchMedia('(pointer: coarse)').matches
    this.uiDpr = Math.min(window.devicePixelRatio || 1, 2)
    this.detailCanvasSize = this.isCoarsePointer ? 768 : 1024

    const app = new Application()
    await app.init({
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: false,
      autoDensity: true,
      preference: 'webgl',
      resolution: Math.min(this.uiDpr, 1.5),
      eventFeatures: {
        move: false,
        globalMove: false,
        click: false,
        wheel: false,
      },
      accessibilityOptions: {
        activateOnTab: false,
      },
    })

    if (this.isDestroyed) {
      app.destroy({ removeView: true }, { children: true })

      return
    }

    host.appendChild(app.canvas)
    app.canvas.style.display = 'block'
    app.canvas.style.width = '100%'
    app.canvas.style.height = '100%'
    app.canvas.style.touchAction = 'none'
    app.stage.interactiveChildren = false
    app.ticker.maxFPS = 60

    this.app = app
    this.sharedTextures = createSharedMapTextures()
    this.worldContainer = new Container({ label: 'scroll-world-root' })
    this.paths = new PixiMapPaths(this.sharedTextures, this.uiDpr)
    this.glimpsesContainer = new Container({ label: 'glimpse-islands' })
    this.islandsContainer = new Container({ label: 'revealed-islands' })
    this.activeBoard = new PixiActiveBoard(this.glyphCache)

    this.screenLabelsContainer = new Container({ label: 'screen-space-labels' })
    this.glimpseCaptionsContainer = new Container({ label: 'screen-glimpse-captions' })
    this.islandNameplatesContainer = new Container({ label: 'screen-island-nameplates' })
    this.sanctuaryVisual = this.createSanctuaryVisual(this.sharedTextures)

    this.worldContainer.addChild(
      this.paths.container,
      this.glimpsesContainer,
      this.islandsContainer,
      this.sanctuaryVisual.root,
      this.activeBoard.container,
    )

    this.screenLabelsContainer.addChild(
      this.paths.bannersContainer,
      this.glimpseCaptionsContainer,
      this.islandNameplatesContainer,
      this.sanctuaryVisual.nameplate,
    )

    app.stage.addChild(this.worldContainer, this.screenLabelsContainer)

    this.resizeObserver = new ResizeObserver(() => {
      app.queueResize()
    })
    this.resizeObserver.observe(host)

    this.bindFontRefresh()

    if (this.snapshot)
      this.applySnapshot(this.snapshot)

    app.ticker.add(this.handleTick)

    if (!this.isActiveScreen)
      app.stop()
  }

  public setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced
  }

  public setActive(active: boolean) {
    this.isActiveScreen = active

    if (!this.app)
      return

    if (active) {
      this.app.start()
      this.app.queueResize()
    }
    else {
      this.app.stop()
    }
  }

  public syncState(snapshot: ScrollWorldEngineSnapshot) {
    this.snapshot = snapshot

    if (this.app)
      this.applySnapshot(snapshot)
  }

  public updatePointerHover(localX: number, localY: number): boolean {
    const hit = this.hitTestPoint(localX, localY)
    const nextHovered = hit.type === 'active-cell' ? hit.node.id : null

    if (nextHovered !== this.pointerHoveredNodeId) {
      this.pointerHoveredNodeId = nextHovered
      this.syncActiveBoardOnly()
    }

    return hit.type !== 'backdrop'
  }

  public clearPointerHover() {
    if (this.pointerHoveredNodeId !== null) {
      this.pointerHoveredNodeId = null
      this.syncActiveBoardOnly()
    }
  }

  public hitTestActiveHexCell(clientX: number, clientY: number): PuzzleNode | undefined {
    const snap = this.snapshot

    if (!snap || snap.isFinished || snap.activeGrid.length === 0)
      return undefined

    const activeCenter = this.getActiveBoardWorldCenter(snap)

    if (!activeCenter)
      return undefined

    const worldPt = this.camera.clientToWorld(clientX, clientY)
    const innerScale = snap.activeBoardRadius >= 5 ? 0.88 : 1

    return findHexNodeAtLocalPoint(
      snap.activeGrid,
      snap.activeHexSize,
      innerScale,
      worldPt.x - activeCenter.x,
      worldPt.y - activeCenter.y,
      true,
    )
  }

  public hitTestPoint(localX: number, localY: number): MapHitResult {
    const snap = this.snapshot

    if (!snap)
      return { type: 'backdrop' }

    const worldPt = this.camera.screenToWorld(localX, localY)
    const camScale = this.camera.getSnapshot().scale
    const lodDetail = clamp((camScale - LOD_FADE_START) / (LOD_FADE_END - LOD_FADE_START), 0, 1)

    // 1. Active interactive hex board cells (clickable when zoomed close enough to see the board)
    if (!snap.isFinished && snap.activeGrid.length > 0 && lodDetail >= 0.35) {
      const activeCenter = this.getActiveBoardWorldCenter(snap)

      if (activeCenter) {
        const innerScale = snap.activeBoardRadius >= 5 ? 0.88 : 1
        const cell = findHexNodeAtLocalPoint(
          snap.activeGrid,
          snap.activeHexSize,
          innerScale,
          worldPt.x - activeCenter.x,
          worldPt.y - activeCenter.y,
          true,
        )

        if (cell)
          return { type: 'active-cell', node: cell }
      }
    }

    // 2. Revealed islands (active/selected checked first)
    const islandEntries = [...this.islands.values()].sort((a, b) => Number(b.node.isActive || b.node.isSelected) - Number(a.node.isActive || a.node.isSelected))

    for (const entry of islandEntries) {
      if (!entry.root.visible)
        continue

      const lx = worldPt.x - entry.node.x
      const ly = worldPt.y - entry.node.y

      if (entry.node.status === 'missing-components' && lodDetail > 0.25 && entry.chipRects.length > 0) {
        for (const rect of entry.chipRects) {
          if (hitRect(rect, lx, ly))
            return { type: 'missing-chip', characterId: rect.id }
        }
      }

      if (Math.hypot(lx, ly) <= entry.node.radius)
        return { type: 'island', nodeId: entry.node.id }

      if (hitScreenSprite(
        entry.nameplate,
        entry.nameplateSize,
        localX,
        localY,
      )) {
        return { type: 'island', nodeId: entry.node.id }
      }
    }

    // 3. Sanctuary altar
    if (snap.showSanctuary && this.sanctuaryVisual?.root.visible) {
      const s = snap.sanctuaryPosition
      const lx = worldPt.x - s.x
      const ly = worldPt.y - s.y

      if (!snap.isSanctuaryActive && hitRect(this.sanctuaryVisual.buttonRect, lx, ly))
        return { type: 'sanctuary-composite' }

      if (hitScreenSprite(
        this.sanctuaryVisual.nameplate,
        this.sanctuaryVisual.nameplateSize,
        localX,
        localY,
      )) {
        return { type: 'sanctuary-composite' }
      }

      if (Math.hypot(lx, ly) <= s.radius)
        return { type: 'sanctuary' }
    }

    // 4. Shrouded glimpse islands
    for (const entry of this.glimpses.values()) {
      if (!entry.root.visible)
        continue

      const lx = worldPt.x - entry.node.x
      const ly = worldPt.y - entry.node.y

      if (Math.hypot(lx, ly) <= entry.node.radius * 0.92)
        return { type: 'glimpse', nodeId: entry.node.id }

      if (hitScreenSprite(
        entry.caption,
        entry.captionSize,
        localX,
        localY,
      )) {
        return { type: 'glimpse', nodeId: entry.node.id }
      }
    }

    return { type: 'backdrop' }
  }

  public getNodeScreenCenter(nodeId: string): { x: number, y: number } | null {
    const snap = this.snapshot

    if (!snap)
      return null

    const cell = snap.activeGrid.find(item => item.id === nodeId)
    const activeCenter = this.getActiveBoardWorldCenter(snap)

    if (!cell || !activeCenter)
      return null

    const innerScale = snap.activeBoardRadius >= 5 ? 0.88 : 1
    const local = getHexCenter(cell.q, cell.r, snap.activeHexSize)

    return this.camera.worldToClient(activeCenter.x + local.x * innerScale, activeCenter.y + local.y * innerScale)
  }

  public getIslandScreenCenter(islandId?: string): { x: number, y: number } | null {
    const snap = this.snapshot

    if (!snap)
      return null

    if (!islandId) {
      const activeCenter = this.getActiveBoardWorldCenter(snap)

      return activeCenter ? this.camera.worldToClient(activeCenter.x, activeCenter.y) : null
    }

    if (islandId === SANCTUARY_NODE_ID) {
      const s = snap.sanctuaryPosition

      return this.camera.worldToClient(s.x, s.y)
    }

    const node = snap.nodes.find(item => item.id === islandId || item.scrollId === islandId)

    return node ? this.camera.worldToClient(node.x, node.y) : null
  }

  private getActiveBoardWorldCenter(snap: ScrollWorldEngineSnapshot): { x: number, y: number, radius: number } | null {
    if (snap.isSanctuaryActive && snap.showSanctuary)
      return snap.sanctuaryPosition

    const activeNode = snap.nodes.find(item => item.isActive)

    if (activeNode)
      return { x: activeNode.x, y: activeNode.y, radius: activeNode.radius }

    return null
  }

  private bindFontRefresh() {
    if (typeof document === 'undefined' || !('fonts' in document))
      return

    const onFontsDone = () => {
      clearTimeout(this.fontRefreshTimer)
      this.fontRefreshTimer = setTimeout(() => {
        if (!this.isDestroyed)
          this.invalidateAllTextTextures()
      }, 140)
    }

    document.fonts.addEventListener('loadingdone', onFontsDone)
    this.removeFontListener = () => document.fonts.removeEventListener('loadingdone', onFontsDone)
  }

  private invalidateAllTextTextures() {
    this.glyphCache.clear()
    this.activeBoard?.invalidateGlyphTextures()
    this.paths?.invalidateTextTextures()

    for (const entry of this.islands.values()) {
      entry.detailBuilt = false
      entry.overviewBuilt = false
      entry.nameplateBuilt = false
    }

    for (const entry of this.glimpses.values()) {
      entry.sealSignature = ''
      entry.captionSignature = ''
    }

    if (this.sanctuaryVisual) {
      this.sanctuaryVisual.idleSignature = ''
      this.sanctuaryVisual.nameplateSignature = ''
    }

    if (this.snapshot)
      this.applySnapshot(this.snapshot)
  }

  private applySnapshot(snap: ScrollWorldEngineSnapshot) {
    this.paths?.sync(
      snap.nodes,
      snap.edges,
      snap.regions,
      snap.sanctuaryPosition,
      snap.showSanctuary,
    )
    this.syncRevealedIslands(snap)
    this.syncGlimpseIslands(snap)
    this.syncSanctuary(snap)
    this.syncActiveBoardOnly()
  }

  private syncActiveBoardOnly() {
    const snap = this.snapshot

    if (!snap || !this.activeBoard)
      return

    const activeCenter = this.getActiveBoardWorldCenter(snap)
    const hoveredNodeId = snap.dragHoveredNodeId ?? this.pointerHoveredNodeId

    this.activeBoard.sync({
      visible: Boolean(activeCenter && snap.activeGrid.length > 0),
      worldX: activeCenter?.x ?? 0,
      worldY: activeCenter?.y ?? 0,
      nodes: snap.activeGrid,
      connections: snap.activeConnections,
      hexSize: snap.activeHexSize,
      boardRadius: snap.activeBoardRadius,
      isFinished: snap.isFinished,
      hasSelectedTablet: snap.hasSelectedTablet,
      hoveredNodeId,
    })
  }

  private syncRevealedIslands(snap: ScrollWorldEngineSnapshot) {
    const shared = this.sharedTextures
    const parent = this.islandsContainer
    const platesParent = this.islandNameplatesContainer

    if (!shared || !parent || !platesParent)
      return

    const presentIds = new Set<string>()

    for (const node of snap.nodes) {
      if (node.fogState !== 'revealed')
        continue

      presentIds.add(node.id)
      const isCompleted = node.status === 'completed' || (node.isActive && snap.isFinished)
      const isMissing = node.status === 'missing-components'
      const discSpriteSize = node.radius * 2 * PARCHMENT_SPRITE_SCALE_RATIO
      const innerDiameter = node.radius * 2

      let entry = this.islands.get(node.id)

      if (!entry) {
        const root = new Container({ label: `island-${node.id}` })
        const readyBeacon = new Sprite(shared.readyBeacon)
        readyBeacon.anchor.set(0.5)
        const selectedHalo = new Sprite(shared.selectedHalo)
        selectedHalo.anchor.set(0.5)
        const disc = new Sprite(shared.parchmentNormal)
        disc.anchor.set(0.5)
        const dashedRing = new Sprite(shared.dashedInnerRing)
        dashedRing.anchor.set(0.5)
        const finishedAura = new Sprite(shared.finishedAura)
        finishedAura.anchor.set(0.5)
        const detailSprite = new Sprite()
        detailSprite.anchor.set(0.5)
        detailSprite.visible = false
        const overviewSprite = new Sprite()
        overviewSprite.anchor.set(0.5)
        overviewSprite.visible = false
        const fogParting = new Sprite(shared.fogPartingRing)
        fogParting.anchor.set(0.5)
        fogParting.visible = false

        const nameplate = new Sprite({ roundPixels: true })
        nameplate.anchor.set(0.5)
        nameplate.visible = false

        root.addChild(
          readyBeacon,
          selectedHalo,
          disc,
          dashedRing,
          finishedAura,
          detailSprite,
          overviewSprite,
          fogParting,
        )
        parent.addChild(root)
        platesParent.addChild(nameplate)

        entry = {
          node,
          root,
          readyBeacon,
          selectedHalo,
          disc,
          dashedRing,
          finishedAura,
          detailSprite,
          overviewSprite,
          fogParting,
          nameplate,
          detailSignature: '',
          overviewSignature: '',
          nameplateSig: '',
          detailBuilt: false,
          overviewBuilt: false,
          nameplateBuilt: false,
          ownedDetailTex: null,
          ownedOverviewTex: null,
          ownedNameplateTex: null,
          nameplateSize: { w: 0, h: 0 },
          chipRects: [],
          fogStartMs: null,
          wasNewlyRevealed: false,
        }
        this.islands.set(node.id, entry)
      }

      entry.node = node
      entry.root.position.set(node.x, node.y)

      entry.disc.texture = isCompleted
        ? shared.parchmentCompleted
        : isMissing
          ? shared.parchmentMissing
          : shared.parchmentNormal
      entry.disc.setSize(discSpriteSize, discSpriteSize)

      entry.dashedRing.setSize(discSpriteSize, discSpriteSize)
      entry.dashedRing.tint = getRingAccentHex(node, isCompleted)

      entry.selectedHalo.visible = node.isSelected
      entry.selectedHalo.setSize(discSpriteSize * 1.04, discSpriteSize * 1.04)

      entry.readyBeacon.visible = node.status === 'ready' && !isCompleted
      entry.readyBeacon.setSize(discSpriteSize * 1.08, discSpriteSize * 1.08)

      entry.finishedAura.visible = isCompleted
      entry.finishedAura.setSize(innerDiameter * 0.92, innerDiameter * 0.92)

      if (node.isNewlyRevealed && !entry.wasNewlyRevealed) {
        entry.wasNewlyRevealed = true
        entry.fogStartMs = this.reducedMotion ? null : performance.now()
      }
      else if (!node.isNewlyRevealed) {
        entry.wasNewlyRevealed = false
      }

      const solutionStamp = node.solution ? `${node.solution.nodes.length}:${node.solution.connections.length}:${node.solution.completedAt ?? 0}` : '0'
      const previewStamp = node.previewBoard?.nodes.filter(cell => cell.type === 'anchor').map(cell => cell.id).join(';') ?? '0'
      const nextDetailSig = `${node.status}|${isCompleted ? 1 : 0}|${node.isActive ? 1 : 0}|${solutionStamp}|${previewStamp}`
      const nextOverviewSig = `${node.status}|${isCompleted ? 1 : 0}|${node.target.char}`
      const nextPlateSig = `${node.status}|${isCompleted ? 1 : 0}|${node.isActive ? 1 : 0}|${node.isSelected ? 1 : 0}|${node.scroll.title}`

      if (entry.detailSignature !== nextDetailSig) {
        entry.detailSignature = nextDetailSig
        entry.detailBuilt = false
      }

      if (entry.overviewSignature !== nextOverviewSig) {
        entry.overviewSignature = nextOverviewSig
        entry.overviewBuilt = false
      }

      if (entry.nameplateSig !== nextPlateSig) {
        entry.nameplateSig = nextPlateSig
        entry.nameplateBuilt = false
      }
    }

    for (const [id, entry] of this.islands) {
      if (presentIds.has(id))
        continue

      this.destroyRevealedIsland(entry)
      platesParent.removeChild(entry.nameplate)
      entry.nameplate.destroy()
      parent.removeChild(entry.root)
      entry.root.destroy({ children: true })
      this.islands.delete(id)
    }
  }

  private destroyRevealedIsland(entry: RevealedIslandVisual) {
    entry.ownedDetailTex?.destroy(true)
    entry.ownedOverviewTex?.destroy(true)
    entry.ownedNameplateTex?.destroy(true)
    entry.ownedDetailTex = null
    entry.ownedOverviewTex = null
    entry.ownedNameplateTex = null
  }

  private syncGlimpseIslands(snap: ScrollWorldEngineSnapshot) {
    const shared = this.sharedTextures
    const parent = this.glimpsesContainer
    const captionsParent = this.glimpseCaptionsContainer

    if (!shared || !parent || !captionsParent)
      return

    const presentIds = new Set<string>()

    for (const node of snap.nodes) {
      if (node.fogState !== 'glimpse')
        continue

      presentIds.add(node.id)
      let entry = this.glimpses.get(node.id)

      if (!entry) {
        const root = new Container({ label: `glimpse-${node.id}` })
        const mist = new Sprite(shared.glimpseMist)
        mist.anchor.set(0.5)
        const outerRing = new Sprite(shared.glimpseOuterRing)
        outerRing.anchor.set(0.5)
        const innerRing = new Sprite(shared.glimpseInnerRing)
        innerRing.anchor.set(0.5)
        const seal = new Sprite()
        seal.anchor.set(0.5)

        const caption = new Sprite({ roundPixels: true })
        caption.anchor.set(0.5)
        caption.visible = false

        root.addChild(
          mist,
          outerRing,
          innerRing,
          seal,
        )
        parent.addChild(root)
        captionsParent.addChild(caption)

        entry = {
          node,
          root,
          mist,
          outerRing,
          innerRing,
          seal,
          caption,
          sealSignature: '',
          captionSignature: '',
          ownedSealTex: null,
          ownedCaptionTex: null,
          captionSize: { w: 0, h: 0 },
        }
        this.glimpses.set(node.id, entry)
      }

      entry.node = node
      entry.root.position.set(node.x, node.y)

      const ringDiameter = node.radius * 2
      entry.mist.setSize(ringDiameter * 1.24, ringDiameter * 1.24)
      entry.mist.tint = node.isSelected ? 0xE8CC88 : 0xFFFFFF
      entry.outerRing.setSize(ringDiameter, ringDiameter)
      entry.innerRing.setSize(ringDiameter, ringDiameter)

      const isMerchant = node.status === 'locked-merchant'
      const sealSig = `${isMerchant ? 1 : 0}|${node.isSelected ? 1 : 0}`

      if (entry.sealSignature !== sealSig) {
        entry.ownedSealTex?.destroy(true)
        entry.sealSignature = sealSig
        const tex = createGlimpseSealTexture(isMerchant, node.isSelected)
        entry.ownedSealTex = tex
        entry.seal.texture = tex
        entry.seal.setSize(224, 224)
      }

      const captionSig = `${node.status}|${node.isSelected ? 1 : 0}|${node.chapterOpenedCount}/${node.scroll.studyUnlock?.opened ?? 0}`

      if (entry.captionSignature !== captionSig) {
        entry.ownedCaptionTex?.destroy(true)
        entry.captionSignature = captionSig
        const baked = createGlimpseCaptionTexture(node, node.isSelected, this.uiDpr)
        entry.ownedCaptionTex = baked.texture
        entry.caption.texture = baked.texture
        entry.caption.setSize(baked.width, baked.height)
        entry.captionSize = { w: baked.width, h: baked.height }
      }
    }

    for (const [id, entry] of this.glimpses) {
      if (presentIds.has(id))
        continue

      entry.ownedSealTex?.destroy(true)
      entry.ownedCaptionTex?.destroy(true)
      captionsParent.removeChild(entry.caption)
      entry.caption.destroy()
      parent.removeChild(entry.root)
      entry.root.destroy({ children: true })
      this.glimpses.delete(id)
    }
  }

  private createSanctuaryVisual(shared: SharedMapTextures): SanctuaryVisual {
    const root = new Container({ label: 'sanctuary-altar' })
    root.visible = false

    const selectedHalo = new Sprite(shared.selectedHalo)
    selectedHalo.anchor.set(0.5)
    const disc = new Sprite(shared.parchmentSanctuary)
    disc.anchor.set(0.5)
    const dashedRing = new Sprite(shared.dashedInnerRing)
    dashedRing.anchor.set(0.5)
    const idleSprite = new Sprite()
    idleSprite.anchor.set(0.5)
    const seal = new Sprite(createGlimpseSealTexture(false, true))
    seal.anchor.set(0.5)
    const nameplate = new Sprite({ roundPixels: true })
    nameplate.anchor.set(0.5)
    nameplate.visible = false

    root.addChild(
      selectedHalo,
      disc,
      dashedRing,
      idleSprite,
      seal,
    )

    return {
      root,
      seal,
      selectedHalo,
      disc,
      dashedRing,
      idleSprite,
      nameplate,
      idleSignature: '',
      nameplateSignature: '',
      ownedIdleTex: null,
      ownedNameplateTex: null,
      buttonRect: {
        id: 'request-composite',
        x: -112,
        y: 66,
        width: 224,
        height: 44,
      },
      nameplateSize: { w: 0, h: 0 },
    }
  }

  private syncSanctuary(snap: ScrollWorldEngineSnapshot) {
    const vis = this.sanctuaryVisual

    if (!vis)
      return

    vis.root.visible = snap.showSanctuary

    if (!snap.showSanctuary) {
      vis.nameplate.visible = false

      return
    }

    const s = snap.sanctuaryPosition
    const discSpriteSize = s.radius * 2 * PARCHMENT_SPRITE_SCALE_RATIO
    vis.root.position.set(s.x, s.y)

    vis.selectedHalo.visible = snap.isSanctuarySelected || snap.isSanctuaryActive
    vis.selectedHalo.setSize(discSpriteSize * 1.04, discSpriteSize * 1.04)

    vis.disc.setSize(discSpriteSize, discSpriteSize)
    vis.seal.setSize(s.radius * 2.45, s.radius * 2.45)
    vis.dashedRing.setSize(discSpriteSize, discSpriteSize)
    vis.dashedRing.tint = snap.isSanctuaryActive && snap.isFinished ? 0xC89B4B : 0xB28D4F

    vis.idleSprite.visible = !snap.isSanctuaryActive

    if (!snap.isSanctuaryActive) {
      const idleSig = `${s.radius}|${snap.compositeCount}`

      if (vis.idleSignature !== idleSig) {
        vis.ownedIdleTex?.destroy(true)
        vis.idleSignature = idleSig
        const baked = createSanctuaryIdleTexture(s.radius, snap.compositeCount, this.detailCanvasSize)
        vis.ownedIdleTex = baked.texture
        vis.idleSprite.texture = baked.texture
        vis.idleSprite.setSize(s.radius * 2, s.radius * 2)
        vis.buttonRect = baked.buttonRect
      }
    }

    const plateKey = snap.isSanctuaryActive && snap.sanctuaryTargetChar ? snap.sanctuaryTargetChar : '__idle__'

    if (vis.nameplateSignature !== plateKey) {
      vis.ownedNameplateTex?.destroy(true)
      vis.nameplateSignature = plateKey
      const baked = createSanctuaryNameplateTexture(snap.isSanctuaryActive ? snap.sanctuaryTargetChar : null, this.uiDpr)
      vis.ownedNameplateTex = baked.texture
      vis.nameplate.texture = baked.texture
      vis.nameplate.setSize(baked.width, baked.height)
      vis.nameplateSize = { w: baked.width, h: baked.height }
    }
  }

  private readonly handleTick = () => {
    const app = this.app
    const world = this.worldContainer

    if (!app || !world)
      return

    const now = performance.now()
    const deltaMs = Math.min(50, app.ticker.deltaMS)
    this.elapsedSec += deltaMs * 0.001

    this.camera.tick(now, deltaMs)
    const cam = this.camera.getSnapshot()

    world.position.set(cam.offsetX, cam.offsetY)
    world.scale.set(cam.scale)

    this.paths?.update(this.elapsedSec, cam, this.reducedMotion)

    const lodDetail = clamp((cam.scale - LOD_FADE_START) / (LOD_FADE_END - LOD_FADE_START), 0, 1)
    const islandPlateFade = clamp((cam.scale - ISLAND_NAMEPLATE_FADE_START) / (ISLAND_NAMEPLATE_FADE_END - ISLAND_NAMEPLATE_FADE_START), 0, 1)
    const activePlateFade = clamp((cam.scale - ACTIVE_NAMEPLATE_FADE_START) / (ACTIVE_NAMEPLATE_FADE_END - ACTIVE_NAMEPLATE_FADE_START), 0, 1)
    const glimpseCaptionFade = clamp((cam.scale - GLIMPSE_CAPTION_FADE_START) / (GLIMPSE_CAPTION_FADE_END - GLIMPSE_CAPTION_FADE_START), 0, 1)
    const rect = cam.visibleWorldRect
    const snap = this.snapshot
    let bakesRemaining = MAX_BAKES_PER_FRAME
    // У маленьких печатей своя очередь, чтобы загрузка карточек не оставляла пустые круги.
    let overviewBudget = 12

    if (this.activeBoard) {
      this.activeBoard.update(deltaMs, this.reducedMotion)
      const activeFade = snap?.isSanctuaryActive ? 1 : lodDetail
      this.activeBoard.container.alpha = activeFade
      this.activeBoard.container.visible = Boolean(snap && this.getActiveBoardWorldCenter(snap) && snap.activeGrid.length > 0 && activeFade > 0.01)
    }

    for (const entry of this.islands.values()) {
      const { node } = entry
      const pad = node.radius + 140
      const inView = node.isActive
        || node.isSelected
        || (node.x + pad >= rect.minX && node.x - pad <= rect.maxX && node.y + pad >= rect.minY && node.y - pad <= rect.maxY)

      entry.root.visible = inView

      if (!inView) {
        entry.nameplate.visible = false
        continue
      }

      const isCompleted = node.status === 'completed' || (node.isActive && Boolean(snap?.isFinished))
      const hasActiveLiveBoard = Boolean(node.isActive && snap && snap.activeGrid.length > 0)

      if (!hasActiveLiveBoard && lodDetail > 0.01 && !entry.detailBuilt && bakesRemaining > 0) {
        entry.ownedDetailTex?.destroy(true)
        const required = node.target.components
          .map(id => characterById.get(id))
          .filter((item): item is CharacterData => Boolean(item))
        const baked = createStaticIslandDetailTexture(
          node,
          isCompleted,
          required,
          this.detailCanvasSize,
        )
        entry.ownedDetailTex = baked.texture
        entry.detailSprite.texture = baked.texture
        entry.detailSprite.setSize(node.radius * 2, node.radius * 2)
        entry.chipRects = baked.chipRects
        entry.detailBuilt = true
        bakesRemaining--
      }

      if (lodDetail < 0.99 && !entry.overviewBuilt && overviewBudget > 0) {
        entry.ownedOverviewTex?.destroy(true)
        const tex = createIslandOverviewTexture(node, isCompleted)
        entry.ownedOverviewTex = tex
        entry.overviewSprite.texture = tex
        entry.overviewSprite.setSize(node.radius * 2, node.radius * 2)
        entry.overviewBuilt = true
        overviewBudget--
      }

      const plateAlpha = (node.isActive || node.isSelected) ? activePlateFade : islandPlateFade

      if (plateAlpha > 0.01 && !entry.nameplateBuilt && bakesRemaining > 0) {
        entry.ownedNameplateTex?.destroy(true)
        const baked = createIslandNameplateTexture(node, isCompleted, this.uiDpr)
        entry.ownedNameplateTex = baked.texture
        entry.nameplate.texture = baked.texture
        entry.nameplate.setSize(baked.width, baked.height)
        entry.nameplateSize = { w: baked.width, h: baked.height }
        entry.nameplateBuilt = true
        bakesRemaining--
      }

      const detailOpacity = lodDetail * (node.status === 'ready' && !node.isActive ? 0.86 : 1)
      const overviewOpacity = 1 - lodDetail
      entry.detailSprite.visible = !hasActiveLiveBoard && entry.detailBuilt && detailOpacity > 0.01
      entry.detailSprite.alpha = detailOpacity
      entry.overviewSprite.visible = Boolean(entry.ownedOverviewTex) && overviewOpacity > 0.01
      entry.overviewSprite.alpha = overviewOpacity

      // Position 1:1 Retina nameplate right below the disc in screen space
      if (entry.nameplateBuilt && plateAlpha > 0.01) {
        const sx = node.x * cam.scale + cam.offsetX
        const sy = (node.y + node.radius) * cam.scale + cam.offsetY + 7 + entry.nameplateSize.h / 2
        entry.nameplate.visible = true
        entry.nameplate.alpha = plateAlpha
        entry.nameplate.position.set(sx, sy)
      }
      else {
        entry.nameplate.visible = false
      }

      if (!this.reducedMotion) {
        if ((node.isActive || node.isSelected) && lodDetail > 0.1)
          entry.dashedRing.rotation = (this.elapsedSec * (Math.PI * 2)) / 42

        if (entry.readyBeacon.visible) {
          const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSec * 1.96 + node.orderIndex)
          const discSpriteSize = node.radius * 2 * PARCHMENT_SPRITE_SCALE_RATIO
          const s = discSpriteSize * (1.06 + pulse * 0.045)
          entry.readyBeacon.alpha = 0.55 + pulse * 0.45
          entry.readyBeacon.setSize(s, s)
        }

        if (entry.finishedAura.visible && (node.isActive || node.isSelected) && lodDetail > 0.2) {
          const breathe = 0.5 + 0.5 * Math.sin(this.elapsedSec * 1.65)
          entry.finishedAura.alpha = (0.72 + breathe * 0.28) * lodDetail
        }
        else if (entry.finishedAura.visible) {
          entry.finishedAura.alpha = 0.72 * lodDetail
        }
      }

      if (entry.fogStartMs !== null) {
        const progress = clamp((now - entry.fogStartMs) / FOG_REVEAL_DURATION_MS, 0, 1)

        if (progress >= 1) {
          entry.fogParting.visible = false
          entry.fogStartMs = null
        }
        else {
          const eased = 1 - (1 - progress) ** 3
          const size = node.radius * 2 * (0.85 + eased * 1.15)
          entry.fogParting.visible = true
          entry.fogParting.setSize(size, size)
          entry.fogParting.alpha = (1 - eased) * 0.92
        }
      }
      else {
        entry.fogParting.visible = false
      }
    }

    // Update glimpse islands & progressive opacity fade of "Нераскрытый свиток" captions
    for (const entry of this.glimpses.values()) {
      const { node } = entry
      const pad = node.radius + 120
      const inView = node.isSelected
        || (node.x + pad >= rect.minX && node.x - pad <= rect.maxX && node.y + pad >= rect.minY && node.y - pad <= rect.maxY)

      entry.root.visible = inView

      if (!inView) {
        entry.caption.visible = false
        continue
      }

      const captionAlpha = node.isSelected ? 1 : glimpseCaptionFade

      if (captionAlpha > 0.01) {
        const sx = node.x * cam.scale + cam.offsetX
        const sy = (node.y + 84) * cam.scale + cam.offsetY + 8 + entry.captionSize.h / 2
        entry.caption.visible = true
        entry.caption.alpha = captionAlpha
        entry.caption.position.set(sx, sy)
      }
      else {
        entry.caption.visible = false
      }

      if (!this.reducedMotion) {
        entry.innerRing.rotation = (this.elapsedSec * (Math.PI * 2)) / 54
        const breathe = 0.5 + 0.5 * Math.sin(this.elapsedSec * 0.78 + node.orderIndex)
        entry.mist.alpha = 0.78 + breathe * 0.22
      }
    }

    // Sanctuary ring & 1:1 screen-space nameplate
    if (this.sanctuaryVisual && snap?.showSanctuary) {
      const s = snap.sanctuaryPosition
      const pad = s.radius + 90
      const inView = snap.isSanctuaryActive
        || snap.isSanctuarySelected
        || (s.x + pad >= rect.minX && s.x - pad <= rect.maxX && s.y + pad >= rect.minY && s.y - pad <= rect.maxY)

      this.sanctuaryVisual.root.visible = inView
      this.sanctuaryVisual.seal.visible = !snap.isSanctuaryActive && lodDetail < 0.99
      this.sanctuaryVisual.seal.alpha = 1 - lodDetail
      this.sanctuaryVisual.idleSprite.alpha = lodDetail
      const plateAlpha = (snap.isSanctuaryActive || snap.isSanctuarySelected) ? activePlateFade : islandPlateFade

      if (inView && plateAlpha > 0.01) {
        const sx = s.x * cam.scale + cam.offsetX
        const sy = (s.y + s.radius) * cam.scale + cam.offsetY + 8 + this.sanctuaryVisual.nameplateSize.h / 2
        this.sanctuaryVisual.nameplate.visible = true
        this.sanctuaryVisual.nameplate.alpha = plateAlpha
        this.sanctuaryVisual.nameplate.position.set(sx, sy)
      }
      else {
        this.sanctuaryVisual.nameplate.visible = false
      }

      if (inView && !this.reducedMotion && (snap.isSanctuaryActive || snap.isSanctuarySelected))
        this.sanctuaryVisual.dashedRing.rotation = (this.elapsedSec * (Math.PI * 2)) / 42
    }
    else if (this.sanctuaryVisual) {
      this.sanctuaryVisual.nameplate.visible = false
    }

    this.updateBadgeAnchor(cam)
  }

  private updateBadgeAnchor(cam: ReturnType<WorldCameraController['getSnapshot']>) {
    if (!this.onBadgeAnchor || !this.snapshot)
      return

    const activeCenter = this.getActiveBoardWorldCenter(this.snapshot)

    if (!activeCenter) {
      if (this.lastBadgeAnchor.visible) {
        this.lastBadgeAnchor = { visible: false, x: 0, y: 0, opacity: 0 }
        this.onBadgeAnchor(this.lastBadgeAnchor)
      }

      return
    }

    const fadeStart = this.snapshot.isFinished ? 0.36 : 0.46
    const fadeEnd = this.snapshot.isFinished ? 0.5 : 0.55
    const opacity = clamp((cam.scale - fadeStart) / (fadeEnd - fadeStart), 0, 1)

    const screenX = activeCenter.x * cam.scale + cam.offsetX
    const screenY = (activeCenter.y - activeCenter.radius) * cam.scale + cam.offsetY - 18
    const inViewport = screenX > -120 && screenX < cam.viewportWidth + 120 && screenY > -60 && screenY < cam.viewportHeight + 60
    const visible = opacity > 0.02 && inViewport
    const clampedX = clamp(screenX, 140, Math.max(140, cam.viewportWidth - 140))
    const clampedY = clamp(screenY, 74, Math.max(74, cam.viewportHeight - 96))

    if (
      visible !== this.lastBadgeAnchor.visible
      || Math.abs(opacity - this.lastBadgeAnchor.opacity) > 0.02
      || Math.abs(clampedX - this.lastBadgeAnchor.x) > 0.35
      || Math.abs(clampedY - this.lastBadgeAnchor.y) > 0.35
    ) {
      this.lastBadgeAnchor = { visible, x: clampedX, y: clampedY, opacity }
      this.onBadgeAnchor(this.lastBadgeAnchor)
    }
  }

  public destroy() {
    this.isDestroyed = true
    clearTimeout(this.fontRefreshTimer)
    this.removeFontListener?.()
    this.resizeObserver?.disconnect()

    if (this.app)
      this.app.ticker.remove(this.handleTick)

    for (const entry of this.islands.values())
      this.destroyRevealedIsland(entry)

    this.islands.clear()

    for (const entry of this.glimpses.values()) {
      entry.ownedSealTex?.destroy(true)
      entry.ownedCaptionTex?.destroy(true)
    }

    this.glimpses.clear()

    if (this.sanctuaryVisual) {
      this.sanctuaryVisual.ownedIdleTex?.destroy(true)
      this.sanctuaryVisual.seal.texture.destroy(true)
      this.sanctuaryVisual.ownedNameplateTex?.destroy(true)
    }

    this.paths?.destroy()
    this.activeBoard?.destroy()
    this.glyphCache.clear()
    this.sharedTextures?.destroy()

    // Do not pass releaseGlobalResources: sibling PixiJS Applications (KitVfxStage, KitSceneBackground) remain mounted.
    this.app?.destroy({ removeView: true }, { children: true })
    this.app = null
    this.sharedTextures = null
    this.paths = null
    this.activeBoard = null
    this.worldContainer = null
    this.glimpsesContainer = null
    this.islandsContainer = null
    this.screenLabelsContainer = null
    this.glimpseCaptionsContainer = null
    this.islandNameplatesContainer = null
    this.sanctuaryVisual = null
  }
}
