<script setup lang="ts">
import { Vector3 } from 'three'
import { useUiStore } from '~/02.shared/stores/ui.store'

const uiStore = useUiStore()
const position = new Vector3(-2, 0, 0)

function onClick() {
  uiStore.toggleCrafting()
}
</script>

<template>
  <TresGroup :position="position">
    <TresMesh @click="onClick">
      <TresCylinderGeometry :args="[1, 1, 1.5, 32]" />
      <TresMeshStandardMaterial color="#2E8B57" />
    </TresMesh>
  </TresGroup>
</template>
