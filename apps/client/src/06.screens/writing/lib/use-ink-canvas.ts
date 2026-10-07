import type { DrawnStroke, StrokePoint } from '@dao-of-ink/domain'

const PAPER_COLOR = '#f2ead8'
const INK_COLOR = '#17130c'
const GUIDE_COLOR = 'rgba(120, 72, 32, 0.18)'

/**
 * Логика канваса для свободного рисования иероглифов тушью.
 * Точки хранятся в CSS-пикселях канваса — распознаватель масштабно-инвариантен.
 */
export function useInkCanvas() {
  const canvasRef = ref<HTMLCanvasElement | null>(null)
  const strokes = ref<DrawnStroke[]>([])
  const isDrawing = ref(false)

  let currentStroke: StrokePoint[] = []
  let canvasSize = 0

  function getCtx(): CanvasRenderingContext2D | null {
    return canvasRef.value?.getContext('2d') ?? null
  }

  function drawGuides(ctx: CanvasRenderingContext2D, size: number) {
    ctx.save()
    ctx.strokeStyle = GUIDE_COLOR
    ctx.lineWidth = 1
    ctx.setLineDash([6, 6])
    // Классическая сетка 米字格: вертикаль, горизонталь и диагонали
    ctx.beginPath()
    ctx.moveTo(size / 2, 0)
    ctx.lineTo(size / 2, size)
    ctx.moveTo(0, size / 2)
    ctx.lineTo(size, size / 2)
    ctx.moveTo(0, 0)
    ctx.lineTo(size, size)
    ctx.moveTo(size, 0)
    ctx.lineTo(0, size)
    ctx.stroke()
    ctx.restore()
  }

  function strokePath(ctx: CanvasRenderingContext2D, stroke: StrokePoint[]) {
    if (stroke.length === 0)
      return
    if (stroke.length === 1) {
      // Точка (короткое касание) — рисуем кружок
      ctx.beginPath()
      ctx.arc(
        stroke[0].x,
        stroke[0].y,
        ctx.lineWidth / 2,
        0,
        Math.PI * 2,
      )
      ctx.fill()
      return
    }
    ctx.beginPath()
    ctx.moveTo(stroke[0].x, stroke[0].y)
    // Сглаживание квадратичными кривыми через середины сегментов
    for (let i = 1; i < stroke.length - 1; i++) {
      const midX = (stroke[i].x + stroke[i + 1].x) / 2
      const midY = (stroke[i].y + stroke[i + 1].y) / 2
      ctx.quadraticCurveTo(
        stroke[i].x,
        stroke[i].y,
        midX,
        midY,
      )
    }
    const last = stroke[stroke.length - 1]
    ctx.lineTo(last.x, last.y)
    ctx.stroke()
  }

  function redraw() {
    const ctx = getCtx()
    if (!ctx || canvasSize === 0)
      return

    ctx.clearRect(
      0,
      0,
      canvasSize,
      canvasSize,
    )
    ctx.fillStyle = PAPER_COLOR
    ctx.fillRect(
      0,
      0,
      canvasSize,
      canvasSize,
    )
    drawGuides(ctx, canvasSize)

    ctx.strokeStyle = INK_COLOR
    ctx.fillStyle = INK_COLOR
    ctx.lineWidth = Math.max(6, canvasSize * 0.045)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    for (const stroke of strokes.value) {
      strokePath(ctx, stroke)
    }
    strokePath(ctx, currentStroke)
  }

  function resize() {
    const canvas = canvasRef.value
    if (!canvas)
      return
    const parentSize = canvas.parentElement?.clientWidth ?? 0
    const size = Math.floor(Math.min(parentSize, window.innerHeight * 0.62))
    if (size <= 0)
      return
    const dpr = window.devicePixelRatio || 1
    canvasSize = size
    canvas.style.width = `${size}px`
    canvas.style.height = `${size}px`
    canvas.width = Math.floor(size * dpr)
    canvas.height = Math.floor(size * dpr)
    getCtx()?.setTransform(
      dpr,
      0,
      0,
      dpr,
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
    currentStroke.push(point)
    redraw()
  }

  function onPointerUp(e: PointerEvent) {
    if (!isDrawing.value)
      return
    isDrawing.value = false
    if (currentStroke.length > 0) {
      strokes.value.push([...currentStroke])
      currentStroke = []
    }
    canvasRef.value?.releasePointerCapture(e.pointerId)
    redraw()
  }

  function undo() {
    strokes.value.pop()
    redraw()
  }

  function clear() {
    strokes.value = []
    currentStroke = []
    redraw()
  }

  onMounted(() => {
    resize()
    window.addEventListener('resize', resize)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('resize', resize)
  })

  return {
    canvasRef,
    strokes,
    isDrawing,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    undo,
    clear,
    redraw,
  }
}
