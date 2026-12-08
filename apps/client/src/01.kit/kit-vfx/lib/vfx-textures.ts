import { Rectangle, Texture, TextureSource } from 'pixi.js'

export interface VfxTextureAtlas {
  atlasSource: TextureSource
  glowOrb: Texture
  inkDrop: Texture
  qiStar: Texture
  copperCoin: Texture
  shockwaveRing: Texture
  cinnabarSeal: Texture
  destroy: () => void
}

/**
 * Generates a single 256×64 RGBA texture atlas (4 frames of 64×64) so every
 * particle inside a PixiJS v8 ParticleContainer shares ONE TextureSource and
 * renders in a single GPU draw call, plus two reusable sprite textures
 * (calligraphic shockwave ring & traditional Chinese cinnabar chop seal).
 */
export function createVfxTextureAtlas(): VfxTextureAtlas {
  const atlasCanvas = document.createElement('canvas')
  atlasCanvas.width = 256
  atlasCanvas.height = 64
  const ctx = atlasCanvas.getContext('2d')

  if (ctx) {
    // Frame 0 (0..64): Soft radial Qi glow orb
    const orbGrad = ctx.createRadialGradient(
      32,
      32,
      1,
      32,
      32,
      30,
    )
    orbGrad.addColorStop(0, 'rgba(255, 255, 255, 1)')
    orbGrad.addColorStop(0.28, 'rgba(255, 248, 224, 0.9)')
    orbGrad.addColorStop(0.62, 'rgba(255, 225, 165, 0.32)')
    orbGrad.addColorStop(1, 'rgba(255, 215, 130, 0)')
    ctx.fillStyle = orbGrad
    ctx.fillRect(
      0,
      0,
      64,
      64,
    )

    // Frame 1 (64..128): Organic wet ink droplet with tapered tail
    ctx.save()
    ctx.translate(96, 32)
    const inkGrad = ctx.createRadialGradient(
      -2,
      -2,
      2,
      0,
      0,
      24,
    )
    inkGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)')
    inkGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.85)')
    inkGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = inkGrad
    ctx.beginPath()
    ctx.moveTo(0, -24)
    ctx.bezierCurveTo(
      14,
      -10,
      20,
      6,
      12,
      18,
    )
    ctx.bezierCurveTo(
      4,
      25,
      -8,
      24,
      -14,
      16,
    )
    ctx.bezierCurveTo(
      -20,
      4,
      -12,
      -10,
      0,
      -24,
    )
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Frame 2 (128..192): Crisp 4-point Dao diamond star with core halo
    ctx.save()
    ctx.translate(160, 32)
    const starHalo = ctx.createRadialGradient(
      0,
      0,
      1,
      0,
      0,
      26,
    )
    starHalo.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
    starHalo.addColorStop(0.35, 'rgba(255, 255, 255, 0.32)')
    starHalo.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = starHalo
    ctx.beginPath()
    ctx.arc(
      0,
      0,
      26,
      0,
      Math.PI * 2,
    )
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(0, -28)
    ctx.quadraticCurveTo(
      3,
      -3,
      28,
      0,
    )
    ctx.quadraticCurveTo(
      3,
      3,
      0,
      28,
    )
    ctx.quadraticCurveTo(
      -3,
      3,
      -28,
      0,
    )
    ctx.quadraticCurveTo(
      -3,
      -3,
      0,
      -28,
    )
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Frame 3 (192..256): Traditional ancient Chinese copper coin (square center hole)
    ctx.save()
    ctx.translate(224, 32)
    const coinGrad = ctx.createLinearGradient(
      -22,
      -22,
      22,
      22,
    )
    coinGrad.addColorStop(0, '#fff2b0')
    coinGrad.addColorStop(0.45, '#f2b844')
    coinGrad.addColorStop(1, '#b8721b')

    ctx.beginPath()
    ctx.arc(
      0,
      0,
      23,
      0,
      Math.PI * 2,
    )
    ctx.fillStyle = coinGrad
    ctx.fill()
    ctx.lineWidth = 3.5
    ctx.strokeStyle = '#fff6cf'
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(
      0,
      0,
      17,
      0,
      Math.PI * 2,
    )
    ctx.lineWidth = 1.6
    ctx.strokeStyle = 'rgba(122, 68, 12, 0.55)'
    ctx.stroke()

    // Cut square center hole
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillRect(
      -6.5,
      -6.5,
      13,
      13,
    )
    ctx.globalCompositeOperation = 'source-over'
    ctx.lineWidth = 2
    ctx.strokeStyle = '#8f5212'
    ctx.strokeRect(
      -6.5,
      -6.5,
      13,
      13,
    )
    ctx.restore()
  }

  const atlasSource = new TextureSource({
    resource: atlasCanvas,
    autoGenerateMipmaps: false,
  })

  const glowOrb = new Texture({
    source: atlasSource,
    frame: new Rectangle(
      0,
      0,
      64,
      64,
    ),
  })
  const inkDrop = new Texture({
    source: atlasSource,
    frame: new Rectangle(
      64,
      0,
      64,
      64,
    ),
  })
  const qiStar = new Texture({
    source: atlasSource,
    frame: new Rectangle(
      128,
      0,
      64,
      64,
    ),
  })
  const copperCoin = new Texture({
    source: atlasSource,
    frame: new Rectangle(
      192,
      0,
      64,
      64,
    ),
  })

  // Dedicated shockwave ring texture (256×256)
  const ringCanvas = document.createElement('canvas')
  ringCanvas.width = 256
  ringCanvas.height = 256
  const rctx = ringCanvas.getContext('2d')

  if (rctx) {
    rctx.translate(128, 128)
    const ringGlow = rctx.createRadialGradient(
      0,
      0,
      82,
      0,
      0,
      122,
    )
    ringGlow.addColorStop(0, 'rgba(255, 255, 255, 0)')
    ringGlow.addColorStop(0.55, 'rgba(255, 255, 255, 0.25)')
    ringGlow.addColorStop(0.75, 'rgba(255, 255, 255, 0.92)')
    ringGlow.addColorStop(0.88, 'rgba(255, 255, 255, 0.22)')
    ringGlow.addColorStop(1, 'rgba(255, 255, 255, 0)')
    rctx.fillStyle = ringGlow
    rctx.beginPath()
    rctx.arc(
      0,
      0,
      122,
      0,
      Math.PI * 2,
    )
    rctx.fill()

    // Crisp inner hairline circle
    rctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    rctx.lineWidth = 2.5
    rctx.beginPath()
    rctx.arc(
      0,
      0,
      102,
      0,
      Math.PI * 2,
    )
    rctx.stroke()

    // Decorative dashed calligraphy compass ring
    rctx.setLineDash([12, 10])
    rctx.strokeStyle = 'rgba(255, 255, 255, 0.48)'
    rctx.lineWidth = 1.6
    rctx.beginPath()
    rctx.arc(
      0,
      0,
      90,
      0,
      Math.PI * 2,
    )
    rctx.stroke()
  }

  const shockwaveRing = Texture.from(ringCanvas)

  // Dedicated carved Chinese Cinnabar Chop Seal texture (128×128)
  const sealCanvas = document.createElement('canvas')
  sealCanvas.width = 128
  sealCanvas.height = 128
  const sctx = sealCanvas.getContext('2d')

  if (sctx) {
    // Rounded square cinnabar stamp body with subtle carved-stone edge variation
    sctx.fillStyle = '#c43123'
    sctx.beginPath()
    sctx.roundRect(
      10,
      10,
      108,
      108,
      16,
    )
    sctx.fill()

    // Outer highlight & inner carved border
    sctx.strokeStyle = '#ffdfba'
    sctx.lineWidth = 3
    sctx.beginPath()
    sctx.roundRect(
      17,
      17,
      94,
      94,
      10,
    )
    sctx.stroke()

    sctx.strokeStyle = 'rgba(255, 223, 186, 0.5)'
    sctx.lineWidth = 1.5
    sctx.beginPath()
    sctx.roundRect(
      23,
      23,
      82,
      82,
      6,
    )
    sctx.stroke()

    // Carved seal glyph 「印」
    sctx.fillStyle = '#fff1d6'
    sctx.font = '700 54px "Maple Mono CN", serif'
    sctx.textAlign = 'center'
    sctx.textBaseline = 'middle'
    sctx.fillText('印', 64, 67)
  }

  const cinnabarSeal = Texture.from(sealCanvas)

  return {
    atlasSource,
    glowOrb,
    inkDrop,
    qiStar,
    copperCoin,
    shockwaveRing,
    cinnabarSeal,
    destroy() {
      glowOrb.destroy(false)
      inkDrop.destroy(false)
      qiStar.destroy(false)
      copperCoin.destroy(false)
      atlasSource.destroy()
      shockwaveRing.destroy(true)
      cinnabarSeal.destroy(true)
    },
  }
}
