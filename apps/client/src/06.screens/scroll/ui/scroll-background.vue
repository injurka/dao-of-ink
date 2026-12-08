<script setup lang="ts">
import type { Mesh, MeshGeometry, Shader } from 'pixi.js'
import { onBeforeUnmount, watch } from 'vue'
import { createQiFogMesh, QI_FOG_PALETTES } from '~/03.scene/scroll/lib/create-qi-fog-mesh'
import { usePixiLayer } from '~/03.scene/scroll/lib/use-shared-pixi'

const { app, layer, isReady } = usePixiLayer('bgLayer')
let mesh: Mesh<MeshGeometry, Shader> | null = null
let stopTicker: (() => void) | undefined

const stopWatch = watch([isReady, app], ([ready, pixi]) => {
  if (!ready || !pixi || mesh)
    return

  const { mesh: fogMesh, uniforms } = createQiFogMesh(QI_FOG_PALETTES.sage)
  mesh = fogMesh
  layer.addChild(fogMesh)

  const startTime = performance.now()

  const animateFog = () => {
    uniforms.uniforms.uTime = (performance.now() - startTime) * 0.001
  }
  pixi.ticker.add(animateFog)
  stopTicker = () => pixi.ticker.remove(animateFog)
}, { immediate: true })

onBeforeUnmount(() => {
  stopWatch()
  stopTicker?.()

  if (mesh) {
    mesh.destroy()
    mesh = null
  }
})
</script>

<template>
  <div class="scroll-background-container" aria-hidden="true">
    <div class="landscape-layer landscape-distant" />
    <div class="landscape-layer landscape-foreground" />
    <div class="landscape-vignette" />
  </div>
</template>

<style lang="scss" scoped>
.scroll-background-container {
  // Let the shared Pixi canvas sit between the landscape planes.
  display: contents;
}

.landscape-layer,
.landscape-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.landscape-layer {
  background: url('../assets/background.png') center / cover no-repeat;
  filter: brightness(0.5) saturate(0.55);
}

.landscape-distant {
  z-index: 0;
  opacity: 0.48;
}

.landscape-foreground {
  z-index: 2;
  opacity: 0.38;
  // Keep the nearby foliage and lower shoreline in front of the mist.
  mask-image:
    linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.85) 12%, transparent 38%),
    linear-gradient(to right, #000 0%, transparent 23%, transparent 80%, #000 100%);
  mask-repeat: no-repeat;
  mask-size: 100% 100%;
}

.landscape-vignette {
  z-index: 3;
  background: radial-gradient(ellipse at 50% 45%, transparent 25%, rgba(10, 18, 13, 0.5) 100%);
}
</style>
