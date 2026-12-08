<script setup lang="ts">
import { VfxEngine } from '../lib/vfx-engine'
import { registerVfxController } from '../model/use-vfx'

const hostRef = ref<HTMLDivElement | null>(null)

let engine: VfxEngine | null = null

onMounted(async () => {
  const host = hostRef.value

  if (!host)
    return

  const instance = new VfxEngine()
  engine = instance
  registerVfxController(instance)

  try {
    await instance.mount(host)
  }
  catch (cause) {
    console.warn('Не удалось инициализировать Pixi VFX-слой', cause)
  }
})

onBeforeUnmount(() => {
  registerVfxController(null)
  engine?.destroy()
  engine = null
})
</script>

<template>
  <div
    ref="hostRef"
    aria-hidden="true"
    class="pointer-events-none fixed inset-0 z-[95] overflow-hidden"
  />
</template>
