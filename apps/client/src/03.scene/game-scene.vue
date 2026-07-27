<script setup lang="ts">
import { TresCanvas } from '@tresjs/core'
import { BasicShadowMap, NoToneMapping, SRGBColorSpace, Vector3 } from 'three'

import AlchemyTableMesh from './entities/alchemy-table/ui/alchemy-table-mesh.vue'
import ChestMesh from './entities/chest/ui/chest-mesh.vue'
import InkPoolMesh from './entities/ink-pool/ui/ink-pool-mesh.vue'

const gl = {
  clearColor: '#1e293b',
  shadows: true,
  alpha: false,
  shadowMapType: BasicShadowMap,
  outputColorSpace: SRGBColorSpace,
  toneMapping: NoToneMapping,
}
const cameraPosition = new Vector3(0, 5, 10)
const cameraLookAt = new Vector3(0, 0, 0)
const lightPosition = new Vector3(5, 5, 5)
const viewSize = 10
const camArgs = ref<[number, number, number, number, number, number]>([-1, 1, 1, -1, 0.1, 1000])

onMounted(() => {
  updateCamera()
  window.addEventListener('resize', updateCamera)
})
onUnmounted(() => {
  window.removeEventListener('resize', updateCamera)
})

function updateCamera() {
  const aspect = window.innerWidth / window.innerHeight
  camArgs.value = [
    (-viewSize * aspect) / 2,
    (viewSize * aspect) / 2,
    viewSize / 2,
    -viewSize / 2,
    0.1,
    1000,
  ]
}
</script>

<template>
  <TresCanvas v-bind="gl">
    <TresOrthographicCamera
      make-default
      :position="cameraPosition"
      :look-at="cameraLookAt"
      :args="camArgs"
    />

    <!-- Освещение -->
    <TresAmbientLight :intensity="0.5" />
    <TresDirectionalLight :position="lightPosition" :intensity="1" cast-shadow />

    <!-- Земля -->
    <TresMesh :rotation="[-Math.PI / 2, 0, 0]" receive-shadow>
      <TresPlaneGeometry :args="[20, 20]" />
      <TresMeshStandardMaterial color="#334155" />
    </TresMesh>

    <!-- Интерактивные сущности -->
    <ChestMesh />
    <AlchemyTableMesh />
    <InkPoolMesh />
  </TresCanvas>
</template>
