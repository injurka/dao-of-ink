import type { TutorialStep } from '@dao-of-ink/domain'
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { allCharacters, mysteryScrolls, progressionActions } from '@dao-of-ink/data'
import { FIRST_AMULET_CHARACTERS, getChapterZeroStage, getStudyChapterCounts, isStudyScrollDiscovered } from '@dao-of-ink/domain'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

export const useOnboardingStore = defineStore('onboarding', () => {
  const inventory = useInventoryStore()
  const ui = useUiStore()

  function hasSeenHint(id: string) {
    return inventory.seenHints.includes(id)
  }

  const isChapterZero = computed(() => inventory.isLoaded && inventory.progressionStep?.chapter === 0)

  const ownsSvo = computed(() => inventory.ownedFormulaIds.includes('F-svo'))
  const missingSvoTablet = computed(() => FIRST_AMULET_CHARACTERS.find(id => ownsSvo.value
    ? inventory.quantity(id) === 0
    : inventory.availableQuantity(id) === 0))

  const chapterZeroStep = computed(() => isChapterZero.value
    ? getChapterZeroStage({
        step: inventory.progressionStep,
        progression: inventory.progression,
        day: inventory.day,
        seenHints: inventory.seenHints,
        unlockedCharacters: inventory.unlockedCharacters,
        ownedScrollIds: inventory.ownedScrollIds,
        ownsSvo: ownsSvo.value,
        hasSvoTablets: !missingSvoTablet.value,
        waterTablets: inventory.quantity('R-shui'),
      })
    : null)

  const guidedTraceTargetId = computed(() => {
    switch (chapterZeroStep.value) {
      case 'sun-order':
        return inventory.quantity('R-ri') === 0 ? 'R-ri' : null
      case 'moon-barter':
        if (inventory.quantity('R-shui') === 0)
          return 'R-shui'

        return inventory.quantity('R-ri') === 0 ? 'R-ri' : null
      case 'moon-writing':
        return 'R-yue'
      case 'ming-scroll':
        if (inventory.quantity('R-ri') === 0)
          return 'R-ri'

        return inventory.quantity('R-yue') === 0 ? 'R-yue' : null
      case 'svo-lesson-writing':
        return inventory.progressionStep?.newCharacters[0] ?? null
      case 'svo-preparation':
        return missingSvoTablet.value ?? null
      default:
        return null
    }
  })
  const guidedTraceTablets = computed(() => chapterZeroStep.value === 'sun-order' ? 3 : 1)

  const isWaterLessonPending = computed(() => chapterZeroStep.value === 'welcome' || chapterZeroStep.value === 'water-lesson')
  const isWritingFreeInk = computed(() => chapterZeroStep.value === 'water-writing')
  const isFirstSalePending = computed(() => chapterZeroStep.value === 'shelf' || chapterZeroStep.value === 'water-sale')

  const dayCycleTutorialStep = computed<TutorialStep>(() => {
    if (!inventory.isLoaded || isWaterLessonPending.value)
      return 'scroll'

    if (isWritingFreeInk.value)
      return 'write'

    return isFirstSalePending.value ? 'sell' : 'done'
  })

  const isTutorialActive = computed(() => isChapterZero.value && chapterZeroStep.value !== 'dawn')
  const hideShopShelfControls = computed(() => isFirstSalePending.value || chapterZeroStep.value === 'sun-order')
  const showInk = computed(() => !isWaterLessonPending.value)
  const showShopResources = computed(() => !isChapterZero.value || inventory.hasProgressionAction(progressionActions.sell('R-shui').id))
  const isFirstDawnPending = computed(() => chapterZeroStep.value === 'dawn')
  const isMemoryWritingUnlocked = computed(() => inventory.isLoaded
    && (!isChapterZero.value || (inventory.day > 1 && inventory.progressionStep?.shift !== 1)))
  const isFirstRecallPending = computed(() => inventory.progressionStep?.id === 'ch1-step01')

  const isAmuletUnlocked = computed(() => inventory.isLoaded
    && (inventory.ownedFormulaIds.length > 0 || inventory.craftedAmulets.length > 0))

  const isScrollUnlocked = computed(() => {
    if (!inventory.isLoaded)
      return false

    if (isChapterZero.value)
      return chapterZeroStep.value === 'ming-scroll'

    if (inventory.openSections.includes('scrolls') || inventory.ownedScrollIds.length > 0 || inventory.completedScrollIds.length > 0 || inventory.discoveredScreens.includes('scroll'))
      return true

    if (inventory.progressionStep?.chapter === 1)
      return false

    const counts = getStudyChapterCounts(allCharacters, new Set(inventory.unlockedCharacters))

    return mysteryScrolls.some(scroll => isStudyScrollDiscovered(scroll, counts))
  })

  const isMingGuidePending = computed(() => isScrollUnlocked.value
    && inventory.ownedScrollIds.includes('scroll-ming')
    && !inventory.completedScrollIds.includes('scroll-ming')
    && !hasSeenHint('ch1-ming-guide'))

  const guidedScreens = computed<ScreenName[] | null>(() => {
    switch (chapterZeroStep.value) {
      case 'memory':
      case 'review':
      case 'moon-writing':
      case 'svo-lesson-writing':
      case 'svo-preparation':
        return ['writing']
      case 'svo-assembly':
        return ['amulet']
      case 'book':
        return hasSeenHint('ch0-book-entered') ? ['book'] : ['writing', 'book']
      case 'water-writing':
      case 'sun-order':
      case 'moon-barter':
        return ['shop', 'writing']
      case 'ming-scroll':
        return isMingGuidePending.value || !guidedTraceTargetId.value ? ['scroll'] : ['scroll', 'writing']
      case null:
        return isMingGuidePending.value ? ['scroll'] : null
      default:
        return ['shop']
    }
  })

  const availableScreens = computed<ScreenName[]>(() => {
    if (guidedScreens.value)
      return guidedScreens.value

    if (!inventory.isLoaded)
      return ['shop']

    const screens: ScreenName[] = ['shop', 'writing', 'book']

    if (isAmuletUnlocked.value)
      screens.push('amulet')

    if (isScrollUnlocked.value)
      screens.push('scroll')

    return screens
  })

  function syncScreenForState() {
    ui.setAvailableScreens(availableScreens.value)
    ui.setScreen(availableScreens.value[0])
  }

  watch(availableScreens, screens => ui.setAvailableScreens(screens), { immediate: true })
  watch(() => inventory.isLoaded, (loaded) => {
    if (loaded)
      syncScreenForState()
  }, { immediate: true })

  async function completeBookGuide() {
    await inventory.recordProgression(progressionActions.guide('book-water').id)
  }

  return {
    dayCycleTutorialStep,
    chapterZeroStep,
    guidedTraceTargetId,
    guidedTraceTablets,
    isChapterZero,
    isTutorialActive,
    hideShopShelfControls,
    isFirstSalePending,
    showInk,
    showShopResources,
    isWritingFreeInk,
    isFirstDawnPending,
    isFirstRecallPending,
    isMemoryWritingUnlocked,
    isAmuletUnlocked,
    isScrollUnlocked,
    isMingGuidePending,
    availableScreens,
    syncScreenForState,
    completeBookGuide,
    hasSeenHint,
    markHintSeen: inventory.markHintSeen,
    discoverBook: () => inventory.discoverScreen('book'),
  }
})
