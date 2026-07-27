<script setup lang="ts">
import { useLoop } from '@tresjs/core'
import { Euler, Vector3 } from 'three'

import fragmentShader from '../shaders/ink-shader.frag?raw'
import vertexShader from '../shaders/ink-shader.vert?raw'

const { onBeforeRender } = useLoop()

const materialRef = ref()

const uniforms = {
  uTime: { value: 0 },
}

const position = new Vector3(2, 0.01, -2)
const rotation = new Euler(-Math.PI / 2, 0, 0)

onBeforeRender(({ elapsed }: { elapsed: number }) => {
  if (materialRef.value) {
    materialRef.value.uniforms.uTime.value = elapsed
  }
})
</script>

<template>
  <TresMesh :position="position" :rotation="rotation">
    <TresPlaneGeometry :args="[3, 3, 32, 32]" />
    <TresShaderMaterial
      ref="materialRef"
      :fragment-shader="fragmentShader"
      :vertex-shader="vertexShader"
      :uniforms="uniforms"
      transparent
    />
  </TresMesh>
</template>
