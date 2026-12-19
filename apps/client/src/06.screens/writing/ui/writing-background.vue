<script setup lang="ts">
import { QI_FOG_PALETTES } from '~/01.kit/kit-scene-background/model/qi-fog-palettes'
import KitSceneBackground from '~/01.kit/kit-scene-background/ui/kit-scene-background.vue'
import { useSceneMotion } from '~/02.shared/composables/use-scene-motion'
import { useUiStore } from '~/02.shared/stores/ui.store'
import writingBg from '../assets/writing-bg.webp'

const ui = useUiStore()
const { atmosphere } = useSceneMotion()
</script>

<template>
  <KitSceneBackground
    class="writing-background"
    :image="writingBg"
    scene="writing"
    :active="atmosphere && ui.currentScreen === 'writing'"
    :palette="QI_FOG_PALETTES.azure"
  />
</template>

<style scoped>
.writing-background :deep(.scene-background-plate) {
  object-position: bottom;
}

.writing-background :deep(.scene-background-near) {
  opacity: 0.62;
  mask-image:
    linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.88) 14%, transparent 32%),
    linear-gradient(
      to right,
      #000 0%,
      rgba(0, 0, 0, 0.85) 14%,
      transparent 26%,
      transparent 76%,
      rgba(0, 0, 0, 0.85) 88%,
      #000 100%
    );
  mask-repeat: no-repeat;
  mask-size: 100% 100%;
}

.writing-background :deep(.scene-background-vignette) {
  background:
    radial-gradient(ellipse at 50% 45%, transparent 30%, rgba(4, 12, 30, 0.45) 100%),
    linear-gradient(
      180deg,
      rgba(5, 14, 34, 0.48) 0%,
      rgba(5, 14, 34, 0.08) 24%,
      rgba(5, 14, 34, 0.04) 72%,
      rgba(4, 10, 26, 0.52) 100%
    );
}
</style>
