<script setup lang="ts">
import { QI_FOG_PALETTES } from '~/03.scene/scroll/lib/create-qi-fog-mesh'
import { useQiFog } from '~/03.scene/scroll/lib/use-qi-fog'
import alchemyBg from '../assets/alchemy-bg.png'

const pixiHost = useTemplateRef<HTMLElement>('pixiHost')
useQiFog(pixiHost, {
  activeScreen: 'game',
  palette: QI_FOG_PALETTES.cinnabar,
})
</script>

<template>
  <div aria-hidden="true" class="alchemy-background pointer-events-none absolute inset-0 z-0 overflow-hidden">
    <img
      :src="alchemyBg"
      alt=""
      class="absolute inset-0 z-0 h-full w-full object-cover object-center select-none"
    >
    <div ref="pixiHost" class="alchemy-fog-host absolute inset-0 z-[1]" />
    <img
      :src="alchemyBg"
      alt=""
      class="alchemy-foreground absolute inset-0 z-[2] h-full w-full object-cover object-center select-none"
    >
    <div class="alchemy-vignette absolute inset-0 z-[3]" />
  </div>
</template>

<style scoped>
.alchemy-fog-host :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}

.alchemy-foreground {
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

.alchemy-vignette {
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
