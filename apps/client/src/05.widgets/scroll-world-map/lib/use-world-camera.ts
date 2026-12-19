import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import type { ScrollWorldBounds } from '~/04.features/research/types'
import { useEventListener, useMediaQuery, useResizeObserver } from '@vueuse/core'
import { onBeforeUnmount, ref, toValue } from 'vue'

export interface SafeViewportInsets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface SafeViewportArea {
  width: number
  height: number
  centerX: number
  centerY: number
}

export interface WorldRect {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export interface CameraSnapshot {
  x: number
  y: number
  scale: number
  offsetX: number
  offsetY: number
  viewportWidth: number
  viewportHeight: number
  visibleWorldRect: WorldRect
}

export interface WorldCameraOptions {
  viewport: Readonly<ShallowRef<HTMLElement | null>>
  insets: MaybeRefOrGetter<SafeViewportInsets>
  bounds: MaybeRefOrGetter<ScrollWorldBounds>
  fitPadding: MaybeRefOrGetter<number>
  minScale?: number
  maxScale?: number
  initialScale?: number
  onTap?: (localX: number, localY: number) => void
  onHover?: (localX: number, localY: number) => void
  onPointerLeave?: () => void
}

export interface PinchAnchor {
  startDistance: number
  startScale: number
  worldAnchorX: number
  worldAnchorY: number
}

export interface PinchTransformResult {
  x: number
  y: number
  scale: number
  wasScaleClamped: boolean
}

const MOUSE_PAN_THRESHOLD_PX = 6
const TOUCH_PAN_THRESHOLD_PX = 9
const MIN_PINCH_DISTANCE_PX = 24
const PINCH_RELEASE_COOLDOWN_MS = 95
const INERTIA_FRICTION_60FPS = 0.91
const INERTIA_MIN_SPEED = 0.35
const WORLD_OVERSCROLL = 1600

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

/**
 * Interpolates zoom scale logarithmically so apparent zoom speed feels uniform
 * across the entire range without accelerating or jumping near the end.
 */
export function interpolateLogScale(startScale: number, goalScale: number, progress: number): number {
  const safeStart = Math.max(0.01, startScale)
  const safeGoal = Math.max(0.01, goalScale)

  return safeStart * (safeGoal / safeStart) ** progress
}

/**
 * Pure pinch-zoom transform: keeps the world point under the initial two-finger
 * midpoint locked to the current two-finger midpoint at the new scale.
 */
export function computePinchCameraState(
  anchor: PinchAnchor,
  midX: number,
  midY: number,
  distance: number,
  safeCenterX: number,
  safeCenterY: number,
  minScale: number,
  maxScale: number,
): PinchTransformResult {
  const safeDist = Math.max(MIN_PINCH_DISTANCE_PX, distance)
  const rawScale = anchor.startScale * (safeDist / Math.max(MIN_PINCH_DISTANCE_PX, anchor.startDistance))
  const scale = clamp(rawScale, minScale, maxScale)

  return {
    scale,
    x: anchor.worldAnchorX - (midX - safeCenterX) / scale,
    y: anchor.worldAnchorY - (midY - safeCenterY) / scale,
    wasScaleClamped: scale !== rawScale,
  }
}

export function computeVisibleWorldRect(
  offsetX: number,
  offsetY: number,
  scale: number,
  viewportWidth: number,
  viewportHeight: number,
  marginScreenPx = 380,
): WorldRect {
  const safeScale = Math.max(0.01, scale)
  const margin = marginScreenPx / safeScale

  return {
    minX: (0 - offsetX) / safeScale - margin,
    maxX: (viewportWidth - offsetX) / safeScale + margin,
    minY: (0 - offsetY) / safeScale - margin,
    maxY: (viewportHeight - offsetY) / safeScale + margin,
  }
}

interface FlyAnimation {
  startX: number
  startY: number
  startScale: number
  goalX: number
  goalY: number
  goalScale: number
  startTime: number
  durationMs: number
}

/**
 * High-performance ticker-driven 2D infinite canvas camera with coalesced multi-touch
 * pinch-zoom, frame-rate-independent inertia, cursor-anchored wheel zoom, and
 * zero per-frame Vue reactivity overhead.
 */
export function useWorldCamera(options: WorldCameraOptions) {
  const maxScale = options.maxScale ?? 1.45
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  let x = 0
  let y = 0
  let scale = options.initialScale ?? 0.9
  let viewportLeft = 0
  let viewportTop = 0
  let viewportWidth = 1280
  let viewportHeight = 720
  let lastReportedPercent = Math.round(scale * 100)

  const displayScale = ref(scale)
  const isPanning = ref(false)

  const activePointers = new Map<number, { x: number, y: number }>()
  let pinchPair: [number, number] | null = null
  let pinchAnchor: PinchAnchor = {
    startDistance: MIN_PINCH_DISTANCE_PX,
    startScale: 1,
    worldAnchorX: 0,
    worldAnchorY: 0,
  }
  let pinchDirty = false
  let panDirty = false
  let pendingPanX = 0
  let pendingPanY = 0
  let dragStartScreenX = 0
  let dragStartScreenY = 0
  let dragStartWorldX = 0
  let dragStartWorldY = 0
  let lastPanScreenX = 0
  let lastPanScreenY = 0
  let velocityX = 0
  let velocityY = 0
  let hasMovedDuringGesture = false
  let hadPinchInGesture = false
  let pinchCooldownUntil = 0
  let activeAnim: FlyAnimation | null = null
  let inertiaActive = false

  function refreshViewportRect() {
    const viewport = options.viewport.value

    if (!viewport)
      return

    const rect = viewport.getBoundingClientRect()
    viewportLeft = rect.left
    viewportTop = rect.top

    if (rect.width > 0 && rect.height > 0) {
      viewportWidth = rect.width
      viewportHeight = rect.height
    }
  }

  function getSafeArea(): SafeViewportArea {
    const pad = toValue(options.insets)
    const width = Math.max(200, viewportWidth - pad.left - pad.right)
    const height = Math.max(180, viewportHeight - pad.top - pad.bottom)

    return {
      width,
      height,
      centerX: pad.left + width / 2,
      centerY: pad.top + height / 2,
    }
  }

  function getScreenOffset(): { offsetX: number, offsetY: number } {
    const safe = getSafeArea()

    return {
      offsetX: safe.centerX - x * scale,
      offsetY: safe.centerY - y * scale,
    }
  }

  function syncDisplayScale() {
    const percent = Math.round(scale * 100)

    if (percent !== lastReportedPercent) {
      lastReportedPercent = percent
      displayScale.value = percent / 100
    }
  }

  function clampPosition(nextX: number, nextY: number): { x: number, y: number, clamped: boolean } {
    const b = toValue(options.bounds)
    const cx = clamp(nextX, b.minX - WORLD_OVERSCROLL, b.maxX + WORLD_OVERSCROLL)
    const cy = clamp(nextY, b.minY - WORLD_OVERSCROLL, b.maxY + WORLD_OVERSCROLL)

    return {
      x: cx,
      y: cy,
      clamped: cx !== nextX || cy !== nextY,
    }
  }

  function setPosition(nextX: number, nextY: number): boolean {
    const res = clampPosition(nextX, nextY)
    x = res.x
    y = res.y

    return res.clamped
  }

  function stopAnimations() {
    activeAnim = null
    inertiaActive = false
  }

  function getSnapshot(): CameraSnapshot {
    const { offsetX, offsetY } = getScreenOffset()

    return {
      x,
      y,
      scale,
      offsetX,
      offsetY,
      viewportWidth,
      viewportHeight,
      visibleWorldRect: computeVisibleWorldRect(
        offsetX,
        offsetY,
        scale,
        viewportWidth,
        viewportHeight,
      ),
    }
  }

  function screenToWorld(localX: number, localY: number): { x: number, y: number } {
    const { offsetX, offsetY } = getScreenOffset()

    return {
      x: (localX - offsetX) / scale,
      y: (localY - offsetY) / scale,
    }
  }

  function worldToScreen(worldX: number, worldY: number): { x: number, y: number } {
    const { offsetX, offsetY } = getScreenOffset()

    return {
      x: worldX * scale + offsetX,
      y: worldY * scale + offsetY,
    }
  }

  function worldToClient(worldX: number, worldY: number): { x: number, y: number } {
    const screen = worldToScreen(worldX, worldY)

    return {
      x: viewportLeft + screen.x,
      y: viewportTop + screen.y,
    }
  }

  function clientToWorld(clientX: number, clientY: number): { x: number, y: number } {
    refreshViewportRect()

    return screenToWorld(clientX - viewportLeft, clientY - viewportTop)
  }

  function flyTo(
    worldX: number,
    worldY: number,
    targetScale?: number,
    durationMs = 480,
  ) {
    stopAnimations()
    const goalScale = targetScale !== undefined ? clamp(targetScale, getMinScale(), maxScale) : scale
    const clamped = clampPosition(worldX, worldY)

    if (reducedMotion.value || durationMs <= 0) {
      x = clamped.x
      y = clamped.y
      scale = goalScale
      syncDisplayScale()

      return
    }

    activeAnim = {
      startX: x,
      startY: y,
      startScale: scale,
      goalX: clamped.x,
      goalY: clamped.y,
      goalScale,
      startTime: performance.now(),
      durationMs,
    }
  }

  function getFitScale() {
    const bounds = toValue(options.bounds)
    const paddingPx = toValue(options.fitPadding)
    const safe = getSafeArea()
    const worldW = Math.max(460, bounds.maxX - bounds.minX)
    const worldH = Math.max(460, bounds.maxY - bounds.minY)
    const availW = Math.max(200, safe.width - paddingPx * 2)
    const availH = Math.max(180, safe.height - paddingPx * 2)

    return Math.min(availW / worldW, availH / worldH)
  }

  function getMinScale() {
    return Math.max(0.01, Math.min(options.minScale ?? 0.11, getFitScale()))
  }

  function fitBounds(maxFitScale = 0.9) {
    refreshViewportRect()
    const bounds = toValue(options.bounds)
    const nextScale = Math.min(getFitScale(), maxFitScale)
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
    const prevScale = scale
    const nextScale = clamp(nextScaleRaw, getMinScale(), maxScale)

    if (Math.abs(nextScale - prevScale) < 0.0005)
      return

    const safe = getSafeArea()
    const prevOffsetX = safe.centerX - x * prevScale
    const prevOffsetY = safe.centerY - y * prevScale
    const worldAtCursorX = (screenX - prevOffsetX) / prevScale
    const worldAtCursorY = (screenY - prevOffsetY) / prevScale

    scale = nextScale
    setPosition(worldAtCursorX - (screenX - safe.centerX) / nextScale, worldAtCursorY - (screenY - safe.centerY) / nextScale)
    syncDisplayScale()
  }

  function zoomBy(factor: number) {
    const baseScale = activeAnim ? activeAnim.goalScale : scale
    const baseX = activeAnim ? activeAnim.goalX : x
    const baseY = activeAnim ? activeAnim.goalY : y

    flyTo(
      baseX,
      baseY,
      baseScale * factor,
      200,
    )
  }

  function getOptimalFocusScale(islandRadius: number): number {
    refreshViewportRect()
    const safe = getSafeArea()
    const diameter = islandRadius * 2 + 120
    const fit = Math.min(safe.width / diameter, safe.height / diameter)

    return clamp(fit, 0.56, 1.04)
  }

  function initPinchFromPair() {
    if (!pinchPair)
      return

    const a = activePointers.get(pinchPair[0])
    const b = activePointers.get(pinchPair[1])

    if (!a || !b)
      return

    const midX = (a.x + b.x) / 2
    const midY = (a.y + b.y) / 2
    const { offsetX, offsetY } = getScreenOffset()

    pinchAnchor = {
      startDistance: Math.max(MIN_PINCH_DISTANCE_PX, Math.hypot(b.x - a.x, b.y - a.y)),
      startScale: scale,
      worldAnchorX: (midX - offsetX) / scale,
      worldAnchorY: (midY - offsetY) / scale,
    }
    pinchDirty = false
  }

  function applyPendingPinch(): boolean {
    if (!pinchDirty || !pinchPair)
      return false

    pinchDirty = false
    const a = activePointers.get(pinchPair[0])
    const b = activePointers.get(pinchPair[1])

    if (!a || !b)
      return false

    const safe = getSafeArea()
    const midX = (a.x + b.x) / 2
    const midY = (a.y + b.y) / 2
    const dist = Math.hypot(b.x - a.x, b.y - a.y)
    const next = computePinchCameraState(
      pinchAnchor,
      midX,
      midY,
      dist,
      safe.centerX,
      safe.centerY,
      getMinScale(),
      maxScale,
    )

    scale = next.scale
    const posClamped = setPosition(next.x, next.y)

    if (next.wasScaleClamped || posClamped)
      initPinchFromPair()

    syncDisplayScale()

    return true
  }

  function applyPendingPan(now: number, dtNorm: number): boolean {
    if (!panDirty)
      return false

    panDirty = false

    if (now < pinchCooldownUntil) {
      dragStartScreenX = pendingPanX
      dragStartScreenY = pendingPanY
      dragStartWorldX = x
      dragStartWorldY = y
      lastPanScreenX = pendingPanX
      lastPanScreenY = pendingPanY
      velocityX = 0
      velocityY = 0

      return false
    }

    const stepDx = pendingPanX - lastPanScreenX
    const stepDy = pendingPanY - lastPanScreenY
    const safeDt = Math.max(0.35, dtNorm)
    velocityX = (stepDx / safeDt) * 0.65 + velocityX * 0.35
    velocityY = (stepDy / safeDt) * 0.65 + velocityY * 0.35
    lastPanScreenX = pendingPanX
    lastPanScreenY = pendingPanY

    const totalDx = pendingPanX - dragStartScreenX
    const totalDy = pendingPanY - dragStartScreenY
    setPosition(dragStartWorldX - totalDx / scale, dragStartWorldY - totalDy / scale)

    return true
  }

  function tick(now: number, deltaMs: number): boolean {
    const dtNorm = clamp(deltaMs, 1, 50) / 16.6667

    if (applyPendingPinch())
      return true

    if (applyPendingPan(now, dtNorm))
      return true

    if (activeAnim) {
      const progress = clamp((now - activeAnim.startTime) / activeAnim.durationMs, 0, 1)
      const eased = easeOutCubic(progress)

      x = activeAnim.startX + (activeAnim.goalX - activeAnim.startX) * eased
      y = activeAnim.startY + (activeAnim.goalY - activeAnim.startY) * eased
      scale = interpolateLogScale(activeAnim.startScale, activeAnim.goalScale, eased)
      syncDisplayScale()

      if (progress >= 1)
        activeAnim = null

      return true
    }

    if (inertiaActive) {
      const decay = INERTIA_FRICTION_60FPS ** dtNorm
      velocityX *= decay
      velocityY *= decay

      if (Math.hypot(velocityX, velocityY) < INERTIA_MIN_SPEED) {
        inertiaActive = false

        return false
      }

      const clamped = setPosition(x - (velocityX * dtNorm) / scale, y - (velocityY * dtNorm) / scale)

      if (clamped) {
        velocityX *= 0.4
        velocityY *= 0.4
      }

      return true
    }

    return false
  }

  function clearAllPointers() {
    activePointers.clear()
    pinchPair = null
    pinchDirty = false
    panDirty = false
    isPanning.value = false
  }

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1)
      return

