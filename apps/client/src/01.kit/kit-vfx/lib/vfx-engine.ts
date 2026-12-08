import type { Ticker } from 'pixi.js'
import type {
  AlchemyFusionPayload,
  CalligraphyCompletePayload,
  CalligraphyStrokePayload,
  DragBurstPayload,
  DragTrailPayload,
  DragVfxTone,
  InkMistPayload,
  QiRipplePayload,
  ScrollMasteryPayload,
  ShopPurchasePayload,
  ShopSalePayload,
  VfxController,
  VfxPoint,
} from '../model/vfx-types'
import type { VfxTextureAtlas } from './vfx-textures'
import { Application, Container, Particle, ParticleContainer, Rectangle, Sprite, Text } from 'pixi.js'
import { createVfxTextureAtlas } from './vfx-textures'

type ParticleLayer = 'normal' | 'add'

interface SimParticle {
  particle: Particle
  mode: 'physics' | 'homing'
  age: number
  life: number
  delay: number
  // Physics fields
  vx: number
  vy: number
  gravity: number
  drag: number
  vr: number
  startScale: number
  endScale: number
  peakAlpha: number
  flipFreq: number
  // Homing Bezier fields
  startX: number
  startY: number
  ctrlX: number
  ctrlY: number
  targetX: number
  targetY: number
  arrivePulseColor: number | null
}

interface ActiveRing {
  sprite: Sprite
  age: number
  life: number
  delay: number
  startScale: number
  endScale: number
  peakAlpha: number
  spin: number
}

interface ActiveSeal {
  sprite: Sprite
  age: number
  life: number
  delay: number
  targetScale: number
  baseRotation: number
}

interface BannerNode {
  root: Container
  glyph: Text
  caption: Text
}

interface ActiveBanner {
  node: BannerNode
  age: number
  life: number
  delay: number
  startY: number
  rise: number
  peakScale: number
}

interface SpawnParticleOptions {
  layer: ParticleLayer
  frame: 'orb' | 'ink' | 'star' | 'coin'
  x: number
  y: number
  vx?: number
  vy?: number
  gravity?: number
  drag?: number
  life: number
  delay?: number
  startScale: number
  endScale: number
  alpha?: number
  tint?: number
  rotation?: number
  vr?: number
  flipFreq?: number
  target?: VfxPoint
  arcBend?: number
  arrivePulseColor?: number | null
}

const MAX_PARTICLES_PER_LAYER = 260

const DRAG_TONE_CONFIG: Record<DragVfxTone, {
  colors: readonly [number, number, number]
  ring: number
  glyph: number
  stroke: number
  placeTone: 'gold' | 'jade'
}> = {
  gold: {
    colors: [0xF5B942, 0xE89B3C, 0xFFD984],
    ring: 0xF5BE4F,
    glyph: 0xFFE5A3,
    stroke: 0x3D1F0A,
    placeTone: 'gold',
  },
  jade: {
    colors: [0x7CE6B8, 0xE8B456, 0xA8F2CF],
    ring: 0x6AD9A8,
    glyph: 0xD9FFF0,
    stroke: 0x102920,
    placeTone: 'jade',
  },
  paper: {
    colors: [0xFFD56B, 0xF5B942, 0xFFF0BE],
    ring: 0xFFD56B,
    glyph: 0xFFF4D1,
    stroke: 0x422108,
    placeTone: 'gold',
  },
}

function clamp01(value: number): number {
  if (value <= 0)
    return 0

  if (value >= 1)
    return 1

  return value
}

function easeOutCubic(t: number): number {
  const inv = 1 - t

  return 1 - inv * inv * inv
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2
}

