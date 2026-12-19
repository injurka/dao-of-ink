import { createSharedComposable, useDocumentVisibility, usePreferredReducedMotion } from '@vueuse/core'
import { preferences } from '../lib/game-preferences'

export const useSceneMotion = createSharedComposable(() => {
  const visibility = useDocumentVisibility()
  const reduced = usePreferredReducedMotion()
  const motion = computed(() => reduced.value !== 'reduce')
  const atmosphere = computed(() => motion.value && preferences.value.atmosphere && visibility.value === 'visible')

  return { motion, atmosphere }
})
