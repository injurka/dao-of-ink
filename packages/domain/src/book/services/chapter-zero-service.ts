import type { ProgressionStepData } from '@dao-of-ink/data'
import type { ProgressionState } from './progression-service'
import { getProgressionVisitorId, isProgressionActionDone } from './progression-service'

export const FIRST_AMULET_CHARACTERS = ['R-ni', 'R-he', 'R-shui'] as const

interface ChapterZeroState {
  step: ProgressionStepData | undefined
  progression: ProgressionState
  day: number
  seenHints: readonly string[]
  unlockedCharacters: readonly string[]
  ownedScrollIds: readonly string[]
  ownsSvo: boolean
  hasSvoTablets: boolean
  waterTablets: number
}

export function getChapterZeroStage(state: ChapterZeroState) {
  if (state.step?.chapter !== 0)
    return null

  if (!isProgressionActionDone(state.progression, 'sell:R-shui')) {
    if (!state.unlockedCharacters.includes('R-shui'))
      return state.seenHints.includes('ch0-welcome') ? 'water-lesson' : 'welcome'

    if (!isProgressionActionDone(state.progression, 'trace:R-shui') || state.waterTablets === 0)
      return 'water-writing'

    return state.seenHints.includes('ch0-shelf') ? 'water-sale' : 'shelf'
  }

  if (!isProgressionActionDone(state.progression, 'lesson:R-ri'))
    return state.seenHints.includes('ch0-resources') ? 'sun-lesson' : 'resources'

  switch (state.step.shift) {
    case 3:
      return 'sun-order'
    case 4:
      return state.unlockedCharacters.includes('R-yue') ? 'moon-writing' : 'moon-barter'
    case 5:
      return state.ownedScrollIds.includes('scroll-ming') ? 'ming-scroll' : 'ming-purchase'
    case 6:
      return state.unlockedCharacters.includes('R-ni') ? 'svo-lesson-writing' : 'svo-lesson'
    case 7:
      return state.unlockedCharacters.includes('R-he') ? 'svo-lesson-writing' : 'svo-lesson'
    case 8:
      if (!state.hasSvoTablets)
        return 'svo-preparation'

      return state.ownsSvo ? 'svo-assembly' : 'svo-purchase'
  }

  if (state.day === 1)
    return 'dawn'

  if (!state.seenHints.includes('ch0-memory'))
    return 'memory'

  if (!state.seenHints.includes('ch0-review'))
    return 'review'

  return 'book'
}

export function getChapterZeroCustomerId(stage: ReturnType<typeof getChapterZeroStage>, step: ProgressionStepData | undefined) {
  return stage === 'water-sale' ? 'NPC-farmer-day1' : getProgressionVisitorId(step)
}

export function getChapterZeroSpecialOfferId(stage: ReturnType<typeof getChapterZeroStage>, canBuySvo: boolean) {
  if (stage === 'ming-purchase')
    return 'M-scroll-ming'

  if (stage === 'svo-purchase' && canBuySvo)
    return 'M-formula-svo'

  return null
}
