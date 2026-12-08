import type {
  AlchemyRecipeOverview,
  CraftResult,
  SynthesisPlan,
  SynthesisResult,
  TableAnalysis,
} from '@dao-of-ink/domain'
import {
  analyzeAlchemyTable,
  listAlchemyRecipes,
  planDirectSynthesis,
  planSmartSynthesis,
  resolveAlchemySynthesis,
  tryCraftAlchemy,
} from '@dao-of-ink/domain'
import { createBirpc } from 'birpc'

export interface WorkerAPI {
  tryCraft: (components: string[]) => CraftResult
  synthesize: (components: string[]) => SynthesisResult
  analyzeTable: (components: string[], unlockedIds: string[]) => TableAnalysis
  listRecipes: (unlockedIds: string[], availableQuantities: Record<string, number>) => AlchemyRecipeOverview[]
  planSynthesis: (targetId: string, availableQuantities: Record<string, number>, preferComposite: boolean) => SynthesisPlan | null
}

const workerApi: WorkerAPI = {
  tryCraft(components: string[]) {
    return tryCraftAlchemy(components)
  },

  synthesize(components: string[]) {
    return resolveAlchemySynthesis(components)
  },

  analyzeTable(components: string[], unlockedIds: string[]) {
    return analyzeAlchemyTable(components, unlockedIds)
  },

  listRecipes(unlockedIds: string[], availableQuantities: Record<string, number>) {
    return listAlchemyRecipes(unlockedIds, availableQuantities)
  },

  planSynthesis(targetId: string, availableQuantities: Record<string, number>, preferComposite: boolean) {
    return preferComposite
      ? planSmartSynthesis(targetId, availableQuantities)
      : planDirectSynthesis(targetId, availableQuantities)
  },
}

createBirpc(workerApi, {
  post: data => globalThis.postMessage(data),
  on: data => globalThis.addEventListener('message', e => data(e.data)),
})
