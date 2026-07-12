<script setup lang="ts">
import type { Character } from '~/shared/types'
import { onMounted } from 'vue'
import dictionaryData from '~/data/dictionary.json'
import { useDictionaryStore } from '~/shared/store/dictionary-store'
import { useResearchStore } from '~/shared/store/research-store'
import HexBoard from './research/hex-board.vue'
import ScrollSelector from './research/scroll-selector.vue'
import SuccessOverlay from './research/success-overlay.vue'

const researchStore = useResearchStore()
const dictionaryStore = useDictionaryStore()

onMounted(() => {
  if (dictionaryStore.characters.length === 0) {
    dictionaryStore.loadDictionary(dictionaryData as Character[])
  }
  researchStore.loadSavedLayouts()
})
</script>

<template>
  <div class="research-desk-layout">
    <ScrollSelector />
    <HexBoard />
    <SuccessOverlay />
  </div>
</template>

<style scoped lang="scss">
.research-desk-layout {
  display: flex;
  width: 100%;
  height: 100%;
  background: #1c150f;
  overflow: hidden;
  position: relative;
}
</style>
