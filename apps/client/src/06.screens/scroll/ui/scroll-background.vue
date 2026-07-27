<script setup lang="ts">
import { TresCanvas } from '@tresjs/core'
import { BasicShadowMap, NoToneMapping, SRGBColorSpace } from 'three'
import QiShaderMesh from './qi-shader-mesh.vue'

const gl = {
  clearColor: '#000000',
  shadows: true,
  alpha: false,
  shadowMapType: BasicShadowMap,
  outputColorSpace: SRGBColorSpace,
  toneMapping: NoToneMapping,
  useLegacyLights: false,
}
</script>

<template>
  <TresCanvas v-bind="gl">
    <TresOrthographicCamera :position-z="5" :zoom="1" />
    <QiShaderMesh />
  </TresCanvas>
</template>
