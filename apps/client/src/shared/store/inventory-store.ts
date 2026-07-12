import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useInventoryStore = defineStore('inventory', () => {
  // State
  const tablets = ref<string[]>([])
  const amulets = ref<string[]>([])

  // Actions
  function addTablet(tablet: string) {
    tablets.value.push(tablet)
  }

  function removeTablet(tablet: string) {
    const index = tablets.value.indexOf(tablet)
    if (index !== -1) {
      tablets.value.splice(index, 1)
    }
  }

  function addAmulet(amulet: string) {
    amulets.value.push(amulet)
  }

  function removeAmulet(amulet: string) {
    const index = amulets.value.indexOf(amulet)
    if (index !== -1) {
      amulets.value.splice(index, 1)
    }
  }

  return {
    tablets,
    amulets,
    addTablet,
    removeTablet,
    addAmulet,
    removeAmulet,
  }
})
