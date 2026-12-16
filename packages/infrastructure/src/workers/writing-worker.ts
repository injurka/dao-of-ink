import type {
  DrawnStroke,
  RecognizerOptions,
  StrictCalligraphyEvaluation,
  StrictCalligraphyOptions,
  WritingRecognition,
} from '@dao-of-ink/domain'
import { strokeData } from '@dao-of-ink/data/strokes'
import { evaluateStrictCalligraphy, recognizeCharacter } from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

interface WritingRecognitionScope {
  unlockedIds: readonly string[]
  targetId?: string
}

export interface WritingWorkerAPI {
  recognize: (strokes: DrawnStroke[], options?: Partial<RecognizerOptions>, scope?: WritingRecognitionScope) => WritingRecognition
  evaluateStrictOrder: (strokes: DrawnStroke[], targetId: string, options?: Partial<StrictCalligraphyOptions>) => StrictCalligraphyEvaluation | null
}

const profilesById = new Map(strokeData.map(profile => [profile.id, profile]))

/**
 * Web Worker для распознавания нарисованных иероглифов вне основного потока.
 * Сравнение идёт только по эталонам из @dao-of-ink/data,
 * поэтому матчер физически не может выдать иероглиф вне игрового набора.
 */
const workerApi: WritingWorkerAPI = {
  recognize(strokes, options, scope) {
    const candidates = scope
      ? scope.unlockedIds.flatMap((id) => {
          const profile = profilesById.get(id)

          return profile ? [profile] : []
        })
      : strokeData

    return recognizeCharacter(
      strokes,
      candidates,
      options,
      scope?.targetId,
    )
  },

  evaluateStrictOrder(strokes, targetId, options) {
    const profile = profilesById.get(targetId)

    if (!profile)
      return null

    return evaluateStrictCalligraphy(strokes, profile, options)
  },
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
