export type ScreenName = 'shop' | 'game' | 'writing' | 'scroll'

export const useUiStore = defineStore('ui', () => {
  const currentScreen = ref<ScreenName>('shop')

  const screens: ScreenName[] = ['shop', 'game', 'writing', 'scroll']

  const currentScreenIndex = computed(() => screens.indexOf(currentScreen.value))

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
    currentScreen,
    screens,
    currentScreenIndex,
    setScreen,
    nextScreen,
    prevScreen,
  }
})
