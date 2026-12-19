<script setup lang="ts">
import type { UseQiFogOptions } from '../lib/use-qi-fog'
import type { QiFogPalette } from '../model/qi-fog-palettes'
import { useQiFog } from '../lib/use-qi-fog'
import KitSceneAir from './kit-scene-air.vue'

interface Props {
  scene: 'amulet' | 'writing' | 'scroll'
  pulse?: number
  image: string
  active: boolean
  palette: QiFogPalette
  fogQuality?: UseQiFogOptions['quality']
}

const props = defineProps<Props>()
const emit = defineEmits<{
  settled: []
}>()

const fogHost = useTemplateRef<HTMLElement>('fogHost')

const { isReady, error } = useQiFog(fogHost, {
  isActive: () => props.active,
  pulse: () => props.pulse ?? 0,
  palette: props.palette,
  quality: props.fogQuality,
})

watch([isReady, error], ([ready, failure]) => {
  if (ready || failure)
    emit('settled')
}, { immediate: true })
</script>

<template>
  <div
    aria-hidden="true"
    class="scene-background pointer-events-none absolute inset-0 overflow-hidden"
  >
    <img
      :src="image"
      alt=""
      class="scene-background-plate scene-background-far"
    >
    <div
      ref="fogHost"
      class="scene-background-fog"
    />
    <img
      :src="image"
      alt=""
      class="scene-background-plate scene-background-near"
    >
    <div class="scene-background-vignette" />
    <KitSceneAir :scene="scene" />
  </div>
</template>

<style scoped>
/* Слои фона: дальний план → туман Ци на канве Pixi → ближний план → виньетка. */
.scene-background {
  isolation: isolate;
}

.scene-background-plate,
.scene-background-fog,
.scene-background-vignette {
  position: absolute;
  inset: 0;
}

.scene-background-plate {
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
}

.scene-background-far {
  z-index: 0;
}

.scene-background-fog {
  z-index: 1;
}

.scene-background-near {
  z-index: 2;
}

.scene-background-vignette {
  z-index: 3;
}

.scene-background-fog :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
