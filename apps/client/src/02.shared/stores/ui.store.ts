export type ScreenName = 'game' | 'writing' | 'scroll'

export const useUiStore = defineStore('ui', () => {
  const isInventoryOpen = ref(false)
  const isCraftingOpen = ref(false)
  const currentScreen = ref<ScreenName>('game')

  const screens: ScreenName[] = ['game', 'writing', 'scroll']

  const currentScreenIndex = computed(() => screens.indexOf(currentScreen.value))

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

  function setScreen(screen: ScreenName) {
    currentScreen.value = screen
  }

  function nextScreen() {
    const idx = currentScreenIndex.value
    if (idx < screens.length - 1) {
      currentScreen.value = screens[idx + 1]
    }
  }

  function prevScreen() {
    const idx = currentScreenIndex.value
    if (idx > 0) {
      currentScreen.value = screens[idx - 1]
    }
  }

  return {
    isInventoryOpen,
    isCraftingOpen,
    currentScreen,
    screens,
    currentScreenIndex,
    toggleInventory,
    toggleCrafting,
    closeAllWindows,
    setScreen,
    nextScreen,
    prevScreen,
  }
})
