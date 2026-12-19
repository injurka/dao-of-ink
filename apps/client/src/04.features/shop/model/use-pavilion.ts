import { createSharedComposable } from '@vueuse/core'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from './shop.store'

export const usePavilion = createSharedComposable(() => {
  const onboarding = useOnboardingStore()
  const inventory = useInventoryStore()
  const shop = useShopStore()

  const weather = computed(() => {
    const step = inventory.progressionStep

    if (step?.chapter === 1)
      return 'rain'

    if (step?.chapter === 7) {
      if (step.shift === 2 || step.shift === 7)
        return 'snow'

      if (step.shift === 5 || step.shift === 6)
        return 'rain'
    }

    return undefined
  })

  // The pavilion follows the shift, including when a saved game is reopened.
  const light = computed(() => {
    if (shop.isDayComplete)
      return 'dusk'

    if (onboarding.isChapterZero || !shop.visitors.length)
      return 'morning'

    const progress = shop.visitorIndex / shop.visitors.length

    return progress >= 0.75 ? 'sunset' : progress >= 0.33 ? 'noon' : 'morning'
  })

  return { weather, light }
})
