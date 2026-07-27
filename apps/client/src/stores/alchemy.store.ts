import type { AlchemyWorkerAPI } from '@dao-of-ink/infrastructure'
import AlchemyWorker from '@dao-of-ink/infrastructure/src/workers/alchemy-worker?worker'
import { createBirpc } from 'birpc'
import { defineStore } from 'pinia'

export const useAlchemyStore = defineStore('alchemy', () => {
  const worker = new AlchemyWorker()

  const rpc = createBirpc<AlchemyWorkerAPI>({}, {
    post: data => worker.postMessage(data),
    on: data => worker.addEventListener('message', e => data(e.data)),
  })

  async function craft(components: string[]) {
    return await rpc.tryCraft(components)
  }

  return { craft }
})
