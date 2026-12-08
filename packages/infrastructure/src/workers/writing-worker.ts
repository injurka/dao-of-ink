import type { DrawnStroke, RecognizerOptions, WritingRecognition } from '@dao-of-ink/domain'
import { strokeData } from '@dao-of-ink/data'
import { recognizeCharacter } from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

export interface WritingWorkerAPI {
  recognize: (strokes: DrawnStroke[], options?: Partial<RecognizerOptions>) => WritingRecognition
}

/**
 * Web Worker для распознавания нарисованных иероглифов вне основного потока.
 * Сравнение идёт только по эталонам из @dao-of-ink/data,
 * поэтому матчер физически не может выдать иероглиф вне игрового набора.
 */
const workerApi: WritingWorkerAPI = {
  recognize(strokes: DrawnStroke[], options?: Partial<RecognizerOptions>) {
    return recognizeCharacter(strokes, strokeData, options)
  },
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
