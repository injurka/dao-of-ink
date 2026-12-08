import { useMouse } from '@vueuse/core'
import { onMounted, onUnmounted, ref } from 'vue'

export function useKitCursor() {
  const { x, y } = useMouse()
  const isPointerDown = ref(false)
  const isDragging = ref(false)
  let draggingObserver: MutationObserver | undefined

  const checkDragging = () => {
    isDragging.value = document.body.classList.contains('dragging-active')
  }
  const onPointerDown = () => {
    isPointerDown.value = true
  }
  const onPointerUp = () => {
    isPointerDown.value = false
  }

  onMounted(() => {
    draggingObserver = new MutationObserver(checkDragging)
    draggingObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] })
    checkDragging()
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)
  })

  onUnmounted(() => {
    draggingObserver?.disconnect()
    window.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointerup', onPointerUp)
  })

  return { x, y, isPointerDown, isDragging }
}
