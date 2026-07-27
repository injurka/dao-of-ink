import type { CraftResult } from '@dao-of-ink/domain/src/alchemy/services/alchemy-service'
import { tryCraftAlchemy } from '@dao-of-ink/domain/src/alchemy/services/alchemy-service'
import { createBirpc } from 'birpc'

export interface WorkerAPI {
  tryCraft: (components: string[]) => CraftResult
}

const workerApi: WorkerAPI = {
  tryCraft(components: string[]) {
    return tryCraftAlchemy(components)
  },
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
