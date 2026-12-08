import type { TreatiseBranchProgress } from '@dao-of-ink/domain'
import type { TreatiseBranchPathItem } from './types'

export * from './types'

/** Ветвь запечатана, пока не открыта ни одна её страница; восстановлена — когда открыты все. */
export function getTreatiseBranchPath(branches: readonly TreatiseBranchProgress[]): TreatiseBranchPathItem[] {
  return branches.map(branch => ({
    branch,
    state: branch.isRestored ? 'restored' : branch.unlockedCount > 0 ? 'opening' : 'sealed',
    linkProgress: branch.isRestored ? 1 : branch.progress,
  }))
}
