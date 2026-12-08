import type { CharacterData } from '@dao-of-ink/data'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useResearchStore } from '~/04.features/research/model/research.store'

export interface BurstEvent {
  x: number
  y: number
  char: string
  timestamp: number
}

export function useScrollDrag() {
  const store = useResearchStore()
  const isPointerDragging = ref(false)
  const dragChar = ref<CharacterData | null>(null)
  const dragPos = reactive({ x: 0, y: 0 })
  const dragRotation = ref(0)
  const dragTiltX = ref(0)
  const dragTiltY = ref(0)
  const dragScale = ref(1)
  const burstEvent = ref<BurstEvent | null>(null)
  let cancelDrag: (() => void) | undefined
  let frame: number | undefined
  let velocityX = 0
  let velocityY = 0
  let clickTimer: ReturnType<typeof setTimeout> | undefined

  function findNode(x: number, y: number) {
    const element = document.elementFromPoint(x, y)?.closest('[data-node-id]')
    const node = store.activeGrid.find(node => node.id === element?.getAttribute('data-node-id'))

    return node?.type === 'empty' && !store.isFinished ? node : undefined
  }

  function onPointerDown(event: PointerEvent, item: CharacterData) {
    if (event.button !== 0 && event.pointerType === 'mouse')
      return

    cancelDrag?.()

    // Touch keeps native scrolling; placement uses the symbol chooser.
    if (event.pointerType === 'touch')
      return

    store.selectedTablet = item.char
    dragChar.value = item
    velocityX = velocityY = 0
    const start = { x: event.clientX, y: event.clientY }
    function animate() {
      dragRotation.value += (Math.max(-45, Math.min(45, velocityX * 3.5)) - dragRotation.value) * 0.3
      dragTiltX.value += (Math.max(-30, Math.min(30, velocityX * 2.2)) - dragTiltX.value) * 0.3
      dragTiltY.value += (Math.max(-35, Math.min(35, -velocityY * 3)) - dragTiltY.value) * 0.3
      velocityX *= 0.8
      velocityY *= 0.8
      frame = requestAnimationFrame(animate)
    }
    dragPos.x = start.x
    dragPos.y = start.y

    function move(next: PointerEvent) {
      if (next.pointerId !== event.pointerId)
        return

      if (!isPointerDragging.value && Math.hypot(next.clientX - start.x, next.clientY - start.y) < 5)
        return

      if (!isPointerDragging.value)
        frame = requestAnimationFrame(animate)

      isPointerDragging.value = true
      dragScale.value = 0.65
      velocityX = next.clientX - dragPos.x
      velocityY = next.clientY - dragPos.y
      dragPos.x = next.clientX
      dragPos.y = next.clientY
      store.hoveredNodeId = findNode(next.clientX, next.clientY)?.id ?? null
    }

    function cleanup() {
      if (frame !== undefined)
        cancelAnimationFrame(frame)

      frame = undefined
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('blur', cleanup)
      isPointerDragging.value = false
      dragChar.value = null
      dragRotation.value = dragTiltX.value = dragTiltY.value = 0
      dragScale.value = 1
      store.hoveredNodeId = null
      cancelDrag = undefined
    }

    function cancel(next: PointerEvent) {
      if (next.pointerId === event.pointerId)
        cleanup()
    }

    function end(next: PointerEvent) {
      if (next.pointerId !== event.pointerId)
        return

      if (isPointerDragging.value) {
        const node = findNode(next.clientX, next.clientY)
        const action = node ? store.handleNodeDrop(item.char, node) : null

        if (action)
          playUiSound(action)
        else
          burstEvent.value = { x: next.clientX, y: next.clientY, char: item.char, timestamp: Date.now() }

        // The pointer drop already handled placement; swallow the following click.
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

  function suppressClick(event: MouseEvent) {
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  onBeforeUnmount(() => {
    cancelDrag?.()
    clearTimeout(clickTimer)
    window.removeEventListener('click', suppressClick, true)
  })
  watch(() => store.activeGrid, () => cancelDrag?.())

  return {
    isPointerDragging,
    dragChar,
    dragPos,
    dragRotation,
    dragTiltX,
    dragTiltY,
    dragScale,
    burstEvent,
    onPointerDown,
  }
}
