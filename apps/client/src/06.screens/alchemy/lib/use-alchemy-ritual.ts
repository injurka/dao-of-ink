import type { SynthesisStep } from '@dao-of-ink/domain'
import type { AlchemyTableSlot } from '~/04.features/alchemy/model/alchemy.store'
import { usePreferredReducedMotion } from '@vueuse/core'
import { onScopeDispose, shallowRef } from 'vue'

export function useAlchemyRitual(isVisible: () => boolean) {
  const reducedMotion = usePreferredReducedMotion()
  const frame = shallowRef<{ step: SynthesisStep, slots: AlchemyTableSlot[], index: number } | null>(null)
  let disposed = false

  onScopeDispose(() => {
    disposed = true
  })

  async function play(steps: SynthesisStep[], slots: AlchemyTableSlot[]) {
    const remaining = [...slots]

    for (const [index, step] of steps.entries()) {
      if (disposed || !isVisible() || reducedMotion.value === 'reduce')
        break

      for (const id of step.inputs) {
        const index = remaining.findIndex(slot => slot.id === id)

        if (index >= 0)
          remaining.splice(index, 1)
      }

      frame.value = { step, slots: [...remaining], index }
      remaining.push({ ...step.output, uid: `ritual-${index}` })
      await new Promise(resolve => setTimeout(resolve, 520))
    }

    frame.value = null
  }

  return { frame, play }
}
