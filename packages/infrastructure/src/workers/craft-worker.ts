import type { Character } from '@dao-of-ink/domain'
import { Result, tryCraft } from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

export interface CraftWorkerAPI {
  calculateCraft: (resultItem: string, components: string[]) => Result<Character, string>
}

/**
 * Web Worker for running heavy domain logic off the main thread, exposed via birpc.
 */
const workerApi: CraftWorkerAPI = {
  calculateCraft(resultItem: string, components: string[]) {
    // TODO: Загрузка реальных рецептов
    const result = tryCraft([], components[0], components[1])

    if (result.isSuccess && result.value.id !== resultItem) {
      return Result.fail(`Ожидался предмет ${resultItem}, но получился ${result.value.id}`)
    }

    return result
  },
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
