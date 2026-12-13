import type { TutorialStep } from '@dao-of-ink/domain'
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import { getStudyChapterCounts, isStudyScrollDiscovered } from '@dao-of-ink/domain'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

/**
 * Обучение и доступные разделы.
 *
 * Раньше шаги первой смены и открытие разделов вешал календарь: день 2 открывал
 * память, день 4 — свитки. Теперь источник один — учебные шаги плана: пока не закрыт
 * текущий шаг, следующие знаки и разделы не появляются.
 */
export const useOnboardingStore = defineStore('onboarding', () => {
  const inventory = useInventoryStore()
  const ui = useUiStore()

  const isFirstShift = computed(() => {
    if (!inventory.isLoaded)
      return true

    return inventory.progressionStep?.id === 'ch1-step01'
  })

  /** Шаг первой смены: сначала пропись 水, потом первая сделка. */
  const step = computed<TutorialStep>(() => {
    if (!inventory.isLoaded || !isFirstShift.value)
      return 'done'

    if (!inventory.hasProgressionAction('trace:R-shui'))
      return 'write'

    return 'sell'
  })

  const isTutorialActive = computed(() => inventory.isLoaded && step.value !== 'done')

  const isWritingFreeInk = computed(() => inventory.isLoaded && isFirstShift.value)

  /** Память открывается вторым шагом: первое повторение и есть его обучение. */
  const isMemoryWritingUnlocked = computed(() => inventory.isLoaded && !isFirstShift.value)

  const isAmuletUnlocked = computed(() => inventory.isLoaded && (inventory.ownedFormulaIds.length > 0 || inventory.craftedAmulets.length > 0))

  const isScrollUnlocked = computed(() => {
    if (!inventory.isLoaded)
      return false

    if (inventory.openSections.includes('scrolls'))
      return true

    if (inventory.ownedScrollIds.length > 0 || inventory.completedScrollIds.length > 0 || inventory.discoveredScreens.includes('scroll'))
      return true

    const counts = getStudyChapterCounts(allCharacters, new Set(inventory.unlockedCharacters))

    return mysteryScrolls.some(scroll => isStudyScrollDiscovered(scroll, counts))
  })

  const isBookUnlocked = computed(() =>
    inventory.isLoaded
    && (!isFirstShift.value || inventory.discoveredScreens.includes('book')))

  const availableScreens = computed<ScreenName[]>(() => {
    const screens: ScreenName[] = []

    if (step.value === 'sell' || step.value === 'done')
      screens.push('shop')

    if (isAmuletUnlocked.value)
      screens.push('amulet')

    screens.push('writing')

    if (isScrollUnlocked.value)
      screens.push('scroll')

    if (isBookUnlocked.value)
      screens.push('book')

    return screens
  })

  function syncScreenForState() {
    ui.setAvailableScreens(availableScreens.value)

    if (step.value === 'write')
      ui.setScreen('writing', { force: true })
    else if (step.value === 'sell')
      ui.setScreen('shop', { force: true })
    else
      ui.setScreen('shop')
  }

  watch(availableScreens, (screens) => {
    ui.setAvailableScreens(screens)
  }, { immediate: true })

  watch(() => inventory.isLoaded, (loaded, wasLoaded) => {
    if (loaded && !wasLoaded)
      syncScreenForState()
  }, { immediate: true })

  async function onScrollCompleted(characterId: string) {
    // Свиток закрывает шаг записанным действием, отдельного движения туториала нет.
    void characterId
  }

  async function onCharacterWritten(characterId: string) {
    // Шаг закрывает действие `trace:`, а отметка туториала остаётся для старых сохранений.
    if (inventory.tutorialStep === 'write' && characterId === 'R-shui')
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
