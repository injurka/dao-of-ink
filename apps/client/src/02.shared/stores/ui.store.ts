export type ScreenName = 'shop' | 'amulet' | 'writing' | 'scroll' | 'book'

interface DictionaryLookup {
  characterId: string
  returnScreen: ScreenName
  fromText: boolean
}

export const useUiStore = defineStore('ui', () => {
  const screens: ScreenName[] = ['shop', 'writing', 'amulet', 'scroll', 'book']

  const currentScreen = ref<ScreenName>('shop')
  const availableScreens = ref<ScreenName[]>([...screens])
  const navigationLockReason = ref<string | null>(null)
  const dictionaryLookup = shallowRef<DictionaryLookup | null>(null)
  const writingTargetId = ref<string | null>(null)
  const scrollTargetId = ref<string | null>(null)

  const currentScreenIndex = computed(() => screens.indexOf(currentScreen.value))
  const isNavigationLocked = computed(() => navigationLockReason.value !== null)

  function setNavigationLock(reason: string | null) {
    navigationLockReason.value = reason
  }

  function isScreenAvailable(screen: ScreenName) {
    return availableScreens.value.includes(screen)
  }

  function setScreen(screen: ScreenName, options?: { force?: boolean }) {
    if (!options?.force && isNavigationLocked.value && screen !== currentScreen.value)
      return

    if (!options?.force && !availableScreens.value.includes(screen))
      return

    if (screen !== 'book')
      dictionaryLookup.value = null

    currentScreen.value = screen
  }

  function setAvailableScreens(next: readonly ScreenName[]) {
    const filtered = screens.filter(screen => next.includes(screen))
    availableScreens.value = filtered.length > 0 ? filtered : ['scroll']

    if (!availableScreens.value.includes(currentScreen.value)) {
      dictionaryLookup.value = null
      currentScreen.value = availableScreens.value[0]
    }
  }

  function openDictionary(characterId: string, { fromText = false } = {}) {
    if (isNavigationLocked.value)
      return

    if (!fromText && !isScreenAvailable('book'))
      return

    dictionaryLookup.value = { characterId, returnScreen: currentScreen.value, fromText }
    setScreen('book', { force: fromText })
  }

  function returnFromDictionary() {
    if (dictionaryLookup.value)
      setScreen(dictionaryLookup.value.returnScreen)
  }

  function openWriting(characterId: string) {
    if (!isScreenAvailable('writing'))
      return

    writingTargetId.value = characterId
    setScreen('writing')
  }

  function takeWritingTarget() {
    const characterId = writingTargetId.value
    writingTargetId.value = null

    return characterId
  }

  function openScroll(characterId: string) {
    if (!isScreenAvailable('scroll'))
      return

    scrollTargetId.value = characterId
    setScreen('scroll')
  }

  function takeScrollTarget() {
    const characterId = scrollTargetId.value
    scrollTargetId.value = null

    return characterId
  }

  function nextScreen() {
    if (isNavigationLocked.value)
      return

    const visible = availableScreens.value
    const idx = visible.indexOf(currentScreen.value)

    if (idx !== -1 && idx < visible.length - 1)
      setScreen(visible[idx + 1])
  }

  function prevScreen() {
    if (isNavigationLocked.value)
      return

    const visible = availableScreens.value
    const idx = visible.indexOf(currentScreen.value)

    if (idx > 0)
      setScreen(visible[idx - 1])
  }

  return {
    currentScreen,
    availableScreens,
    navigationLockReason,
    isNavigationLocked,
    setNavigationLock,
    dictionaryLookup,
    writingTargetId,
    scrollTargetId,
    screens,
    currentScreenIndex,
    isScreenAvailable,
    setAvailableScreens,
    setScreen,
    openDictionary,
    returnFromDictionary,
    openWriting,
    takeWritingTarget,
    openScroll,
    takeScrollTarget,
    nextScreen,
    prevScreen,
  }
})
