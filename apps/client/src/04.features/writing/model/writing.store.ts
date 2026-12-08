import type {
  DrawnStroke,
  RecognitionReason,
  RecognizedMatch,
  RecognizerOptions,
  WritingRecognition,
} from '@dao-of-ink/domain'
import type { WritingWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters } from '@dao-of-ink/data'
import { DEFAULT_RECOGNIZER_OPTIONS } from '@dao-of-ink/domain'
import WritingWorker from '@dao-of-ink/infrastructure/src/workers/writing-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

export interface WritingOutcome {
  status: 'added' | 'exists' | 'not-found'
  reason: RecognitionReason
  char?: string
  pinyin?: string
  translation?: string
  score?: number
  inputStrokeCount: number
  candidates: RecognizedMatch[]
}

export interface WritingDebugEntry {
  id: number
  timestamp: string
  mode: 'create' | 'inspect'
  strokeCount: number
  found: boolean
  reason: RecognitionReason
  char: string | null
  topScore: number | null
  durationMs: number
}

const MAX_DEBUG_HISTORY = 12

function formatTimestamp(date: Date): string {
  return date.toTimeString().slice(0, 8)
}

export const useWritingStore = defineStore('writing', () => {
  const worker = new WritingWorker()
  const inventoryStore = useInventoryStore()

  const rpc = createBirpc<WritingWorkerAPI>({}, {
    post: data => worker.postMessage(data),
    on: data => worker.addEventListener('message', e => data(e.data)),
  })

  onScopeDispose(() => {
    rpc.$close()
    worker.terminate()
  })

  const isRecognizing = ref(false)
  const lastOutcome = ref<WritingOutcome | null>(null)
  const lastRecognition = ref<WritingRecognition | null>(null)
  const lastDurationMs = ref<number | null>(null)
  const debugHistory = ref<WritingDebugEntry[]>([])
  const debugOptions = ref<RecognizerOptions>({ ...DEFAULT_RECOGNIZER_OPTIONS })

  let historySeq = 0

  function pushDebugEntry(mode: 'create' | 'inspect', result: WritingRecognition, durationMs: number) {
    historySeq += 1
    const entry: WritingDebugEntry = {
      id: historySeq,
      timestamp: formatTimestamp(new Date()),
      mode,
      strokeCount: result.diagnostics.inputStrokeCount,
      found: result.found,
      reason: result.reason,
      char: result.match?.char ?? result.candidates[0]?.char ?? null,
      topScore: result.diagnostics.topScore,
      durationMs,
    }

    debugHistory.value = [entry, ...debugHistory.value].slice(0, MAX_DEBUG_HISTORY)
  }

  async function inspect(strokes: DrawnStroke[], options?: Partial<RecognizerOptions>, recordHistory = false): Promise<WritingRecognition> {
    const startedAt = performance.now()
    const mergedOptions: Partial<RecognizerOptions> = { ...debugOptions.value, ...options }
    const result = await rpc.recognize(strokes, mergedOptions)
    const durationMs = Math.round((performance.now() - startedAt) * 10) / 10

    lastRecognition.value = result
    lastDurationMs.value = durationMs

    if (recordHistory)
      pushDebugEntry('inspect', result, durationMs)

    return result
  }

  async function recognize(strokes: DrawnStroke[], options?: Partial<RecognizerOptions>): Promise<WritingOutcome> {
    isRecognizing.value = true

    try {
      const startedAt = performance.now()
      const mergedOptions: Partial<RecognizerOptions> = { ...debugOptions.value, ...options }
      const result = await rpc.recognize(strokes, mergedOptions)
      const durationMs = Math.round((performance.now() - startedAt) * 10) / 10

      lastRecognition.value = result
      lastDurationMs.value = durationMs
      pushDebugEntry('create', result, durationMs)

      if (!result.found || !result.match) {
        lastOutcome.value = {
          status: 'not-found',
          reason: result.reason,
          inputStrokeCount: result.diagnostics.inputStrokeCount,
          candidates: result.candidates,
        }

        return lastOutcome.value
      }

      const match = result.match
      const info = allCharacters.find(c => c.id === match.id)

      if (!info || !await inventoryStore.addCharacter(match.id)) {
        lastOutcome.value = {
          status: 'not-found',
          reason: result.reason,
          inputStrokeCount: result.diagnostics.inputStrokeCount,
          candidates: result.candidates,
        }

        return lastOutcome.value
      }

      lastOutcome.value = {
        status: 'added',
        reason: result.reason,
        char: match.char,
        pinyin: info.pinyin,
        translation: info.translation,
        score: match.score,
        inputStrokeCount: result.diagnostics.inputStrokeCount,
        candidates: result.candidates,
      }

      return lastOutcome.value
    }
    finally {
      isRecognizing.value = false
    }
  }

  function resetDebugOptions() {
    debugOptions.value = { ...DEFAULT_RECOGNIZER_OPTIONS }
  }

  function clearDebugHistory() {
    debugHistory.value = []
  }

  function clearOutcome() {
    lastOutcome.value = null
  }

  return {
    isRecognizing,
    lastOutcome,
    lastRecognition,
    lastDurationMs,
    debugHistory,
    debugOptions,
    inspect,
    recognize,
    resetDebugOptions,
    clearDebugHistory,
    clearOutcome,
  }
})
