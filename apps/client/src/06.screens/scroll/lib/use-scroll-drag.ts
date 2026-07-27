import type { CharacterData } from '@dao-of-ink/data'
import gsap from 'gsap'
import { useResearchStore } from '~/04.features/research/model/research.store'

export interface BurstEvent {
  x: number
  y: number
  char: string
  timestamp: number
}

export function useScrollDrag() {
  const researchStore = useResearchStore()

  const isPointerDragging = ref(false)
  const dragChar = ref<CharacterData | null>(null)
  const dragPos = reactive({ x: 0, y: 0 })
  const dragRotation = ref(0)
  const dragTiltX = ref(0)
  const dragTiltY = ref(0)
  const dragScale = ref(1)

  // Canvas Burst Event Trigger
  const burstEvent = ref<BurstEvent | null>(null)

  watch(isPointerDragging, (dragging) => {
    if (dragging) {
      document.body.classList.add('dragging-active')
    }
    else {
      document.body.classList.remove('dragging-active')
    }
  })

  let startX = 0
  let startY = 0
  let lastX = 0
  let lastY = 0
  let velX = 0
  let velY = 0
  let animFrameId: number | null = null

  function updatePhysics() {
    if (!isPointerDragging.value)
      return

    // Aggressive & Dramatic 3D Spatial Pendulum Physics
    const targetRotZ = Math.max(-48, Math.min(48, velX * 3.8))
    const targetRotX = Math.max(-36, Math.min(36, -velY * 3.2))
    const targetRotY = Math.max(-32, Math.min(32, velX * 2.5))

    // High responsiveness spring lerp
    dragRotation.value += (targetRotZ - dragRotation.value) * 0.35
    dragTiltY.value += (targetRotX - dragTiltY.value) * 0.35
    dragTiltX.value += (targetRotY - dragTiltX.value) * 0.35

    // Smooth inertia damping
    velX *= 0.82
    velY *= 0.82

    animFrameId = requestAnimationFrame(updatePhysics)
  }

  function triggerBurstEffect(x: number, y: number, symbol: string) {
    burstEvent.value = {
      x,
      y,
      char: symbol,
      timestamp: Date.now(),
    }
  }

  function onPointerDown(e: PointerEvent, item: CharacterData) {
    if (e.button !== 0 && e.pointerType === 'mouse')
      return

    researchStore.selectedTablet = item.char
    dragChar.value = item
    startX = e.clientX
    startY = e.clientY
    lastX = e.clientX
    lastY = e.clientY
    velX = 0
    velY = 0
    dragPos.x = e.clientX
    dragPos.y = e.clientY

    const onPointerMove = (moveEv: PointerEvent) => {
      const dist = Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY)
      if (!isPointerDragging.value && dist > 4) {
        isPointerDragging.value = true
        dragScale.value = 1
        gsap.to(dragScale, { value: 1.35, duration: 0.22, ease: 'back.out(2.2)' })
        if (!animFrameId) {
          animFrameId = requestAnimationFrame(updatePhysics)
        }
      }

      if (isPointerDragging.value) {
        const dx = moveEv.clientX - lastX
        const dy = moveEv.clientY - lastY
        lastX = moveEv.clientX
        lastY = moveEv.clientY

        velX = dx
        velY = dy

        dragPos.x = moveEv.clientX
        dragPos.y = moveEv.clientY

        // Find node under pointer
        const targetEl = document.elementFromPoint(moveEv.clientX, moveEv.clientY)
        const nodeEl = targetEl?.closest('[data-node-id]')
        const nodeId = nodeEl?.getAttribute('data-node-id') || null
        researchStore.hoveredNodeId = nodeId
      }
    }

    const onPointerUp = (upEv: PointerEvent) => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      if (animFrameId) {
        cancelAnimationFrame(animFrameId)
        animFrameId = null
      }

      if (isPointerDragging.value && dragChar.value) {
        const targetEl = document.elementFromPoint(upEv.clientX, upEv.clientY)
        const nodeEl = targetEl?.closest('[data-node-id]')
        const nodeId = nodeEl?.getAttribute('data-node-id')

        let placed = false
        if (nodeId) {
          const targetNode = researchStore.activeGrid.find(n => n.id === nodeId)
          if (targetNode && targetNode.type === 'empty' && !researchStore.isFinished) {
            researchStore.handleNodeDrop(dragChar.value.char, targetNode)
            placed = true
          }
        }

        // If missed target node, trigger canvas ink burst!
        if (!placed) {
          triggerBurstEffect(upEv.clientX, upEv.clientY, dragChar.value.char)
        }
      }

      isPointerDragging.value = false
      dragChar.value = null
      dragRotation.value = 0
      dragTiltX.value = 0
      dragTiltY.value = 0
      researchStore.hoveredNodeId = null
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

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
