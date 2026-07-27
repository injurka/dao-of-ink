<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { BurstEvent } from '../../lib/use-scroll-drag'

interface CanvasParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  decay: number
  rotation: number
  vRot: number
  isGlyphFragment: boolean
  char: string
}

const props = defineProps<{
  isDragging: boolean
  dragChar: CharacterData | null
  dragPos: { x: number, y: number }
  dragRotation: number
  dragTiltX: number
  dragTiltY: number
  dragScale: number
  burstEvent: BurstEvent | null
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let particles: CanvasParticle[] = []
let animId: number | null = null
let glowSprite: HTMLCanvasElement | null = null

watch(() => props.burstEvent, (newEvent) => {
  if (newEvent) {
    spawnInkBurst(newEvent.x, newEvent.y, newEvent.char)
  }
})

onUnmounted(() => {
  if (animId) {
    cancelAnimationFrame(animId)
    animId = null
  }
})

// Pre-render glowing radial particle texture sprite once to bypass expensive shadowBlur
function getGlowSprite() {
  if (glowSprite)
    return glowSprite
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createRadialGradient(
      32,
      32,
      0,
      32,
      32,
      32,
    )
    grad.addColorStop(0, 'rgba(255, 245, 210, 1)')
    grad.addColorStop(0.35, 'rgba(251, 191, 36, 0.85)')
    grad.addColorStop(0.7, 'rgba(245, 158, 11, 0.35)')
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(
      0,
      0,
      64,
      64,
    )
  }
  glowSprite = canvas
  return glowSprite
}
function spawnInkBurst(originX: number, originY: number, char: string) {
  const canvas = canvasRef.value
  if (!canvas)
    return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = window.innerWidth * dpr
  canvas.height = window.innerHeight * dpr

  const count = 50 // Ultra dense 50 particles
  const newParticles: CanvasParticle[] = []

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = (2 + Math.random() * 12) * dpr
    newParticles.push({
      x: originX * dpr,
      y: originY * dpr,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: (4 + Math.random() * 9) * dpr,
      alpha: 1,
      decay: 0.018 + Math.random() * 0.022,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.4,
      isGlyphFragment: Math.random() > 0.75,
      char,
    })
  }

  particles = particles.concat(newParticles)

  if (!animId) {
    renderCanvas()
  }
}
function renderCanvas() {
  const canvas = canvasRef.value
  if (!canvas)
    return
  const ctx = canvas.getContext('2d')
  if (!ctx)
    return

  const sprite = getGlowSprite()

  ctx.clearRect(
    0,
    0,
    canvas.width,
    canvas.height,
  )
  // Enable hardware-accelerated additive blending for zero-lag glow!
  ctx.globalCompositeOperation = 'lighter'

  particles = particles.filter(p => p.alpha > 0.01 && p.size > 0.2)

  if (particles.length === 0) {
    if (animId) {
      cancelAnimationFrame(animId)
      animId = null
    }
    return
  }

  for (const p of particles) {
    // Air friction & Gravity update
    p.x += p.vx
    p.y += p.vy
    p.vx *= 0.925
    p.vy *= 0.925
    p.vy += 0.22
    p.alpha -= p.decay
    p.size *= 0.965
    p.rotation += p.vRot

    ctx.save()
    ctx.globalAlpha = Math.max(0, p.alpha)
    ctx.translate(p.x, p.y)
    ctx.rotate(p.rotation)

    if (p.isGlyphFragment && p.char) {
      // Hardware accelerated text fragment
      ctx.font = `bold ${Math.max(14, p.size * 2.6)}px sans-serif`
      ctx.fillStyle = '#fbbf24'
      ctx.fillText(p.char, -p.size, p.size)
    }
    else {
      // GPU Blitted Sprite particle
      const renderSize = p.size * 2.8
      ctx.drawImage(
        sprite,
        -renderSize / 2,
        -renderSize / 2,
        renderSize,
        renderSize,
      )
    }

    ctx.restore()
  }

  animId = requestAnimationFrame(renderCanvas)
}
</script>

<template>
  <Teleport to="body">
    <!-- Floating Aggressive 3D Drag Card with Physics & Inertia Sway -->
    <div
      v-if="isDragging && dragChar"
      class="fixed pointer-events-none z-50 flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-slate-900/95 border-2 border-amber-400 text-amber-200 shadow-[0_25px_60px_rgba(245,158,11,0.7)] backdrop-blur-md transition-transform duration-75 ease-out select-none"
      :style="{
        left: `${dragPos.x}px`,
        top: `${dragPos.y}px`,
        transform: `translate(-50%, -50%) perspective(500px) rotateX(${dragTiltY}deg) rotateY(${dragTiltX}deg) rotateZ(${dragRotation}deg) scale(${dragScale})`,
      }"
    >
      <!-- Mystical Intense Glow & Rice Paper Texture -->
      <div class="absolute inset-0 bg-gradient-to-br from-amber-400/30 via-transparent to-amber-950/70 rounded-2xl pointer-events-none" />
      <div class="absolute inset-0 bg-amber-500/20 blur-md rounded-2xl animate-pulse pointer-events-none" />
      <span class="text-3xl font-medium relative z-10 text-amber-300 drop-shadow-[0_0_14px_rgba(251,191,36,0.95)] leading-none mb-0.5 pointer-events-none">
        {{ dragChar.char }}
      </span>
      <span class="text-[10px] font-mono text-amber-400 relative z-10 leading-none pointer-events-none">
        {{ dragChar.pinyin }}
      </span>
    </div>

    <!-- Full-screen Canvas 2D Hardware-Accelerated Additive Blurring Ink Burst Overlay -->
    <canvas
      ref="canvasRef"
      class="fixed inset-0 pointer-events-none z-50 w-full h-full"
    />
  </Teleport>
</template>
