import type { DragVfxTone } from '~/01.kit/kit-vfx'
import { useVfx } from '~/01.kit/kit-vfx'
import { playUiSound } from '~/02.shared/lib/ui-sound'

export interface CardDragPoint {
  x: number
  y: number
}

export interface CardDragOptions<TItem extends { char: string }, TTarget> {
  vfxTone?: DragVfxTone
  baseScale?: number
  emitPlaceBurst?: boolean
  allowTouch?: boolean
  resolveTarget: (x: number, y: number, item: TItem) => TTarget | null | undefined
  onDrop: (item: TItem, target: TTarget, point: CardDragPoint) => boolean
  onPrepare?: (item: TItem) => void
  onDragStart?: (item: TItem) => void
  onHoverChange?: (target: TTarget | null) => void
  sounds?: { place: Parameters<typeof playUiSound>[0], miss: Parameters<typeof playUiSound>[0] }
}

const DRAG_THRESHOLD_PX = 6

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function suppressTrailingClick(event: MouseEvent): void {
  event.preventDefault()
  event.stopImmediatePropagation()
}

/**
 * Shared pointer-based drag-and-drop composable for character cards across Scroll, Amulet, and Shop.
 * Handles drag threshold, spring rotation & 3D tilt, body cursor hiding, and pooled Pixi trail/burst VFX.
 */
export function useCardDrag<TItem extends { char: string }, TTarget = Element>(options: CardDragOptions<TItem, TTarget>) {
  const vfx = useVfx()
  const tone = options.vfxTone ?? 'gold'
  const baseScale = options.baseScale ?? 1

  const isDragging = ref(false)
  const isOverTarget = ref(false)
  const dragItem = shallowRef<TItem | null>(null)
  const dragPos = reactive({ x: 0, y: 0 })
  const dragRotation = ref(0)
  const dragTiltX = ref(0)
  const dragTiltY = ref(0)
  const dragScale = ref(baseScale)

  let cancelDrag: (() => void) | undefined
  let frame: number | undefined
  let velocityX = 0
  let velocityY = 0
  let clickTimer: ReturnType<typeof setTimeout> | undefined

  function cancel(): void {
    cancelDrag?.()
  }

  function swallowNextClick(): void {
    window.addEventListener('click', suppressTrailingClick, { capture: true, once: true })
    clearTimeout(clickTimer)
    clickTimer = setTimeout(() => window.removeEventListener('click', suppressTrailingClick, true), 0)
  }

  function onPointerDown(event: PointerEvent, item: TItem): void {
    if (event.button !== 0 && event.pointerType === 'mouse')
      return

    if (event.pointerType === 'touch' && options.allowTouch === false)
      return

    cancelDrag?.()
    options.onPrepare?.(item)

    dragItem.value = item
    velocityX = 0
    velocityY = 0
    const startX = event.clientX
    const startY = event.clientY
    dragPos.x = startX
    dragPos.y = startY
    dragScale.value = baseScale

    function animate() {
      dragRotation.value += (clamp(velocityX * 2.5, -30, 30) - dragRotation.value) * 0.28
      dragTiltX.value += (clamp(velocityX * 1.9, -24, 24) - dragTiltX.value) * 0.28
      dragTiltY.value += (clamp(-velocityY * 2.2, -26, 26) - dragTiltY.value) * 0.28
      velocityX *= 0.78
      velocityY *= 0.78

      if (isDragging.value) {
        vfx.dragTrail({
          x: dragPos.x,
          y: dragPos.y,
          tone,
          boosted: isOverTarget.value,
        })
      }

      frame = requestAnimationFrame(animate)
    }

    function updateHover(x: number, y: number): TTarget | null {
      const target = options.resolveTarget(x, y, item) ?? null
      isOverTarget.value = Boolean(target)
      options.onHoverChange?.(target)

      return target
    }

    function move(next: PointerEvent) {
      if (next.pointerId !== event.pointerId)
        return

      if (!isDragging.value && Math.hypot(next.clientX - startX, next.clientY - startY) < DRAG_THRESHOLD_PX)
        return

      if (!isDragging.value) {
        isDragging.value = true
        document.body.classList.add('dragging-active')
        options.onDragStart?.(item)
        frame = requestAnimationFrame(animate)
      }

      velocityX = next.clientX - dragPos.x
      velocityY = next.clientY - dragPos.y
      dragPos.x = next.clientX
      dragPos.y = next.clientY

      updateHover(next.clientX, next.clientY)
      vfx.dragTrail({
        x: next.clientX,
        y: next.clientY,
        tone,
        boosted: isOverTarget.value,
      })
    }

    function cleanup() {
      if (frame !== undefined)
        cancelAnimationFrame(frame)

      frame = undefined
      document.body.classList.remove('dragging-active')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', handleCancel)
      window.removeEventListener('blur', cleanup)

      isDragging.value = false
      isOverTarget.value = false
      dragItem.value = null
      dragRotation.value = 0
      dragTiltX.value = 0
      dragTiltY.value = 0
      dragScale.value = baseScale
      options.onHoverChange?.(null)
      cancelDrag = undefined
    }

    function handleCancel(next: PointerEvent) {
      if (next.pointerId === event.pointerId)
        cleanup()
    }

    function end(next: PointerEvent) {
      if (next.pointerId !== event.pointerId)
        return

      if (isDragging.value) {
        const target = options.resolveTarget(next.clientX, next.clientY, item) ?? null
        const placed = target
          ? options.onDrop(item, target, { x: next.clientX, y: next.clientY })
          : false

        playUiSound(placed ? options.sounds?.place ?? 'place' : options.sounds?.miss ?? 'remove')

        if (!placed) {
          vfx.dragBurst({
            x: next.clientX,
            y: next.clientY,
            char: item.char,
            tone,
            outcome: 'miss',
          })
        }
        else if (options.emitPlaceBurst) {
          vfx.dragBurst({
            x: next.clientX,
            y: next.clientY,
            char: item.char,
            tone,
            outcome: 'place',
          })
        }

        swallowNextClick()
      }

      cleanup()
    }

    cancelDrag = cleanup
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', handleCancel)
    window.addEventListener('blur', cleanup)
  }

  onBeforeUnmount(() => {
    cancelDrag?.()
    clearTimeout(clickTimer)
    window.removeEventListener('click', suppressTrailingClick, true)
  })

  return {
    isDragging,
    isOverTarget,
    dragItem,
    dragPos,
    dragRotation,
    dragTiltX,
    dragTiltY,
    dragScale,
    onPointerDown,
    cancel,
  }
}
