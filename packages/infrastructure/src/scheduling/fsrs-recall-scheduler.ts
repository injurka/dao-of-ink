import type { RecallScheduler } from '@dao-of-ink/domain'
import { Rating } from 'ts-fsrs'
import { FSRS6_DEFAULT_WEIGHTS, FSRS6Model } from 'ts-fsrs/models/fsrs-6'

const DESIRED_RETENTION = 0.9

const model = FSRS6Model.create({
  config: {
    weights: [...FSRS6_DEFAULT_WEIGHTS],
    enableShortTerm: true,
    numRelearningSteps: 0,
  },
})

export const scheduleFsrsRecall: RecallScheduler = (memory, elapsedDays, recalled) => {
  const nextMemory = model.step({
    memoryState: memory,
    rating: recalled ? Rating.Good : Rating.Again,
    elapsedDays,
  })

  return {
    memory: nextMemory,
    intervalDays: Math.max(1, model.nextInterval(nextMemory, DESIRED_RETENTION)),
  }
}
