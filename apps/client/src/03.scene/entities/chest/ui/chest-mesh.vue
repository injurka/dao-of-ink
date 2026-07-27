<script setup lang="ts">
import { Vector3 } from 'three'
import { useUiStore } from '~/02.shared/stores/ui.store'

const uiStore = useUiStore()
const position = new Vector3(2, 0, 0)

function onClick() {
  uiStore.toggleInventory()
}
</script>

<template>
  <TresGroup :position="position">
    <TresMesh @click="onClick">
      <TresBoxGeometry :args="[1, 1, 1]" />
      <TresMeshStandardMaterial color="#8B4513" />
    </TresMesh>
  </TresGroup>
</template>