function easeOutBack(t: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1

  return 1 + c3 * ((t - 1) ** 3) + c1 * ((t - 1) ** 2)
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/**
 * Shared, on-demand PixiJS v8 VFX engine for Dao of Ink.
 * Uses a single procedural texture atlas for 1-draw-call ParticleContainers,
 * full object pooling, and auto-pauses its Ticker whenever no effects are active.
 */
export class VfxEngine implements VfxController {
  private app: Application | null = null
  private atlas: VfxTextureAtlas | null = null
  private normalContainer: ParticleContainer | null = null
  private additiveContainer: ParticleContainer | null = null
  private ringLayer: Container | null = null
  private sealLayer: Container | null = null
  private textLayer: Container | null = null

  private activeNormal: SimParticle[] = []
  private activeAdditive: SimParticle[] = []
  private particlePool: Particle[] = []

  private activeRings: ActiveRing[] = []
  private ringPool: Sprite[] = []

  private activeSeals: ActiveSeal[] = []
  private sealPool: Sprite[] = []

  private activeBanners: ActiveBanner[] = []
  private bannerPool: BannerNode[] = []

  private isRunning = false
  private isDestroyed = false
  private isHidden = false
  private prefersReducedMotion = false
  private normalDirty = false
  private additiveDirty = false
  private lastStrokeFxTime = 0
  private lastDragTrailTime = 0
  private boundsArea = new Rectangle(
    0,
    0,
    1920,
    1080,
  )

  private resizeObserver: ResizeObserver | null = null
  private boundTick: (ticker: Ticker) => void
  private boundVisibility: () => void

  constructor() {
    this.boundTick = (ticker: Ticker) => this.tick(ticker)
    this.boundVisibility = () => this.handleVisibilityChange()
  }

  public async mount(host: HTMLElement): Promise<void> {
    if (this.isDestroyed || this.app)
      return

    this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const app = new Application()
    await app.init({
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      autoStart: false,
      preference: 'webgl',
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      eventFeatures: {
        move: false,
        globalMove: false,
        click: false,
        wheel: false,
      },
    })

    if (this.isDestroyed) {
      app.destroy({ removeView: true }, { children: true })

      return
    }

    host.appendChild(app.canvas)
    app.canvas.style.pointerEvents = 'none'
    app.stage.interactiveChildren = false
    app.ticker.maxFPS = 60

    const atlas = createVfxTextureAtlas()
    this.atlas = atlas
    this.boundsArea = new Rectangle(
      0,
      0,
      Math.max(app.screen.width, 1),
      Math.max(app.screen.height, 1),
    )

    const normalContainer = new ParticleContainer({
      texture: atlas.glowOrb,
      boundsArea: this.boundsArea,
      dynamicProperties: {
        vertex: true,
        position: true,
        rotation: true,
        uvs: true,
        color: true,
      },
    })
    normalContainer.blendMode = 'normal'

    const additiveContainer = new ParticleContainer({
      texture: atlas.glowOrb,
      boundsArea: this.boundsArea,
      dynamicProperties: {
        vertex: true,
        position: true,
        rotation: true,
        uvs: true,
        color: true,
      },
    })
    additiveContainer.blendMode = 'add'

    const ringLayer = new Container({ label: 'vfx-rings' })
    ringLayer.interactiveChildren = false
    ringLayer.blendMode = 'add'

    const sealLayer = new Container({ label: 'vfx-seals' })
    sealLayer.interactiveChildren = false

    const textLayer = new Container({ label: 'vfx-banners' })
    textLayer.interactiveChildren = false

    // Batch-friendly ordering: normal particles -> additive rings -> additive particles -> seals -> text
    app.stage.addChild(
      normalContainer,
      ringLayer,
      additiveContainer,
      sealLayer,
      textLayer,
    )

    this.app = app
    this.normalContainer = normalContainer
    this.additiveContainer = additiveContainer
    this.ringLayer = ringLayer
    this.sealLayer = sealLayer
    this.textLayer = textLayer

    app.ticker.add(this.boundTick)
    document.addEventListener('visibilitychange', this.boundVisibility)

    this.resizeObserver = new ResizeObserver(() => {
      if (!this.app)
        return

      this.app.resize()
      this.boundsArea.width = Math.max(this.app.screen.width, 1)
      this.boundsArea.height = Math.max(this.app.screen.height, 1)
    })
    this.resizeObserver.observe(host)
  }

  public destroy(): void {
    this.isDestroyed = true
    document.removeEventListener('visibilitychange', this.boundVisibility)
    this.resizeObserver?.disconnect()
    this.resizeObserver = null

    if (this.app) {
      this.app.ticker.remove(this.boundTick)
      this.app.stop()
      this.app.destroy({ removeView: true }, { children: true })
      this.app = null
    }

    this.atlas?.destroy()
    this.atlas = null
    this.normalContainer = null
    this.additiveContainer = null
    this.ringLayer = null
    this.sealLayer = null
    this.textLayer = null
    this.activeNormal.length = 0
    this.activeAdditive.length = 0
    this.particlePool.length = 0
    this.activeRings.length = 0
    this.ringPool.length = 0
    this.activeSeals.length = 0
    this.sealPool.length = 0
    this.activeBanners.length = 0
    this.bannerPool.length = 0
    this.isRunning = false
  }

  // ─────────────────────────────────────────────────────────────
  // Public High-Level Game VFX Presets
  // ─────────────────────────────────────────────────────────────

  public calligraphyStroke(payload: CalligraphyStrokePayload): void {
    if (!this.ready() || this.prefersReducedMotion)
      return

    const now = performance.now()
    const minInterval = payload.isEnd ? 0 : 28

    if (now - this.lastStrokeFxTime < minInterval)
      return

    this.lastStrokeFxTime = now

    const vx = payload.vx ?? 0
    const vy = payload.vy ?? 0
    const count = payload.isEnd ? 5 : 2

    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        layer: 'normal',
        frame: 'ink',
        x: payload.x + randomRange(-5, 5),
        y: payload.y + randomRange(-5, 5),
        vx: vx * 0.12 + randomRange(-24, 24),
        vy: vy * 0.12 + randomRange(-28, 12),
        gravity: 55,
        drag: 0.92,
        life: randomRange(0.24, 0.45),
        startScale: randomRange(0.08, 0.15),
        endScale: 0.02,
        alpha: 0.55,
        tint: 0x1E1610,
        rotation: randomRange(0, Math.PI * 2),
        vr: randomRange(-2, 2),
      })
    }

    if (payload.isEnd) {
      for (let i = 0; i < 4; i++) {
        this.spawnParticle({
          layer: 'add',
          frame: 'orb',
          x: payload.x + randomRange(-6, 6),
          y: payload.y + randomRange(-6, 6),
          vx: randomRange(-36, 36),
          vy: randomRange(-44, -8),
          gravity: -10,
          drag: 0.94,
          life: randomRange(0.32, 0.55),
          startScale: randomRange(0.14, 0.24),
          endScale: 0.03,
          alpha: 0.65,
          tint: 0xF5C469,
        })
      }
    }

    this.wake()
  }

  public calligraphyComplete(payload: CalligraphyCompletePayload): void {
    if (!this.ready())
      return

    const {
      x,
      y,
      char,
      label,
      scorePercent,
      target,
    } = payload

    // 1. Expanding dual ink-gold shockwaves over the rice paper
    this.spawnRing({
      x,
      y,
      tint: 0xF6C45B,
      startScale: 0.18,
      endScale: 1.55,
      life: 0.72,
      peakAlpha: 0.85,
      spin: 0.65,
    })

    if (!this.prefersReducedMotion) {
      this.spawnRing({
        x,
        y,
        tint: 0xE2563C,
        startScale: 0.12,
        endScale: 1.25,
        life: 0.64,
        delay: 0.09,
        peakAlpha: 0.62,
        spin: -0.5,
      })
    }

    // 2. Traditional Chinese Cinnabar Chop Seal stamp in the lower-right corner of the glyph
    this.spawnSeal({
      x: x + 64,
      y: y + 48,
      scale: 0.44,
      life: 1.25,
      delay: 0.12,
      rotation: -0.14,
    })

    // 3. Luminous ascending calligraphic character + score/inventory caption
    const captionText = scorePercent !== undefined
      ? `${scorePercent}% · ${label ?? '+1 в инвентарь'}`
      : (label ?? '+1 в инвентарь')

    this.spawnBanner({
      x,
      y: y - 8,
      glyph: char,
      caption: captionText,
      glyphColor: 0xFFF3CE,
      strokeColor: 0x3D1F0A,
      captionColor: 0xF8D589,
      life: 1.35,
      rise: 54,
      peakScale: 1.1,
    })

    if (this.prefersReducedMotion) {
      this.wake()

      return
    }

    // 4. Radial golden Qi sparks + ink mist droplets
    for (let i = 0; i < 26; i++) {
      const angle = (Math.PI * 2 * i) / 26 + randomRange(-0.12, 0.12)
      const speed = randomRange(75, 220)
      const isStar = i % 3 === 0

      this.spawnParticle({
        layer: 'add',
        frame: isStar ? 'star' : 'orb',
        x: x + Math.cos(angle) * 14,
        y: y + Math.sin(angle) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        gravity: 95,
        drag: 0.93,
        life: randomRange(0.55, 0.95),
        startScale: isStar ? randomRange(0.24, 0.42) : randomRange(0.2, 0.34),
        endScale: 0.02,
        alpha: 0.95,
        tint: i % 5 === 0 ? 0xFF7B54 : 0xF8C967,
        rotation: randomRange(0, Math.PI * 2),
        vr: randomRange(-3.5, 3.5),
      })
    }

    // Cinnabar seal dust bursts around the stamp impact
    for (let i = 0; i < 10; i++) {
      const angle = randomRange(0, Math.PI * 2)
      const speed = randomRange(40, 120)

      this.spawnParticle({
        layer: 'add',
        frame: 'orb',
        x: x + 64,
        y: y + 48,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 40,
        drag: 0.9,
        life: randomRange(0.35, 0.6),
        delay: 0.14,
        startScale: randomRange(0.16, 0.28),
        endScale: 0.02,
        alpha: 0.85,
        tint: 0xE54834,
      })
    }

    // 5. Homing golden Qi orbs gliding gracefully into the compendium / inventory badge
    if (target) {
      for (let i = 0; i < 9; i++) {
        this.spawnParticle({
          layer: 'add',
          frame: i % 2 === 0 ? 'star' : 'orb',
          x: x + randomRange(-26, 26),
          y: y + randomRange(-26, 26),
          life: randomRange(0.55, 0.82),
          delay: 0.08 + i * 0.04,
          startScale: randomRange(0.22, 0.36),
          endScale: 0.1,
          alpha: 0.95,
          tint: i % 3 === 0 ? 0xFFF2B8 : 0xF5B942,
          vr: randomRange(-4, 4),
          target,
          arcBend: randomRange(-90, -25),
          arrivePulseColor: i === 0 ? 0xF5C45E : null,
        })
      }
    }

    this.wake()
  }

  public inkMist(payload: InkMistPayload): void {
    if (!this.ready())
      return

    const { x, y, radius = 48, tone = 'ink' } = payload
    const count = this.prefersReducedMotion ? 6 : 18
    const tint = tone === 'crimson' ? 0x9E2A22 : 0x2B2118

    for (let i = 0; i < count; i++) {
      const angle = randomRange(0, Math.PI * 2)
      const dist = randomRange(0, radius * 0.7)

      this.spawnParticle({
        layer: 'normal',
        frame: 'ink',
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        vx: Math.cos(angle) * randomRange(25, 95) + 18,
        vy: Math.sin(angle) * randomRange(15, 65) - 22,
        gravity: -12,
        drag: 0.93,
        life: randomRange(0.38, 0.72),
        startScale: randomRange(0.22, 0.44),
        endScale: randomRange(0.06, 0.12),
        alpha: 0.48,
        tint,
        rotation: randomRange(0, Math.PI * 2),
        vr: randomRange(-1.8, 1.8),
      })
    }

    this.wake()
  }

  public alchemyPlace(payload: QiRipplePayload): void {
    if (!this.ready())
      return

    const { x, y, tone = 'gold', scale = 1 } = payload
    const tint = tone === 'crimson' ? 0xE5523C : tone === 'jade' ? 0x4EC996 : 0xF5BE4F

    this.spawnRing({
      x,
      y,
      tint,
      startScale: 0.12 * scale,
      endScale: 0.75 * scale,
      life: 0.42,
      peakAlpha: 0.72,
      spin: 0.9,
    })

    if (!this.prefersReducedMotion) {
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + randomRange(-0.2, 0.2)
        const speed = randomRange(45, 115) * scale

        this.spawnParticle({
          layer: 'add',
          frame: i % 3 === 0 ? 'star' : 'orb',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 20,
          drag: 0.91,
          life: randomRange(0.32, 0.56),
          startScale: randomRange(0.16, 0.26),
          endScale: 0.02,
          alpha: 0.85,
          tint,
        })
      }
    }

    this.wake()
  }

  public alchemyFusion(payload: AlchemyFusionPayload): void {
    if (!this.ready())
      return

    const {
      x,
      y,
      char,
      translation,
      isDiscovery = false,
      isComposite = false,
      stepCount = 1,
    } = payload
    const primaryTint = isDiscovery ? 0xFF6B4A : isComposite ? 0x62C3FF : 0xF8C658
    const secondaryTint = isDiscovery ? 0xFFD97D : 0xF5A83A

    // 1. Staggered shockwave cascade
    const ringCount = isDiscovery ? 3 : Math.min(3, Math.max(1, stepCount))

    for (let i = 0; i < ringCount; i++) {
      this.spawnRing({
        x,
        y,
        tint: i % 2 === 0 ? primaryTint : secondaryTint,
        startScale: 0.16,
        endScale: 1.45 + i * 0.35,
        life: 0.78 + i * 0.1,
        delay: i * 0.11,
        peakAlpha: 0.88 - i * 0.14,
        spin: i % 2 === 0 ? 0.8 : -0.7,
      })
    }

    // 2. Seal stamp on discovery or multi-step composite mastery
    if (isDiscovery || isComposite) {
      this.spawnSeal({
        x: x + 70,
        y: y + 46,
        scale: isDiscovery ? 0.52 : 0.42,
        life: 1.45,
        delay: 0.14,
        rotation: -0.12,
      })
    }

    // 3. Ascending synthesized character banner
    const caption = isDiscovery
      ? `Открытие! ${translation ?? ''}`.trim()
      : isComposite
        ? `${stepCount} шага · ${translation ?? ''}`.trim()
        : (translation ?? 'Слияние завершено')

    this.spawnBanner({
      x,
      y: y - 10,
      glyph: char,
      caption,
      glyphColor: isDiscovery ? 0xFFE6A8 : 0xFFF3D4,
      strokeColor: isDiscovery ? 0x5C150C : 0x3D210B,
      captionColor: isDiscovery ? 0xFFB085 : 0xF8D589,
      life: isDiscovery ? 1.65 : 1.35,
      rise: 64,
      peakScale: isDiscovery ? 1.24 : 1.08,
    })

    if (this.prefersReducedMotion) {
      this.wake()

      return
    }

    // 4. Explosive Qi supernova + swirling stardust
    const burstCount = isDiscovery ? 44 : 30

    for (let i = 0; i < burstCount; i++) {
      const angle = (Math.PI * 2 * i) / burstCount + randomRange(-0.14, 0.14)
      const speed = randomRange(90, isDiscovery ? 300 : 230)
      const isStar = i % 2 === 0

      this.spawnParticle({
        layer: 'add',
        frame: isStar ? 'star' : 'orb',
        x: x + Math.cos(angle) * 16,
        y: y + Math.sin(angle) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 25,
        gravity: 110,
        drag: 0.94,
        life: randomRange(0.65, 1.15),
        startScale: isStar ? randomRange(0.28, 0.48) : randomRange(0.22, 0.38),
        endScale: 0.02,
        alpha: 0.98,
        tint: i % 3 === 0 ? primaryTint : secondaryTint,
        rotation: randomRange(0, Math.PI * 2),
        vr: randomRange(-4.2, 4.2),
      })
    }

    this.wake()
  }

  public alchemyReject(payload: VfxPoint): void {
    if (!this.ready())
      return

    const { x, y } = payload

    this.spawnRing({
      x,
      y,
      tint: 0xD94336,
      startScale: 0.25,
      endScale: 0.95,
      life: 0.46,
      peakAlpha: 0.65,
      spin: -0.6,
    })

    this.inkMist({
      x,
      y,
      radius: 46,
      tone: 'crimson',
    })

    if (!this.prefersReducedMotion) {
      for (let i = 0; i < 14; i++) {
        const angle = randomRange(0, Math.PI * 2)
        const speed = randomRange(50, 145)

        this.spawnParticle({
          layer: 'add',
          frame: 'orb',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 15,
          gravity: 130,
          drag: 0.92,
          life: randomRange(0.4, 0.7),
          startScale: randomRange(0.18, 0.3),
          endScale: 0.03,
          alpha: 0.85,
          tint: i % 2 === 0 ? 0xE64B3C : 0xFF9F5A,
        })
      }
    }

    this.wake()
  }

  public shopSale(payload: ShopSalePayload): void {
    if (!this.ready())
      return

    const {
      x,
      y,
      copper,
      reputation,
      verdict,
      target,
    } = payload
    const isPerfect = verdict === 'perfect'

    this.spawnRing({
      x,
      y,
      tint: isPerfect ? 0xFFD86B : 0xF2B84B,
      startScale: 0.16,
      endScale: isPerfect ? 1.45 : 1.05,
      life: 0.64,
      peakAlpha: 0.82,
      spin: 0.75,
    })

    if (isPerfect) {
      this.spawnSeal({
        x: x + 68,
        y: y - 16,
        scale: 0.48,
        life: 1.3,
        delay: 0.08,
        rotation: -0.16,
      })
    }

    const rewardCaption = reputation > 0 ? `+${reputation} Дао` : 'Сделка заключена'
    this.spawnBanner({
      x,
      y: y - 18,
      glyph: `+${copper} 铜`,
      caption: isPerfect ? `Превосходный дар! · ${rewardCaption}` : rewardCaption,
      glyphColor: 0xFFE694,
      strokeColor: 0x422108,
      captionColor: isPerfect ? 0xFFF2C2 : 0xF5D28A,
      life: 1.35,
      rise: 58,
      peakScale: isPerfect ? 1.08 : 0.95,
      glyphFontSize: 34,
    })

    if (this.prefersReducedMotion) {
      this.wake()

      return
    }

    // Spinning ancient copper coins arcing straight into the top-left Copper HUD
    const coinCount = isPerfect ? 14 : Math.min(10, Math.max(5, Math.round(copper / 6)))

    for (let i = 0; i < coinCount; i++) {
      if (target) {
        this.spawnParticle({
          layer: 'normal',
          frame: 'coin',
          x: x + randomRange(-24, 24),
          y: y + randomRange(-12, 12),
          life: randomRange(0.58, 0.86),
          delay: i * 0.035,
          startScale: randomRange(0.32, 0.44),
          endScale: 0.24,
          alpha: 1,
          tint: 0xFFFFFF,
          vr: randomRange(-6, 6),
          flipFreq: randomRange(9, 15),
          target,
          arcBend: randomRange(-130, -55),
          arrivePulseColor: i === 0 || i === coinCount - 1 ? 0xFFD66B : null,
        })
      }
      else {
        const angle = randomRange(-Math.PI * 0.85, -Math.PI * 0.15)
        const speed = randomRange(130, 260)

        this.spawnParticle({
          layer: 'normal',
          frame: 'coin',
          x: x + randomRange(-16, 16),
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 420,
          drag: 0.98,
          life: randomRange(0.65, 0.95),
          delay: i * 0.025,
          startScale: randomRange(0.34, 0.44),
          endScale: 0.24,
          alpha: 1,
          tint: 0xFFFFFF,
          vr: randomRange(-7, 7),
          flipFreq: randomRange(10, 16),
        })
      }
    }

    // Extra golden stars on perfect or accepted sale
    const sparkCount = isPerfect ? 26 : 12

    for (let i = 0; i < sparkCount; i++) {
      const angle = randomRange(0, Math.PI * 2)
      const speed = randomRange(60, isPerfect ? 220 : 140)

      this.spawnParticle({
        layer: 'add',
        frame: i % 2 === 0 ? 'star' : 'orb',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        gravity: 90,
        drag: 0.93,
        life: randomRange(0.45, 0.82),
        startScale: randomRange(0.2, 0.38),
        endScale: 0.02,
        alpha: 0.95,
        tint: isPerfect && i % 4 === 0 ? 0xFF7B54 : 0xFFD46B,
        vr: randomRange(-4, 4),
      })
    }

    this.wake()
  }

  public shopPurchase(payload: ShopPurchasePayload): void {
    if (!this.ready())
      return

    const { x, y, label } = payload

    this.spawnRing({
      x,
      y,
      tint: 0x5AD6A0,
      startScale: 0.12,
      endScale: 0.9,
      life: 0.52,
      peakAlpha: 0.78,
      spin: 0.85,
    })

    if (label) {
      this.spawnBanner({
        x,
        y: y - 14,
        glyph: label,
        caption: 'Покупка оформлена',
        glyphColor: 0xD2FFE8,
        strokeColor: 0x103826,
        captionColor: 0xA8F0CE,
        life: 1.05,
        rise: 40,
        peakScale: 0.92,
        glyphFontSize: 26,
      })
    }

    if (!this.prefersReducedMotion) {
      for (let i = 0; i < 16; i++) {
        const angle = randomRange(0, Math.PI * 2)
        const speed = randomRange(55, 165)

        this.spawnParticle({
          layer: 'add',
          frame: i % 2 === 0 ? 'star' : 'orb',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 22,
          gravity: 65,
          drag: 0.92,
          life: randomRange(0.42, 0.72),
          startScale: randomRange(0.18, 0.34),
          endScale: 0.02,
          alpha: 0.9,
          tint: i % 3 === 0 ? 0xF5C969 : 0x5AD6A0,
          vr: randomRange(-3.5, 3.5),
        })
      }
    }

    this.wake()
  }

  public scrollMastery(payload: ScrollMasteryPayload): void {
    if (!this.ready())
      return

    const { x, y, char, label } = payload

    this.spawnRing({
      x,
      y,
      tint: 0xFFD97D,
      startScale: 0.2,
      endScale: 2.0,
      life: 0.95,
      peakAlpha: 0.9,
      spin: 0.55,
    })

    this.spawnRing({
      x,
      y,
      tint: 0xFF7B54,
      startScale: 0.14,
      endScale: 1.55,
      life: 0.82,
      delay: 0.14,
      peakAlpha: 0.72,
      spin: -0.65,
    })

    this.spawnSeal({
      x: x + 76,
      y: y + 48,
      scale: 0.54,
      life: 1.55,
      delay: 0.16,
      rotation: -0.1,
    })

    this.spawnBanner({
      x,
      y: y - 12,
      glyph: char,
      caption: label ?? 'Свиток постигнут!',
      glyphColor: 0xFFF4D1,
      strokeColor: 0x3D1E08,
      captionColor: 0xFFD97D,
      life: 1.75,
      rise: 66,
      peakScale: 1.25,
    })

    if (!this.prefersReducedMotion) {
      for (let i = 0; i < 40; i++) {
        const angle = (Math.PI * 2 * i) / 40 + randomRange(-0.1, 0.1)
        const speed = randomRange(85, 280)

        this.spawnParticle({
          layer: 'add',
          frame: i % 2 === 0 ? 'star' : 'orb',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          gravity: 70,
          drag: 0.94,
          life: randomRange(0.75, 1.3),
          startScale: randomRange(0.26, 0.48),
          endScale: 0.02,
          alpha: 0.96,
          tint: i % 4 === 0 ? 0xFF835B : 0xFBD26B,
          vr: randomRange(-4, 4),
        })
      }
    }

    this.wake()
  }

  public dragTrail(payload: DragTrailPayload): void {
    if (!this.ready() || this.prefersReducedMotion)
      return

    const now = performance.now()
    const minInterval = payload.boosted ? 24 : 36

    if (now - this.lastDragTrailTime < minInterval)
      return

    this.lastDragTrailTime = now

    const tone = DRAG_TONE_CONFIG[payload.tone ?? 'gold']
    const count = payload.boosted ? 2 : 1

    for (let i = 0; i < count; i++) {
      const useStar = payload.boosted && i === 0 && Math.random() < 0.45
      const tint = tone.colors[Math.floor(Math.random() * tone.colors.length)]

      this.spawnParticle({
        layer: 'add',
        frame: useStar ? 'star' : 'orb',
        x: payload.x + randomRange(-24, 24),
        y: payload.y + randomRange(-24, 24),
        vx: randomRange(-22, 22),
        vy: randomRange(10, 34),
        gravity: -8,
        drag: 0.94,
        life: randomRange(0.36, 0.58),
        startScale: useStar ? randomRange(0.18, 0.28) : randomRange(0.15, 0.24),
        endScale: 0.02,
        alpha: payload.boosted ? 0.82 : 0.65,
        tint,
        vr: useStar ? randomRange(-2.5, 2.5) : 0,
      })
    }

    this.wake()
  }

  public dragBurst(payload: DragBurstPayload): void {
    if (!this.ready())
      return

    const tone = DRAG_TONE_CONFIG[payload.tone ?? 'gold']

    if (payload.outcome === 'place') {
      this.alchemyPlace({
        x: payload.x,
        y: payload.y,
        tone: tone.placeTone,
        scale: 0.78,
      })

      return
    }

    this.spawnRing({
      x: payload.x,
      y: payload.y,
      tint: tone.ring,
      startScale: 0.12,
      endScale: 0.76,
      life: 0.44,
      peakAlpha: 0.68,
      spin: 0.85,
    })

    if (payload.char) {
      this.spawnBanner({
        x: payload.x,
        y: payload.y - 6,
        glyph: payload.char,
        glyphColor: tone.glyph,
        strokeColor: tone.stroke,
        captionColor: tone.glyph,
        life: 0.62,
        rise: 28,
        peakScale: 0.82,
        glyphFontSize: 30,
      })
    }

    if (!this.prefersReducedMotion) {
      for (let i = 0; i < 18; i++) {
        const angle = randomRange(0, Math.PI * 2)
        const speed = randomRange(55, 165)
        const tint = tone.colors[i % tone.colors.length]
        const isStar = i % 4 === 0

        this.spawnParticle({
          layer: 'add',
          frame: isStar ? 'star' : 'orb',
          x: payload.x,
          y: payload.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 12,
          gravity: 110,
          drag: 0.92,
          life: randomRange(0.35, 0.62),
          startScale: isStar ? randomRange(0.2, 0.3) : randomRange(0.16, 0.26),
          endScale: 0.02,
          alpha: 0.88,
          tint,
          vr: isStar ? randomRange(-3, 3) : 0,
        })
      }
    }

    this.wake()
  }

  // ─────────────────────────────────────────────────────────────
  // Internal Pooling & Render Loop
  // ─────────────────────────────────────────────────────────────

  private ready(): boolean {
    return Boolean(this.app && this.atlas && !this.isDestroyed && !this.isHidden)
  }

  private handleVisibilityChange(): void {
    this.isHidden = document.hidden

    if (!this.app)
      return

    if (this.isHidden && this.isRunning) {
      this.app.stop()
      this.isRunning = false
    }
    else if (!this.isHidden && this.hasActiveEffects()) {
      this.wake()
    }
  }

  private hasActiveEffects(): boolean {
    return this.activeNormal.length > 0
      || this.activeAdditive.length > 0
      || this.activeRings.length > 0
      || this.activeSeals.length > 0
      || this.activeBanners.length > 0
  }

  private wake(): void {
    if (!this.app || this.isRunning || this.isHidden)
      return

    this.isRunning = true
    this.app.start()
  }

  private spawnParticle(options: SpawnParticleOptions): void {
    if (!this.atlas || !this.normalContainer || !this.additiveContainer)
      return

    const list = options.layer === 'add' ? this.activeAdditive : this.activeNormal
    const container = options.layer === 'add' ? this.additiveContainer : this.normalContainer

    if (list.length >= MAX_PARTICLES_PER_LAYER)
      return

    const texture = options.frame === 'ink'
      ? this.atlas.inkDrop
      : options.frame === 'star'
        ? this.atlas.qiStar
        : options.frame === 'coin'
          ? this.atlas.copperCoin
          : this.atlas.glowOrb

    const particle = this.particlePool.pop() ?? new Particle({
      texture,
      anchorX: 0.5,
      anchorY: 0.5,
    })

    const delay = options.delay ?? 0
    particle.texture = texture
    particle.anchorX = 0.5
    particle.anchorY = 0.5
    particle.x = options.x
    particle.y = options.y
    particle.scaleX = delay > 0 ? 0 : options.startScale
    particle.scaleY = delay > 0 ? 0 : options.startScale
    particle.rotation = options.rotation ?? 0
    particle.tint = options.tint ?? 0xFFFFFF
    particle.alpha = delay > 0 ? 0 : (options.alpha ?? 1)

    const isHoming = Boolean(options.target)
    const targetX = options.target?.x ?? options.x
    const targetY = options.target?.y ?? options.y
    const midX = (options.x + targetX) * 0.5
    const midY = (options.y + targetY) * 0.5 + (options.arcBend ?? -70)

    list.push({
      particle,
      mode: isHoming ? 'homing' : 'physics',
      age: 0,
      life: options.life,
      delay,
      vx: options.vx ?? 0,
      vy: options.vy ?? 0,
      gravity: options.gravity ?? 0,
      drag: options.drag ?? 0.96,
      vr: options.vr ?? 0,
      startScale: options.startScale,
      endScale: options.endScale,
      peakAlpha: options.alpha ?? 1,
      flipFreq: options.flipFreq ?? 0,
      startX: options.x,
      startY: options.y,
      ctrlX: midX,
      ctrlY: midY,
      targetX,
      targetY,
      arrivePulseColor: options.arrivePulseColor ?? null,
    })

    container.particleChildren.push(particle)

    if (options.layer === 'add')
      this.additiveDirty = true
    else
      this.normalDirty = true
  }

  private spawnRing(options: {
    x: number
    y: number
    tint: number
    startScale: number
    endScale: number
    life: number
    delay?: number
    peakAlpha?: number
    spin?: number
  }): void {
    if (!this.atlas || !this.ringLayer)
      return

    let sprite = this.ringPool.pop()

    if (!sprite) {
      sprite = new Sprite(this.atlas.shockwaveRing)
      sprite.anchor.set(0.5)
      this.ringLayer.addChild(sprite)
    }

    const delay = options.delay ?? 0
    sprite.position.set(options.x, options.y)
    sprite.tint = options.tint
    sprite.scale.set(options.startScale)
    sprite.rotation = randomRange(0, Math.PI * 2)
    sprite.alpha = delay > 0 ? 0 : (options.peakAlpha ?? 0.8)
    sprite.visible = delay <= 0

    this.activeRings.push({
      sprite,
      age: 0,
      life: options.life,
      delay,
      startScale: options.startScale,
      endScale: options.endScale,
      peakAlpha: options.peakAlpha ?? 0.8,
      spin: options.spin ?? 0.5,
    })
  }

  private spawnSeal(options: {
    x: number
    y: number
    scale: number
    life: number
    delay?: number
    rotation?: number
  }): void {
    if (!this.atlas || !this.sealLayer)
      return

    let sprite = this.sealPool.pop()

    if (!sprite) {
      sprite = new Sprite(this.atlas.cinnabarSeal)
      sprite.anchor.set(0.5)
      this.sealLayer.addChild(sprite)
    }

    const delay = options.delay ?? 0
    sprite.position.set(options.x, options.y)
    sprite.rotation = options.rotation ?? -0.14
    sprite.scale.set(options.scale * 2.1)
    sprite.alpha = 0
    sprite.visible = delay <= 0

    this.activeSeals.push({
      sprite,
      age: 0,
      life: options.life,
      delay,
      targetScale: options.scale,
      baseRotation: options.rotation ?? -0.14,
    })
  }

  private spawnBanner(options: {
    x: number
    y: number
    glyph: string
    caption?: string
    glyphColor: number
    strokeColor: number
    captionColor: number
    life: number
    delay?: number
    rise: number
    peakScale: number
    glyphFontSize?: number
  }): void {
    if (!this.textLayer)
      return

    let node = this.bannerPool.pop()

    if (!node) {
      const root = new Container()
      const glyph = new Text({
        text: '',
        style: {
          fontFamily: '"Maple Mono CN", serif',
          fontSize: 56,
          fontWeight: '700',
          fill: 0xFFF3CE,
          stroke: { color: 0x3D1F0A, width: 6, join: 'round' },
          dropShadow: {
            color: 0x1A0B02,
            blur: 10,
            distance: 3,
            alpha: 0.75,
          },
        },
      })
      glyph.anchor.set(0.5)

      const caption = new Text({
        text: '',
        style: {
          fontFamily: '"Maple Mono CN", sans-serif',
          fontSize: 13,
          fontWeight: '700',
          fill: 0xF8D589,
          stroke: { color: 0x1A0E06, width: 4, join: 'round' },
          letterSpacing: 0.6,
        },
      })
      caption.anchor.set(0.5)
      caption.y = 38

      root.addChild(glyph, caption)
      this.textLayer.addChild(root)
      node = { root, glyph, caption }
    }

    const fontSize = options.glyphFontSize ?? 56

    if (node.glyph.style.fontSize !== fontSize)
      node.glyph.style.fontSize = fontSize

    node.glyph.style.fill = options.glyphColor
    node.glyph.style.stroke = { color: options.strokeColor, width: 6, join: 'round' }

    if (node.glyph.text !== options.glyph)
      node.glyph.text = options.glyph

    node.caption.style.fill = options.captionColor
    node.caption.y = Math.round(fontSize * 0.66)
    node.caption.visible = Boolean(options.caption)

    if (options.caption && node.caption.text !== options.caption)
      node.caption.text = options.caption

    const delay = options.delay ?? 0
    node.root.position.set(options.x, options.y)
    node.root.scale.set(0.55)
    node.root.alpha = 0
    node.root.visible = delay <= 0

    this.activeBanners.push({
      node,
      age: 0,
      life: options.life,
      delay,
      startY: options.y,
      rise: options.rise,
      peakScale: options.peakScale,
    })
  }

  private tick(ticker: Ticker): void {
    const dt = Math.min(ticker.deltaMS / 1000, 0.05)

    this.updateParticleLayer(
      this.activeNormal,
      this.normalContainer,
      dt,
      false,
    )
    this.updateParticleLayer(
      this.activeAdditive,
      this.additiveContainer,
      dt,
      true,
    )
    this.updateRings(dt)
    this.updateSeals(dt)
    this.updateBanners(dt)

    if (this.normalDirty && this.normalContainer) {
      this.normalContainer.update()
      this.normalDirty = false
    }

    if (this.additiveDirty && this.additiveContainer) {
      this.additiveContainer.update()
      this.additiveDirty = false
    }

    // Auto-sleep when every effect has completed (0% CPU/GPU usage at idle!)
    if (!this.hasActiveEffects() && this.app && this.isRunning) {
      this.app.render()
      this.app.stop()
      this.isRunning = false
    }
  }

  private updateParticleLayer(
    list: SimParticle[],
    container: ParticleContainer | null,
    dt: number,
    isAdditive: boolean,
  ): void {
    if (!container || list.length === 0)
      return

    const frameScale = dt * 60

    for (let i = list.length - 1; i >= 0; i--) {
      const sim = list[i]

      if (sim.delay > 0) {
        sim.delay -= dt

        if (sim.delay > 0)
          continue

        sim.particle.alpha = sim.peakAlpha
        sim.particle.scaleX = sim.startScale
        sim.particle.scaleY = sim.startScale
      }

      sim.age += dt
      const t = sim.age / sim.life

      if (t >= 1) {
        if (sim.mode === 'homing' && sim.arrivePulseColor !== null) {
          this.spawnRing({
            x: sim.targetX,
            y: sim.targetY,
            tint: sim.arrivePulseColor,
            startScale: 0.08,
            endScale: 0.42,
            life: 0.34,
            peakAlpha: 0.72,
            spin: 1.1,
          })
        }

        const lastIdx = list.length - 1
        const deadParticle = sim.particle

        if (i !== lastIdx) {
          list[i] = list[lastIdx]
          container.particleChildren[i] = container.particleChildren[lastIdx]
        }

        list.pop()
        container.particleChildren.pop()
        this.particlePool.push(deadParticle)

        if (isAdditive)
          this.additiveDirty = true
        else
          this.normalDirty = true

        continue
      }

      const p = sim.particle

      if (sim.mode === 'homing') {
        const u = easeInOutQuad(t)
        const inv = 1 - u
        p.x = inv * inv * sim.startX + 2 * inv * u * sim.ctrlX + u * u * sim.targetX
        p.y = inv * inv * sim.startY + 2 * inv * u * sim.ctrlY + u * u * sim.targetY
        p.alpha = t > 0.82 ? sim.peakAlpha * (1 - (t - 0.82) / 0.18) : sim.peakAlpha
      }
      else {
        const dragStep = sim.drag ** frameScale
        sim.vx *= dragStep
        sim.vy = sim.vy * dragStep + sim.gravity * dt
        p.x += sim.vx * dt
        p.y += sim.vy * dt
        p.alpha = sim.peakAlpha * (1 - t * t)
      }

      const currentScale = sim.startScale + (sim.endScale - sim.startScale) * t

      if (sim.flipFreq > 0) {
        p.scaleX = currentScale * Math.max(0.24, Math.abs(Math.cos(sim.age * sim.flipFreq)))
        p.scaleY = currentScale
      }
      else {
        p.scaleX = currentScale
        p.scaleY = currentScale
      }

      p.rotation += sim.vr * dt
    }
  }

  private updateRings(dt: number): void {
    for (let i = this.activeRings.length - 1; i >= 0; i--) {
      const ring = this.activeRings[i]

      if (ring.delay > 0) {
        ring.delay -= dt

        if (ring.delay > 0)
          continue

        ring.sprite.visible = true
      }

      ring.age += dt
      const t = ring.age / ring.life

      if (t >= 1) {
        ring.sprite.visible = false
        this.ringPool.push(ring.sprite)
        this.activeRings.splice(i, 1)

        continue
      }

      const eased = easeOutCubic(t)
      const scale = ring.startScale + (ring.endScale - ring.startScale) * eased
      ring.sprite.scale.set(scale)
      ring.sprite.rotation += ring.spin * dt
      ring.sprite.alpha = ring.peakAlpha * ((1 - t) ** 1.45)
    }
  }

  private updateSeals(dt: number): void {
    for (let i = this.activeSeals.length - 1; i >= 0; i--) {
      const seal = this.activeSeals[i]

      if (seal.delay > 0) {
        seal.delay -= dt

        if (seal.delay > 0)
          continue

        seal.sprite.visible = true
      }

      seal.age += dt
      const t = seal.age / seal.life

      if (t >= 1) {
        seal.sprite.visible = false
        this.sealPool.push(seal.sprite)
        this.activeSeals.splice(i, 1)

        continue
      }

      if (t < 0.18) {
        // Punchy stamp slam onto the rice paper
        const slamT = clamp01(t / 0.18)
        const scale = seal.targetScale * (2.1 - 1.1 * easeOutBack(slamT))
        seal.sprite.scale.set(scale)
        seal.sprite.alpha = clamp01(slamT * 1.4)
      }
      else if (t < 0.72) {
        seal.sprite.scale.set(seal.targetScale)
        seal.sprite.alpha = 0.96
      }
      else {
        const fadeT = clamp01((t - 0.72) / 0.28)
        seal.sprite.scale.set(seal.targetScale * (1 + fadeT * 0.08))
        seal.sprite.alpha = 0.96 * (1 - fadeT)
      }

      seal.sprite.rotation = seal.baseRotation
    }
  }

  private updateBanners(dt: number): void {
    for (let i = this.activeBanners.length - 1; i >= 0; i--) {
      const banner = this.activeBanners[i]

      if (banner.delay > 0) {
        banner.delay -= dt

        if (banner.delay > 0)
          continue

        banner.node.root.visible = true
      }

      banner.age += dt
      const t = banner.age / banner.life

      if (t >= 1) {
        banner.node.root.visible = false
        this.bannerPool.push(banner.node)
        this.activeBanners.splice(i, 1)

        continue
      }

      const riseT = easeOutCubic(t)
      banner.node.root.y = banner.startY - banner.rise * riseT

      if (t < 0.2) {
        const popT = clamp01(t / 0.2)
        banner.node.root.scale.set(0.55 + (banner.peakScale - 0.55) * easeOutBack(popT))
        banner.node.root.alpha = clamp01(popT * 1.5)
      }
      else if (t < 0.68) {
        banner.node.root.scale.set(banner.peakScale)
        banner.node.root.alpha = 1
      }
      else {
        const fadeT = clamp01((t - 0.68) / 0.32)
        banner.node.root.scale.set(banner.peakScale * (1 + fadeT * 0.08))
        banner.node.root.alpha = 1 - fadeT
      }
    }
  }
}
