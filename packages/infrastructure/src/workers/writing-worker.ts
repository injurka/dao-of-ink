import type { DrawnStroke, RecognizerOptions, WritingRecognition } from '@dao-of-ink/domain'
import { strokeData } from '@dao-of-ink/data'
import { recognizeCharacter } from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

interface WritingRecognitionScope {
  unlockedIds: readonly string[]
  targetId?: string
}

export interface WritingWorkerAPI {
  recognize: (strokes: DrawnStroke[], options?: Partial<RecognizerOptions>, scope?: WritingRecognitionScope) => WritingRecognition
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
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
