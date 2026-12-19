<script setup lang="ts">
import { QI_FOG_PALETTES } from '~/01.kit/kit-scene-background/model/qi-fog-palettes'
import KitSceneBackground from '~/01.kit/kit-scene-background/ui/kit-scene-background.vue'
import { useSceneMotion } from '~/02.shared/composables/use-scene-motion'
import { useUiStore } from '~/02.shared/stores/ui.store'
import amuletBg from '../assets/amulet-bg.webp'

const amulet = useAmuletStore()
const ui = useUiStore()
const { atmosphere } = useSceneMotion()
</script>

<template>
  <KitSceneBackground
    class="amulet-background"
    :image="amuletBg"
    scene="amulet"
    :pulse="amulet.slots.filter(Boolean).length"
    :active="atmosphere && ui.currentScreen === 'amulet'"
    :palette="QI_FOG_PALETTES.cinnabar"
  />
</template>

<style scoped>
.amulet-background :deep(.scene-background-near) {
  opacity: 0.65;
  mask-image:
    linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.85) 10%, transparent 24%),
    linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.88) 14%, transparent 32%),
    linear-gradient(
      to right,
      #000 0%,
      rgba(0, 0, 0, 0.85) 13%,
      transparent 24%,
      transparent 76%,
      rgba(0, 0, 0, 0.85) 87%,
      #000 100%
    );
  mask-repeat: no-repeat;
  mask-size: 100% 100%;
}

.amulet-background :deep(.scene-background-vignette) {
  background:
    radial-gradient(ellipse at 50% 48%, rgba(196, 126, 44, 0.1) 0%, transparent 52%, rgba(18, 8, 4, 0.45) 100%),
    linear-gradient(
      180deg,
      rgba(16, 11, 7, 0.46) 0%,
      rgba(16, 11, 7, 0.1) 24%,
      rgba(16, 11, 7, 0.08) 72%,
      rgba(12, 8, 5, 0.56) 100%
    );
}
</style>
