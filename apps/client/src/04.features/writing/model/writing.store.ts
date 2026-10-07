import type { DrawnStroke } from '@dao-of-ink/domain'
import type { WritingWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters } from '@dao-of-ink/data'
import WritingWorker from '@dao-of-ink/infrastructure/src/workers/writing-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

export interface WritingOutcome {
  status: 'added' | 'exists' | 'not-found'
  char?: string
  pinyin?: string
  translation?: string
  score?: number
}

export const useWritingStore = defineStore('writing', () => {
  const worker = new WritingWorker()
  const inventoryStore = useInventoryStore()

  const rpc = createBirpc<WritingWorkerAPI>({}, {
    post: data => worker.postMessage(data),
    on: data => worker.addEventListener('message', e => data(e.data)),
  })

  const isRecognizing = ref(false)
  const lastOutcome = ref<WritingOutcome | null>(null)

  async function recognize(strokes: DrawnStroke[]): Promise<WritingOutcome> {
    isRecognizing.value = true
    try {
      const result = await rpc.recognize(strokes)

      if (!result.found || !result.match) {
        lastOutcome.value = { status: 'not-found' }
        return lastOutcome.value
      }

      const match = result.match
      const info = allCharacters.find(c => c.id === match.id)
      const alreadyUnlocked = inventoryStore.unlockedCharacters.includes(match.id)
      if (!alreadyUnlocked) {
        await inventoryStore.addCharacter(match.id)
      }

      lastOutcome.value = {
        status: alreadyUnlocked ? 'exists' : 'added',
        char: match.char,
        pinyin: info?.pinyin,
        translation: info?.translation,
        score: match.score,
      }
      return lastOutcome.value
    }
    finally {
      isRecognizing.value = false
    }
  }

  function clearOutcome() {
    lastOutcome.value = null
  }

  return {
    isRecognizing,
    lastOutcome,
    recognize,
    clearOutcome,
  }
})