    const viewport = options.viewport.value

    if (!viewport)
      return

    refreshViewportRect()
    stopAnimations()

    const localX = event.clientX - viewportLeft
    const localY = event.clientY - viewportTop
    activePointers.set(event.pointerId, { x: localX, y: localY })

    if (activePointers.size === 1) {
      dragStartScreenX = localX
      dragStartScreenY = localY
      dragStartWorldX = x
      dragStartWorldY = y
      lastPanScreenX = localX
      lastPanScreenY = localY
      pendingPanX = localX
      pendingPanY = localY
      velocityX = 0
      velocityY = 0
      hasMovedDuringGesture = false
      hadPinchInGesture = false
      pinchPair = null
      pinchDirty = false
      panDirty = false
    }
    else if (activePointers.size === 2 && pinchPair === null) {
      const ids = [...activePointers.keys()]
      pinchPair = [ids[0]!, ids[1]!]
      isPanning.value = true
      hasMovedDuringGesture = true
      hadPinchInGesture = true
      panDirty = false
      velocityX = 0
      velocityY = 0
      initPinchFromPair()
    }

    try {
      viewport.setPointerCapture(event.pointerId)
    }
    catch {
      // Synthetic pointer events may not support capture
    }
  }

  function onPointerMove(event: PointerEvent) {
    const localX = event.clientX - viewportLeft
    const localY = event.clientY - viewportTop

    if (!activePointers.has(event.pointerId)) {
      if (event.pointerType === 'mouse')
        options.onHover?.(localX, localY)

      return
    }

    activePointers.set(event.pointerId, { x: localX, y: localY })

    if (pinchPair !== null) {
      if (event.pointerId === pinchPair[0] || event.pointerId === pinchPair[1])
        pinchDirty = true

      return
    }

    if (activePointers.size !== 1)
      return

    const totalDx = localX - dragStartScreenX
    const totalDy = localY - dragStartScreenY
    const threshold = event.pointerType === 'touch' ? TOUCH_PAN_THRESHOLD_PX : MOUSE_PAN_THRESHOLD_PX

    if (!isPanning.value && Math.hypot(totalDx, totalDy) < threshold)
      return

    isPanning.value = true
    hasMovedDuringGesture = true
    pendingPanX = localX
    pendingPanY = localY
    panDirty = true
  }

  function finishPointer(event: PointerEvent, allowTap: boolean) {
    if (!activePointers.has(event.pointerId))
      return

    const localX = event.clientX - viewportLeft
    const localY = event.clientY - viewportTop
    const wasInPinch = pinchPair !== null && (pinchPair[0] === event.pointerId || pinchPair[1] === event.pointerId)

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

    if (wasInPinch) {
      if (activePointers.size >= 2) {
        const ids = [...activePointers.keys()]
        pinchPair = [ids[0]!, ids[1]!]
        initPinchFromPair()

        return
      }

      pinchPair = null
      pinchDirty = false
      panDirty = false
      velocityX = 0
      velocityY = 0

      if (activePointers.size === 1) {
        const remaining = [...activePointers.values()][0]!
        dragStartScreenX = remaining.x
        dragStartScreenY = remaining.y
        dragStartWorldX = x
        dragStartWorldY = y
        lastPanScreenX = remaining.x
        lastPanScreenY = remaining.y
        pendingPanX = remaining.x
        pendingPanY = remaining.y
        pinchCooldownUntil = performance.now() + PINCH_RELEASE_COOLDOWN_MS

        return
      }
    }

    if (activePointers.size === 0) {
      if (panDirty && !hadPinchInGesture)
        applyPendingPan(performance.now(), 1)

      const wasTap = allowTap && !hasMovedDuringGesture && !hadPinchInGesture
      const shouldCoast = !reducedMotion.value
        && hasMovedDuringGesture
        && !hadPinchInGesture
        && Math.hypot(velocityX, velocityY) >= INERTIA_MIN_SPEED

      isPanning.value = false
      panDirty = false
      pinchDirty = false

      if (wasTap)
        options.onTap?.(localX, localY)
      else if (shouldCoast)
        inertiaActive = true
    }
  }

  function onPointerUp(event: PointerEvent) {
    finishPointer(event, true)
  }

  function onPointerCancel(event: PointerEvent) {
    finishPointer(event, false)
  }

  function onLostPointerCapture(event: PointerEvent) {
    finishPointer(event, false)
  }

  function onPointerLeave() {
    if (activePointers.size === 0)
      options.onPointerLeave?.()
  }

  function onWheel(event: WheelEvent) {
    if (!options.viewport.value)
      return

    event.preventDefault()
    refreshViewportRect()

    const cursorX = event.clientX - viewportLeft
    const cursorY = event.clientY - viewportTop
    const delta = event.deltaMode === 1 ? event.deltaY * 18 : event.deltaY
    const zoomFactor = Math.exp(-clamp(delta, -160, 160) * 0.00145)

    zoomAtScreenPoint(cursorX, cursorY, scale * zoomFactor)
  }

  useResizeObserver(options.viewport, () => {
    refreshViewportRect()
  })

  useEventListener(window, 'blur', clearAllPointers)
  useEventListener(document, 'visibilitychange', () => {
    if (document.hidden)
      clearAllPointers()
  })

  onBeforeUnmount(() => {
    stopAnimations()
    clearAllPointers()
  })

  return {
    displayScale,
    isPanning,
    getSnapshot,
    screenToWorld,
    worldToScreen,
    worldToClient,
    clientToWorld,
    flyTo,
    fitBounds,
    zoomBy,
    getOptimalFocusScale,
    tick,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onLostPointerCapture,
    onPointerLeave,
    onWheel,
  }
}

export type WorldCameraController = ReturnType<typeof useWorldCamera>
