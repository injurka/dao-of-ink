import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const isInventoryOpen = ref(false)
  const isCraftingOpen = ref(false)

  function toggleInventory(value?: boolean) {
    if (value !== undefined) {
      isInventoryOpen.value = value
    }
    else {
      isInventoryOpen.value = !isInventoryOpen.value
    }
  }

  function toggleCrafting(value?: boolean) {
    if (value !== undefined) {
      isCraftingOpen.value = value
    }
    else {
      isCraftingOpen.value = !isCraftingOpen.value
    }
  }

  function closeAllWindows() {
    isInventoryOpen.value = false
    isCraftingOpen.value = false
  }

  return {
    isInventoryOpen,
    isCraftingOpen,
    toggleInventory,
    toggleCrafting,
    closeAllWindows,
  }
})
