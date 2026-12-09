import type { TutorialStep } from '@dao-of-ink/domain'
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import { getStudyChapterCounts, isStudyScrollDiscovered } from '@dao-of-ink/domain'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

export const useOnboardingStore = defineStore('onboarding', () => {
  const inventory = useInventoryStore()
  const ui = useUiStore()

  const step = computed<TutorialStep>(() => inventory.isLoaded ? inventory.tutorialStep : 'scroll')

  const isTutorialActive = computed(() => inventory.isLoaded && inventory.tutorialStep !== 'done')

  const isWritingFreeInk = computed(() => inventory.isLoaded && inventory.tutorialStep === 'write')

  const isMemoryWritingUnlocked = computed(() => inventory.isLoaded && inventory.tutorialStep === 'done' && inventory.day >= 2)

  const isAmuletUnlocked = computed(() => inventory.isLoaded && (inventory.ownedFormulaIds.length > 0 || inventory.craftedAmulets.length > 0))

  const isScrollUnlocked = computed(() => {
    if (!inventory.isLoaded)
      return false

    if (inventory.tutorialStep === 'scroll' || inventory.ownedScrollIds.length > 0 || inventory.completedScrollIds.length > 0 || inventory.discoveredScreens.includes('scroll'))
      return true

    const counts = getStudyChapterCounts(allCharacters, new Set(inventory.unlockedCharacters))

    return mysteryScrolls.some(scroll => isStudyScrollDiscovered(scroll, counts))
  })

  const isBookUnlocked = computed(() =>
    inventory.isLoaded
    && (inventory.tutorialStep === 'done' || inventory.day >= 2 || inventory.discoveredScreens.includes('book')))

  const availableScreens = computed<ScreenName[]>(() => {
    const screens: ScreenName[] = []

    if (step.value === 'sell' || step.value === 'done')
      screens.push('shop')

    if (isAmuletUnlocked.value)
      screens.push('amulet')

    if (step.value !== 'scroll')
      screens.push('writing')

    if (isScrollUnlocked.value)
      screens.push('scroll')

    if (isBookUnlocked.value)
      screens.push('book')

    return screens
  })

  function syncScreenForState() {
    ui.setAvailableScreens(availableScreens.value)

    if (step.value === 'scroll') {
      ui.setScreen('scroll', { force: true })
    }
    else if (step.value === 'write') {
      ui.setScreen('writing', { force: true })
    }
    else if (step.value === 'sell') {
      ui.setScreen('shop', { force: true })
    }
    else {
      ui.setScreen('shop')
    }
  }

  watch(availableScreens, (screens) => {
    ui.setAvailableScreens(screens)
  }, { immediate: true })

  watch(() => inventory.isLoaded, (loaded, wasLoaded) => {
    if (loaded && !wasLoaded)
      syncScreenForState()
  }, { immediate: true })

  async function onScrollCompleted(characterId: string) {
    if (inventory.tutorialStep === 'scroll' && characterId === 'C-lin')
      await inventory.setTutorialStep('write')
  }

  async function onCharacterWritten(characterId: string) {
    if (inventory.tutorialStep === 'write' && characterId === 'C-lin')
      await inventory.setTutorialStep('sell')
  }

  async function onFirstSaleCompleted() {
    if (inventory.tutorialStep === 'sell')
      await inventory.setTutorialStep('done')
  }

  async function discoverBook() {
    await inventory.discoverScreen('book')
  }

  function hasSeenHint(hintId: string): boolean {
    return inventory.seenHints.includes(hintId)
  }

  async function markHintSeen(hintId: string) {
    await inventory.markHintSeen(hintId)
  }

  return {
    step,
    isTutorialActive,
    isWritingFreeInk,
    isMemoryWritingUnlocked,
    isAmuletUnlocked,
    isScrollUnlocked,
    isBookUnlocked,
    availableScreens,
    syncScreenForState,
    onScrollCompleted,
    onCharacterWritten,
    onFirstSaleCompleted,
    discoverBook,
    hasSeenHint,
    markHintSeen,
  }
})
