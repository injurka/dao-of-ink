import { useUiStore } from '~/02.shared/stores/ui.store'

export function useWheelNavigation() {
  const uiStore = useUiStore()
  let isWheelCooldown = false

  function handleWheel(event: WheelEvent) {
    if (event.defaultPrevented || document.querySelector('dialog[open], [role="dialog"]') || (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable=true]')))
      return

    if (event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault()

      if (isWheelCooldown)
        return

      if (Math.abs(event.deltaY) > 10) {
        isWheelCooldown = true

        if (event.deltaY > 0) {
          uiStore.nextScreen()
        }
        else if (event.deltaY < 0) {
          uiStore.prevScreen()
        }

        setTimeout(() => {
          isWheelCooldown = false
        }, 450)
      }
    }
  }

  onMounted(() => {
    window.addEventListener('wheel', handleWheel, { passive: false })
  })

  onUnmounted(() => {
    window.removeEventListener('wheel', handleWheel)
  })
}
