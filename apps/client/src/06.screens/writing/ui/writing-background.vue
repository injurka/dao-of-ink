<script setup lang="ts">
import { QI_FOG_PALETTES } from '~/03.scene/scroll/lib/create-qi-fog-mesh'
import { useQiFog } from '~/03.scene/scroll/lib/use-qi-fog'
import writingBg from '../assets/writing-bg.png'

const pixiHost = useTemplateRef<HTMLElement>('pixiHost')
useQiFog(pixiHost, {
  activeScreen: 'writing',
  palette: QI_FOG_PALETTES.azure,
})
</script>

<template>
  <div aria-hidden="true" class="writing-background pointer-events-none absolute inset-0 z-0 overflow-hidden">
    <img
      :src="writingBg"
      alt=""
      class="absolute inset-0 z-0 h-full w-full object-cover object-bottom select-none"
    >
    <div ref="pixiHost" class="writing-fog-host absolute inset-0 z-[1]" />
    <img
      :src="writingBg"
      alt=""
      class="writing-foreground absolute inset-0 z-[2] h-full w-full object-cover object-bottom select-none"
    >
    <div class="writing-vignette absolute inset-0 z-[3]" />
  </div>
</template>

<style scoped>
.writing-fog-host :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}

.writing-foreground {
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

.writing-vignette {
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
