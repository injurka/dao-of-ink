import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import type { ScrollWorldBounds } from '~/04.features/research/types'
import { useMediaQuery, useResizeObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, ref, toValue } from 'vue'

export interface SafeViewportInsets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface WorldCameraOptions {
  viewport: Readonly<ShallowRef<HTMLElement | null>>
  insets: MaybeRefOrGetter<SafeViewportInsets>
  bounds: MaybeRefOrGetter<ScrollWorldBounds>
  minScale?: number
  maxScale?: number
  initialScale?: number
}

const PAN_THRESHOLD_PX = 6
const INERTIA_FRICTION = 0.91
const INERTIA_MIN_SPEED = 0.35
const WORLD_OVERSCROLL = 1600

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

/**
 * Interactive 2D infinite canvas camera with pointer pan, inertia, cursor-anchored
 * wheel zoom, touch pinch-zoom, and safe-viewport-aware smooth flyTo / fitBounds.
 */
export function useWorldCamera(options: WorldCameraOptions) {
  const minScale = options.minScale ?? 0.22
  const maxScale = options.maxScale ?? 1.45
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  const x = ref(0)
  const y = ref(0)
  const scale = ref(options.initialScale ?? 0.88)
  const viewportWidth = ref(1280)
  const viewportHeight = ref(720)
  const isPanning = ref(false)
  const hasMovedDuringGesture = ref(false)

  const activePointers = new Map<number, { x: number, y: number }>()
  let dragStartScreenX = 0
  let dragStartScreenY = 0
  let dragStartWorldX = 0
  let dragStartWorldY = 0
  let lastPointerX = 0
  let lastPointerY = 0
  let velocityX = 0
  let velocityY = 0
  let pinchStartDistance = 0
  let pinchStartScale = 1
  let pinchWorldAnchorX = 0
  let pinchWorldAnchorY = 0
  let animFrame: number | undefined
  let inertiaFrame: number | undefined
  let clickSuppressTimer: ReturnType<typeof setTimeout> | undefined

  const safeArea = computed(() => {
    const pad = toValue(options.insets)
    const width = Math.max(240, viewportWidth.value - pad.left - pad.right)
    const height = Math.max(220, viewportHeight.value - pad.top - pad.bottom)
    const centerX = pad.left + width / 2
    const centerY = pad.top + height / 2

    return { width, height, centerX, centerY }
  })

  const screenOffsetX = computed(() => safeArea.value.centerX - x.value * scale.value)
  const screenOffsetY = computed(() => safeArea.value.centerY - y.value * scale.value)

  const worldTransformStyle = computed(() => ({
    transform: `translate3d(${screenOffsetX.value}px, ${screenOffsetY.value}px, 0) scale(${scale.value})`,
  }))

  const visibleWorldRect = computed(() => {
    const s = Math.max(0.05, scale.value)
    const margin = 420 / s

    return {
      minX: (0 - screenOffsetX.value) / s - margin,
      maxX: (viewportWidth.value - screenOffsetX.value) / s + margin,
      minY: (0 - screenOffsetY.value) / s - margin,
      maxY: (viewportHeight.value - screenOffsetY.value) / s + margin,
    }
  })

  function stopAnimations() {
    if (animFrame !== undefined) {
      cancelAnimationFrame(animFrame)
      animFrame = undefined
    }

    if (inertiaFrame !== undefined) {
      cancelAnimationFrame(inertiaFrame)
      inertiaFrame = undefined
    }
  }

  function clampCameraPosition(nextX: number, nextY: number): { x: number, y: number } {
    const b = toValue(options.bounds)

    return {
      x: clamp(nextX, b.minX - WORLD_OVERSCROLL, b.maxX + WORLD_OVERSCROLL),
      y: clamp(nextY, b.minY - WORLD_OVERSCROLL, b.maxY + WORLD_OVERSCROLL),
    }
  }

  function setPosition(nextX: number, nextY: number) {
    const clamped = clampCameraPosition(nextX, nextY)
    x.value = clamped.x
    y.value = clamped.y
  }

  function flyTo(
    worldX: number,
    worldY: number,
    targetScale?: number,
    durationMs = 480,
  ) {
    stopAnimations()
    const goalScale = targetScale !== undefined ? clamp(targetScale, minScale, maxScale) : scale.value
    const clamped = clampCameraPosition(worldX, worldY)

    if (reducedMotion.value || durationMs <= 0) {
      x.value = clamped.x
      y.value = clamped.y
      scale.value = goalScale

      return
    }

    const startX = x.value
    const startY = y.value
    const startScale = scale.value
    const startTime = performance.now()

    function step(now: number) {
      const progress = clamp((now - startTime) / durationMs, 0, 1)
      const eased = easeOutCubic(progress)

      x.value = startX + (clamped.x - startX) * eased
      y.value = startY + (clamped.y - startY) * eased
      scale.value = startScale + (goalScale - startScale) * eased

      if (progress < 1)
        animFrame = requestAnimationFrame(step)
      else
        animFrame = undefined
    }

    animFrame = requestAnimationFrame(step)
  }

  function fitBounds(bounds: ScrollWorldBounds, paddingPx = 84, maxFitScale = 0.88) {
    const worldW = Math.max(460, bounds.maxX - bounds.minX)
    const worldH = Math.max(460, bounds.maxY - bounds.minY)
    const availW = Math.max(220, safeArea.value.width - paddingPx * 2)
    const availH = Math.max(200, safeArea.value.height - paddingPx * 2)
    const nextScale = clamp(Math.min(availW / worldW, availH / worldH), minScale, maxFitScale)
    const centerX = (bounds.minX + bounds.maxX) / 2
    const centerY = (bounds.minY + bounds.maxY) / 2

    flyTo(
      centerX,
      centerY,
      nextScale,
      520,
    )
  }

  function zoomAtScreenPoint(screenX: number, screenY: number, nextScaleRaw: number) {
    stopAnimations()
    const prevScale = scale.value
    const nextScale = clamp(nextScaleRaw, minScale, maxScale)

    if (Math.abs(nextScale - prevScale) < 0.0005)
      return

    const worldAtCursorX = (screenX - screenOffsetX.value) / prevScale
    const worldAtCursorY = (screenY - screenOffsetY.value) / prevScale

    scale.value = nextScale
    const nextWorldX = worldAtCursorX - (screenX - safeArea.value.centerX) / nextScale
    const nextWorldY = worldAtCursorY - (screenY - safeArea.value.centerY) / nextScale
    setPosition(nextWorldX, nextWorldY)
  }

  function zoomBy(factor: number) {
    const nextScale = clamp(scale.value * factor, minScale, maxScale)
    flyTo(
      x.value,
      y.value,
      nextScale,
      200,
    )
  }

  function getOptimalFocusScale(islandRadius: number): number {
    const diameter = islandRadius * 2 + 120
    const fit = Math.min(safeArea.value.width / diameter, safeArea.value.height / diameter)

    return clamp(fit, 0.56, 1.04)
  }

  function suppressTrailingClick(event: MouseEvent) {
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  function scheduleClickSuppression() {
    window.addEventListener('click', suppressTrailingClick, { capture: true, once: true })
    clearTimeout(clickSuppressTimer)
    clickSuppressTimer = setTimeout(() => {
      window.removeEventListener('click', suppressTrailingClick, true)
    }, 60)
  }

  function startInertia() {
    if (reducedMotion.value || Math.hypot(velocityX, velocityY) < INERTIA_MIN_SPEED)
      return

    function tick() {
      velocityX *= INERTIA_FRICTION
      velocityY *= INERTIA_FRICTION

      if (Math.hypot(velocityX, velocityY) < INERTIA_MIN_SPEED) {
        inertiaFrame = undefined

        return
      }

      setPosition(x.value - velocityX / scale.value, y.value - velocityY / scale.value)
      inertiaFrame = requestAnimationFrame(tick)
    }

    inertiaFrame = requestAnimationFrame(tick)
  }

  function initPinch() {
    const pts = [...activePointers.values()]

    if (pts.length < 2)
      return

    const [a, b] = pts
    const midX = (a!.x + b!.x) / 2
    const midY = (a!.y + b!.y) / 2

    pinchStartDistance = Math.max(10, Math.hypot(b!.x - a!.x, b!.y - a!.y))
    pinchStartScale = scale.value
    pinchWorldAnchorX = (midX - screenOffsetX.value) / scale.value
    pinchWorldAnchorY = (midY - screenOffsetY.value) / scale.value
  }

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1)
      return

    const target = event.target instanceof Element ? event.target : null

    if (target?.closest('[data-no-pan="true"], button, a, input'))
      return

    const viewport = options.viewport.value

    if (!viewport)
      return

    stopAnimations()
    const rect = viewport.getBoundingClientRect()
    const localX = event.clientX - rect.left
    const localY = event.clientY - rect.top

    activePointers.set(event.pointerId, { x: localX, y: localY })

    if (activePointers.size === 1) {
      dragStartScreenX = localX
      dragStartScreenY = localY
      dragStartWorldX = x.value
      dragStartWorldY = y.value
      lastPointerX = localX
      lastPointerY = localY
      velocityX = 0
      velocityY = 0
      hasMovedDuringGesture.value = false
    }
    else if (activePointers.size === 2) {
      isPanning.value = true
      hasMovedDuringGesture.value = true
      initPinch()
    }

    try {
      viewport.setPointerCapture(event.pointerId)
    }
    catch {
      // Synthetic pointer events may not support capture
    }
  }

  function onPointerMove(event: PointerEvent) {
    if (!activePointers.has(event.pointerId))
      return

    const viewport = options.viewport.value

    if (!viewport)
      return

    const rect = viewport.getBoundingClientRect()
    const localX = event.clientX - rect.left
    const localY = event.clientY - rect.top
    activePointers.set(event.pointerId, { x: localX, y: localY })

    if (activePointers.size >= 2) {
      const pts = [...activePointers.values()]
      const [a, b] = pts
      const dist = Math.max(10, Math.hypot(b!.x - a!.x, b!.y - a!.y))
      const midX = (a!.x + b!.x) / 2
      const midY = (a!.y + b!.y) / 2
      const nextScale = clamp(pinchStartScale * (dist / pinchStartDistance), minScale, maxScale)

      scale.value = nextScale
      const nextWorldX = pinchWorldAnchorX - (midX - safeArea.value.centerX) / nextScale
      const nextWorldY = pinchWorldAnchorY - (midY - safeArea.value.centerY) / nextScale
      setPosition(nextWorldX, nextWorldY)

      return
    }

    const totalDx = localX - dragStartScreenX
    const totalDy = localY - dragStartScreenY

    if (!isPanning.value && Math.hypot(totalDx, totalDy) < PAN_THRESHOLD_PX)
      return

    isPanning.value = true
    hasMovedDuringGesture.value = true
    velocityX = (localX - lastPointerX) * 0.72 + velocityX * 0.28
    velocityY = (localY - lastPointerY) * 0.72 + velocityY * 0.28
    lastPointerX = localX
    lastPointerY = localY

    setPosition(dragStartWorldX - totalDx / scale.value, dragStartWorldY - totalDy / scale.value)
  }

  function onPointerUp(event: PointerEvent) {
    if (!activePointers.has(event.pointerId))
      return

    activePointers.delete(event.pointerId)

    const viewport = options.viewport.value

    if (viewport?.hasPointerCapture(event.pointerId)) {
      try {
        viewport.releasePointerCapture(event.pointerId)
      }
      catch {
        // Ignore release errors on cancelled touches
      }
    }

    if (activePointers.size === 1) {
      const remaining = [...activePointers.values()][0]!
      dragStartScreenX = remaining.x
      dragStartScreenY = remaining.y
      dragStartWorldX = x.value
      dragStartWorldY = y.value
      lastPointerX = remaining.x
      lastPointerY = remaining.y
      velocityX = 0
      velocityY = 0

      return
    }

    if (activePointers.size === 0) {
      const didPan = hasMovedDuringGesture.value
      isPanning.value = false

      if (didPan) {
        scheduleClickSuppression()
        startInertia()
      }
    }
  }

  function onWheel(event: WheelEvent) {
    const viewport = options.viewport.value

    if (!viewport)
      return

    event.preventDefault()
    const rect = viewport.getBoundingClientRect()
    const cursorX = event.clientX - rect.left
    const cursorY = event.clientY - rect.top
    const delta = event.deltaMode === 1 ? event.deltaY * 18 : event.deltaY
    const zoomFactor = Math.exp(-clamp(delta, -160, 160) * 0.00145)

    zoomAtScreenPoint(cursorX, cursorY, scale.value * zoomFactor)
  }

  useResizeObserver(options.viewport, (entries) => {
    const rect = entries[0]?.contentRect

    if (!rect || rect.width <= 0 || rect.height <= 0)
      return

    viewportWidth.value = rect.width
    viewportHeight.value = rect.height
  })

  onBeforeUnmount(() => {
    stopAnimations()
    clearTimeout(clickSuppressTimer)
    window.removeEventListener('click', suppressTrailingClick, true)
  })

  return {
    x,
    y,
    scale,
    isPanning,
    safeArea,
    worldTransformStyle,
    visibleWorldRect,
    flyTo,
    fitBounds,
    zoomBy,
    getOptimalFocusScale,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onWheel,
  }
}
