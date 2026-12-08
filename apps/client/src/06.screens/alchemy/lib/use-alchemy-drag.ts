import type { CharacterData } from '@dao-of-ink/data'
import { playUiSound } from '~/02.shared/lib/ui-sound'

export interface AlchemyDragOptions {
  onDropOnTable: (item: CharacterData) => boolean
}

export function useAlchemyDrag(options: AlchemyDragOptions) {
  const isDragging = ref(false)
  const isOverDropzone = ref(false)
  const dragItem = ref<CharacterData | null>(null)
  const dragPos = reactive({ x: 0, y: 0 })
  const dragRotation = ref(0)

  let cancelDrag: (() => void) | undefined
  let frame: number | undefined
  let velocityX = 0
  let clickTimer: ReturnType<typeof setTimeout> | undefined

  function isPointInDropzone(x: number, y: number): boolean {
    return Boolean(document.elementFromPoint(x, y)?.closest('[data-alchemy-dropzone]'))
  }

  function suppressClick(event: MouseEvent) {
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  function onPointerDown(event: PointerEvent, item: CharacterData) {
    if (event.button !== 0 && event.pointerType === 'mouse')
      return

    if (event.pointerType === 'touch')
      return

    cancelDrag?.()

    dragItem.value = item
    velocityX = 0
    const startX = event.clientX
    const startY = event.clientY
    dragPos.x = startX
    dragPos.y = startY

    function animate() {
      dragRotation.value += (Math.max(-28, Math.min(28, velocityX * 2.4)) - dragRotation.value) * 0.28
      velocityX *= 0.78
      frame = requestAnimationFrame(animate)
    }

    function move(next: PointerEvent) {
      if (next.pointerId !== event.pointerId)
        return

      if (!isDragging.value && Math.hypot(next.clientX - startX, next.clientY - startY) < 6)
        return

      if (!isDragging.value) {
        isDragging.value = true
        document.body.classList.add('dragging-active')
        frame = requestAnimationFrame(animate)
      }

      velocityX = next.clientX - dragPos.x
      dragPos.x = next.clientX
      dragPos.y = next.clientY
      isOverDropzone.value = isPointInDropzone(next.clientX, next.clientY)
    }

    function cleanup() {
      if (frame !== undefined)
        cancelAnimationFrame(frame)

      frame = undefined
      document.body.classList.remove('dragging-active')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('blur', cleanup)
      isDragging.value = false
      isOverDropzone.value = false
      dragItem.value = null
      dragRotation.value = 0
      cancelDrag = undefined
    }

    function cancel(next: PointerEvent) {
      if (next.pointerId === event.pointerId)
        cleanup()
    }

    function end(next: PointerEvent) {
      if (next.pointerId !== event.pointerId)
        return

      if (isDragging.value) {
        if (isPointInDropzone(next.clientX, next.clientY)) {
          const placed = options.onDropOnTable(item)
          playUiSound(placed ? 'place' : 'remove')
        }
        else {
          playUiSound('remove')
        }

        window.addEventListener('click', suppressClick, { capture: true, once: true })
        clearTimeout(clickTimer)
        clickTimer = setTimeout(() => window.removeEventListener('click', suppressClick, true), 0)
      }

      cleanup()
    }

    cancelDrag = cleanup
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('blur', cleanup)
  }

  onBeforeUnmount(() => {
    cancelDrag?.()
    clearTimeout(clickTimer)
    window.removeEventListener('click', suppressClick, true)
  })

  return {
    isDragging,
    isOverDropzone,
    dragItem,
    dragPos,
    dragRotation,
    onPointerDown,
  }
}
