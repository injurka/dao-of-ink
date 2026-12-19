import type { DrawnStroke, StrokePoint } from '@dao-of-ink/domain'

const PAPER_CENTER = '#f6efe0'
const PAPER_EDGE = '#e8dcc3'
const PAPER_BORDER = 'rgba(154, 72, 44, 0.28)'
const INK_COLOR = '#18130d'
const INK_BLEED_COLOR = 'rgba(80, 52, 29, 0.19)'
const GUIDE_COLOR = 'rgba(138, 76, 36, 0.17)'
const STENCIL_COLOR = 'rgba(168, 52, 34, 0.14)'
const STENCIL_ACTIVE_COLOR = 'rgba(196, 52, 34, 0.34)'
const STENCIL_DONE_COLOR = 'rgba(58, 128, 86, 0.14)'
const STENCIL_BADGE_BG = 'rgba(168, 52, 34, 0.52)'
const STENCIL_BADGE_ACTIVE_BG = 'rgba(196, 46, 30, 0.94)'
const STENCIL_BADGE_DONE_BG = 'rgba(54, 126, 82, 0.62)'
const STENCIL_BADGE_TEXT = '#faf3e6'

export interface InkBrushEvent {
  clientX: number
  clientY: number
  vx: number
  vy: number
  isEnd: boolean
}

export interface InkCanvasOptions {
  onStrokeEnd?: () => void
  onBrushMove?: (event: InkBrushEvent) => void
}

/**
 * Логика канваса для свободного рисования иероглифов тушью.
 * Точки хранятся в CSS-пикселях канваса (ось Y направлена вниз) — распознаватель масштабно-инвариантен.
 */
