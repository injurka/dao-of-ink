import type { DayCycleSummary } from '@dao-of-ink/domain'
import { computeDayCycleSummary } from '@dao-of-ink/domain'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

export function useDayCycle() {
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()
  const writing = useWritingStore()
  const shop = useShopStore()
  const research = useResearchStore()

  const summary = computed<DayCycleSummary>(() => computeDayCycleSummary({
    day: inventory.day,
    dueReviewCount: onboarding.isMemoryWritingUnlocked ? writing.dueCharacterIds.length : 0,
    shopRemainingVisitors: shop.remainingVisitorsCount,
    shopServedCount: shop.dayStats.servedCount + shop.dayStats.dismissedCount,
    uncompletedScrollCount: onboarding.isScrollUnlocked ? research.uncompletedOwnedScrolls.length : 0,
    tutorialStep: inventory.isLoaded ? inventory.tutorialStep : 'scroll',
  }))

  return {
    summary,
  }
}
