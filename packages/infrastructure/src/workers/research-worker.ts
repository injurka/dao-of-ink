import type { PuzzleNode } from '@dao-of-ink/domain'
import { allCharacters } from '@dao-of-ink/data/characters'
import { createFallbackScrollSolution, createResearchService } from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

const service = createResearchService(allCharacters)
const workerApi = {
  createBoard: service.createBoard,
  evaluate: (nodes: PuzzleNode[], minDistinctTablets?: number) => service.evaluate(nodes, minDistinctTablets),
  createFallbackSolution: (characterId: string, useComponentSlots = false, chapter?: number) =>
    createFallbackScrollSolution(
      allCharacters,
      characterId,
      useComponentSlots,
      chapter,
    ),
}

export type ResearchWorkerAPI = typeof workerApi

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', event => data(event.data)),
})
