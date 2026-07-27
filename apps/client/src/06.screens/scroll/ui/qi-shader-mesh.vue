<script setup lang="ts">
import { useLoop } from '@tresjs/core'
import { shallowRef } from 'vue'
import vertexShader from '../shaders/qi-shader.vert?raw'
import fragmentShader from '../shaders/qi-shader.frag?raw'

const { onBeforeRender } = useLoop()

const shaderMat = shallowRef()
const uniforms = {
  uTime: { value: 0 },
}

onBeforeRender(({ elapsed }) => {
  if (shaderMat.value) {
    shaderMat.value.uniforms.uTime.value = elapsed
  }
})
</script>

<template>
  <TresMesh>
    <TresPlaneGeometry :args="[20, 20]" />
    <TresShaderMaterial
      ref="shaderMat"
      :vertex-shader="vertexShader"
      :fragment-shader="fragmentShader"
      :uniforms="uniforms"
    />
  </TresMesh>
</template>
