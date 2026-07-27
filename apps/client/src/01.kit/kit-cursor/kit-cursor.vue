<script setup lang="ts">
import { useMouse } from '@vueuse/core'

const { x, y } = useMouse()

const isHoveringInteractive = ref(false)
const isPointerDown = ref(false)
const isDragging = ref(false)
const ringPos = reactive({ x: 0, y: 0 })
let rafId: number | null = null

onMounted(() => {
  ringPos.x = x.value
  ringPos.y = y.value
  rafId = requestAnimationFrame(updateRing)

  const checkDragging = () => {
    isDragging.value = document.body.classList.contains('dragging-active')
  }

  const observer = new MutationObserver(checkDragging)
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] })

  const onPointerOver = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null
    if (target?.closest('button, a, input, textarea, [role="button"], .interactive, .cursor-pointer')) {
      isHoveringInteractive.value = true
    }
    else {
      isHoveringInteractive.value = false
    }
  }

  const onDown = () => { isPointerDown.value = true }
  const onUp = () => { isPointerDown.value = false }

  window.addEventListener('mouseover', onPointerOver)
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)

  onUnmounted(() => {
    if (rafId)
      cancelAnimationFrame(rafId)
    observer.disconnect()
    window.removeEventListener('mouseover', onPointerOver)
    window.removeEventListener('pointerdown', onDown)
    window.removeEventListener('pointerup', onUp)
  })
})

function updateRing() {
  ringPos.x += (x.value - ringPos.x) * 0.35
  ringPos.y += (y.value - ringPos.y) * 0.35
  rafId = requestAnimationFrame(updateRing)
}
</script>

<template>
  <Teleport to="body">
    <!-- Custom Ink Cursor (Dot + Ring Outline) -->
    <div
      class="fixed inset-0 pointer-events-none z-50 overflow-hidden transition-opacity duration-200"
      :class="isDragging ? 'opacity-0' : 'opacity-100'"
    >
      <!-- Outer Ring with Amber Outline -->
      <div
        class="fixed rounded-full pointer-events-none transition-all duration-150 ease-out border border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.4)]"
        :class="[
          isHoveringInteractive ? 'w-8 h-8 -ml-4 -mt-4 border-amber-300 bg-amber-500/15' : 'w-6 h-6 -ml-3 -mt-3 bg-transparent',
          isPointerDown ? 'scale-75 bg-amber-500/25 border-amber-300' : 'scale-100',
        ]"
        :style="{
          left: `${ringPos.x}px`,
          top: `${ringPos.y}px`,
        }"
      />

      <!-- Inner Glowing Dot -->
      <div
        class="fixed w-2 h-2 -ml-1 -mt-1 rounded-full bg-amber-300 shadow-[0_0_8px_#f59e0b] pointer-events-none transition-transform duration-75"
        :class="isPointerDown ? 'scale-125 bg-amber-200' : 'scale-100'"
        :style="{
          left: `${x}px`,
          top: `${y}px`,
        }"
      />
    </div>
  </Teleport>
</template>
