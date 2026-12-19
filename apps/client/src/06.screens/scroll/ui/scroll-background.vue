<script setup lang="ts">
import { QI_FOG_PALETTES } from '~/01.kit/kit-scene-background/model/qi-fog-palettes'
import KitSceneBackground from '~/01.kit/kit-scene-background/ui/kit-scene-background.vue'
import { useSceneMotion } from '~/02.shared/composables/use-scene-motion'
import { useUiStore } from '~/02.shared/stores/ui.store'
import scrollBg from '../assets/background.webp'

const emit = defineEmits<{
  settled: []
}>()

const ui = useUiStore()
const { atmosphere } = useSceneMotion()
</script>

<template>
  <KitSceneBackground
    class="scroll-background"
    :image="scrollBg"
    scene="scroll"
    :active="atmosphere && ui.currentScreen === 'scroll'"
    :palette="QI_FOG_PALETTES.sage"
    :fog-quality="{ resolution: 0.35, maxFps: 30 }"
    @settled="emit('settled')"
  />
</template>

<style scoped>
.scroll-background :deep(.scene-background-plate) {
  filter: brightness(0.66) saturate(0.65);
}

.scroll-background :deep(.scene-background-far) {
  opacity: 0.62;
}

.scroll-background :deep(.scene-background-near) {
  opacity: 0.38;
  /* Keep the nearby foliage and lower shoreline in front of the mist. */
  mask-image:
    linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.85) 12%, transparent 38%),
    linear-gradient(to right, #000 0%, transparent 23%, transparent 80%, #000 100%);
  mask-repeat: no-repeat;
  mask-size: 100% 100%;
}

.scroll-background :deep(.scene-background-vignette) {
  background: radial-gradient(ellipse at 50% 45%, transparent 25%, rgba(10, 18, 13, 0.5) 100%);
}
</style>