export function useInkCanvas(options: InkCanvasOptions = {}) {
  const containerRef = ref<HTMLElement | null>(null)
  const canvasRef = ref<HTMLCanvasElement | null>(null)
  const strokes = ref<DrawnStroke[]>([])
  const isDrawing = ref(false)
  const canvasSize = ref(0)
  const dpr = ref(1)
  const showGrid = ref(true)
  const showGuide = ref(true)
  const guideStrokes = ref<DrawnStroke[] | null>(null)

  let currentStroke: StrokePoint[] = []
  let lastClientX = 0
  let lastClientY = 0
  let resizeObserver: ResizeObserver | undefined

  function getCtx(): CanvasRenderingContext2D | null {
    return canvasRef.value?.getContext('2d') ?? null
  }

  function drawPaper(ctx: CanvasRenderingContext2D, size: number) {
    const gradient = ctx.createRadialGradient(
      size * 0.5,
      size * 0.45,
      size * 0.08,
      size * 0.5,
      size * 0.5,
      size * 0.78,
    )
    gradient.addColorStop(0, PAPER_CENTER)
    gradient.addColorStop(1, PAPER_EDGE)

    ctx.fillStyle = gradient
    ctx.fillRect(
      0,
      0,
      size,
      size,
    )

    // Тонкая традиционная рамка листа для письма тушью
    const inset = Math.max(8, Math.round(size * 0.025))
    ctx.save()
    ctx.strokeStyle = PAPER_BORDER
    ctx.lineWidth = 1
    ctx.strokeRect(
      inset,
      inset,
      size - inset * 2,
      size - inset * 2,
    )
    ctx.restore()
  }

  function drawGuides(ctx: CanvasRenderingContext2D, size: number) {
    const inset = Math.max(8, Math.round(size * 0.025))
    ctx.save()
    ctx.strokeStyle = GUIDE_COLOR
    ctx.lineWidth = 1
    ctx.setLineDash([5, 5])

    // Классическая сетка 米字格: вертикаль, горизонталь и диагонали
    ctx.beginPath()
    ctx.moveTo(size / 2, inset)
    ctx.lineTo(size / 2, size - inset)
    ctx.moveTo(inset, size / 2)
    ctx.lineTo(size - inset, size / 2)
    ctx.moveTo(inset, inset)
    ctx.lineTo(size - inset, size - inset)
    ctx.moveTo(size - inset, inset)
    ctx.lineTo(inset, size - inset)
    ctx.stroke()
    ctx.restore()
  }

  function drawStencil(ctx: CanvasRenderingContext2D, size: number, guide: DrawnStroke[]) {
    const scale = size / 1024
    const activeStrokeIdx = strokes.value.length
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    for (let i = 0; i < guide.length; i++) {
      const stroke = guide[i]

      if (stroke.length === 0)
        continue

      const isActive = i === activeStrokeIdx
      const isDone = i < activeStrokeIdx
      ctx.strokeStyle = isActive ? STENCIL_ACTIVE_COLOR : isDone ? STENCIL_DONE_COLOR : STENCIL_COLOR
      ctx.lineWidth = Math.max(8, size * (isActive ? 0.048 : 0.04))

      ctx.beginPath()
      ctx.moveTo(stroke[0].x * scale, stroke[0].y * scale)

      for (let j = 1; j < stroke.length; j++) {
        ctx.lineTo(stroke[j].x * scale, stroke[j].y * scale)
      }

      ctx.stroke()
    }

    // Маркеры начала штрихов: активный следующий штрих выделяется киноварью и кольцом
    const badgeRadius = Math.max(7, Math.round(size * 0.022))
    ctx.font = `600 ${Math.max(9, Math.round(badgeRadius * 1.15))}px "Maple Mono CN", monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    for (let i = 0; i < guide.length; i++) {
      const start = guide[i]?.[0]

      if (!start)
        continue

      const isActive = i === activeStrokeIdx
      const isDone = i < activeStrokeIdx
      const radius = isActive ? badgeRadius * 1.18 : badgeRadius
      const sx = start.x * scale
      const sy = start.y * scale

      ctx.beginPath()
      ctx.fillStyle = isActive ? STENCIL_BADGE_ACTIVE_BG : isDone ? STENCIL_BADGE_DONE_BG : STENCIL_BADGE_BG
      ctx.arc(
        sx,
        sy,
        radius,
        0,
        Math.PI * 2,
      )
      ctx.fill()

      if (isActive) {
        ctx.beginPath()
        ctx.strokeStyle = 'rgba(255, 241, 214, 0.9)'
        ctx.lineWidth = 1.6
        ctx.arc(
          sx,
          sy,
          radius + 2,
          0,
          Math.PI * 2,
        )
        ctx.stroke()
      }

      ctx.fillStyle = STENCIL_BADGE_TEXT
      ctx.fillText(String(i + 1), sx, sy + 0.5)
    }

    ctx.restore()
  }

  function strokePath(ctx: CanvasRenderingContext2D, stroke: StrokePoint[], baseWidth: number) {
    if (stroke.length === 0)
      return

    if (stroke.length === 1) {
      ctx.beginPath()
      ctx.arc(
        stroke[0].x,
        stroke[0].y,
        baseWidth * 0.55,
        0,
        Math.PI * 2,
      )
      ctx.fill()

      return
    }

    // Плавная каллиграфическая кисть: мягкая вариация толщины от скорости движения
    let prevWidth = baseWidth * 1.08

    for (let i = 1; i < stroke.length; i++) {
      const p0 = stroke[i - 1]
      const p1 = stroke[i]
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y)
      const speedFactor = Math.min(1, dist / 24)
      const targetWidth = baseWidth * (1.12 - speedFactor * 0.34)
      const width = prevWidth * 0.65 + targetWidth * 0.35
      prevWidth = width

      const midX = i < stroke.length - 1 ? (p1.x + stroke[i + 1].x) / 2 : p1.x
      const midY = i < stroke.length - 1 ? (p1.y + stroke[i + 1].y) / 2 : p1.y
      const prevMidX = i > 1 ? (p0.x + stroke[i - 2].x) / 2 : p0.x
      const prevMidY = i > 1 ? (p0.y + stroke[i - 2].y) / 2 : p0.y

      ctx.beginPath()
      ctx.lineWidth = width
      ctx.moveTo(prevMidX, prevMidY)
      ctx.quadraticCurveTo(
        p0.x,
        p0.y,
        midX,
        midY,
      )
      ctx.stroke()
    }
  }

  function redraw() {
    const ctx = getCtx()
    const size = canvasSize.value

    if (!ctx || size === 0)
      return

    ctx.clearRect(
      0,
      0,
      size,
      size,
    )
    drawPaper(ctx, size)

    if (showGrid.value)
      drawGuides(ctx, size)

    if (showGuide.value && guideStrokes.value)
      drawStencil(ctx, size, guideStrokes.value)

    const baseWidth = Math.max(7, size * 0.042)
    ctx.strokeStyle = INK_COLOR
    ctx.fillStyle = INK_COLOR
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    // У завершённых штрихов тушь слегка проступает за краем на бумаге.
    // Рисуем край одним проходом, чтобы стыки сегментов не темнели.
    ctx.strokeStyle = INK_BLEED_COLOR
    ctx.lineWidth = baseWidth * 1.24

    for (const stroke of strokes.value) {
      const first = stroke[0]

      if (!first)
        continue

      ctx.beginPath()
      ctx.moveTo(first.x, first.y)

      if (stroke.length === 1)
        ctx.lineTo(first.x + 0.01, first.y)

      let previous = first

      for (let i = 1; i < stroke.length; i++) {
        const point = stroke[i]
        ctx.quadraticCurveTo(
          previous.x,
          previous.y,
          (previous.x + point.x) / 2,
          (previous.y + point.y) / 2,
        )
        previous = point
      }

      ctx.lineTo(previous.x, previous.y)
      ctx.stroke()
    }

    ctx.strokeStyle = INK_COLOR

    for (const stroke of strokes.value) {
      strokePath(ctx, stroke, baseWidth)
    }

    strokePath(ctx, currentStroke, baseWidth)
  }

  function resize() {
    const canvas = canvasRef.value
    const host = containerRef.value ?? canvas?.parentElement

    if (!canvas || !host)
      return

    const rect = host.getBoundingClientRect()
    const nextSize = Math.floor(Math.min(rect.width, rect.height || rect.width))

    if (nextSize <= 0)
      return

    const nextDpr = window.devicePixelRatio || 1

    // Масштабируем уже нарисованные штрихи при ресайзе окна, чтобы рисунок не смещался
    if (canvasSize.value > 0 && canvasSize.value !== nextSize && strokes.value.length > 0) {
      const ratio = nextSize / canvasSize.value
      strokes.value = strokes.value.map(stroke => stroke.map(p => ({ x: p.x * ratio, y: p.y * ratio })))
    }

    dpr.value = nextDpr
    canvasSize.value = nextSize
    canvas.style.width = `${nextSize}px`
    canvas.style.height = `${nextSize}px`
    canvas.width = Math.floor(nextSize * nextDpr)
    canvas.height = Math.floor(nextSize * nextDpr)
    getCtx()?.setTransform(
      nextDpr,
      0,
      0,
      nextDpr,
      0,
      0,
    )
    redraw()
  }

  function toPoint(e: PointerEvent): StrokePoint {
    const rect = canvasRef.value!.getBoundingClientRect()

    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0)
      return

    canvasRef.value?.setPointerCapture(e.pointerId)
    isDrawing.value = true
    lastClientX = e.clientX
    lastClientY = e.clientY
    currentStroke = [toPoint(e)]
    redraw()
  }

  function onPointerMove(e: PointerEvent) {
    if (!isDrawing.value)
      return

    const point = toPoint(e)
    const prev = currentStroke[currentStroke.length - 1]

    // Отсекаем слишком плотные точки, чтобы не плодить шум
    if (prev && Math.hypot(point.x - prev.x, point.y - prev.y) < 2)
      return

    const vx = (e.clientX - lastClientX) * 20
    const vy = (e.clientY - lastClientY) * 20
    lastClientX = e.clientX
    lastClientY = e.clientY

    currentStroke.push(point)
    redraw()
    options.onBrushMove?.({
      clientX: e.clientX,
      clientY: e.clientY,
      vx,
      vy,
      isEnd: false,
    })
  }

  function onPointerUp(e: PointerEvent) {
    if (!isDrawing.value)
      return

    isDrawing.value = false

    if (currentStroke.length > 0) {
      strokes.value.push([...currentStroke])
      currentStroke = []
    }

    if (canvasRef.value?.hasPointerCapture(e.pointerId))
      canvasRef.value.releasePointerCapture(e.pointerId)

    redraw()
    options.onBrushMove?.({
      clientX: e.clientX,
      clientY: e.clientY,
      vx: 0,
      vy: 0,
      isEnd: true,
    })
    options.onStrokeEnd?.()
  }

  function undo() {
    if (strokes.value.length === 0)
      return

    strokes.value.pop()
    redraw()
    options.onStrokeEnd?.()
  }

  function clear() {
    strokes.value = []
    currentStroke = []
    redraw()
  }

  function loadStrokes(nextStrokes: DrawnStroke[]) {
    strokes.value = nextStrokes.map(stroke => stroke.map(p => ({ x: p.x, y: p.y })))
    currentStroke = []
    redraw()
    options.onStrokeEnd?.()
  }

  watch([showGrid, showGuide, guideStrokes], redraw)

  onMounted(() => {
    resize()

    if (containerRef.value && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => resize())
      resizeObserver.observe(containerRef.value)
    }

    window.addEventListener('resize', resize)
  })

  onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    window.removeEventListener('resize', resize)
  })

  return {
    containerRef,
    canvasRef,
    canvasSize,
    dpr,
    strokes,
    isDrawing,
    showGrid,
    showGuide,
    guideStrokes,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    undo,
    clear,
    loadStrokes,
    redraw,
  }
}
