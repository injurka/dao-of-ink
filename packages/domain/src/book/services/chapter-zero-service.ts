import type { ProgressionStepData } from '@dao-of-ink/data'
import type { ProgressionState } from './progression-service'
import { CHAPTER_ZERO_HINTS } from '../value-objects/chapter-zero-hints'
import { getProgressionVisitorId, isProgressionActionDone } from './progression-service'

export const FIRST_AMULET_CHARACTERS = ['R-ni', 'R-mai', 'R-shui'] as const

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
      return state.seenHints.includes(CHAPTER_ZERO_HINTS.welcome) ? 'water-lesson' : 'welcome'

    if (!isProgressionActionDone(state.progression, 'trace:R-shui') || state.waterTablets === 0)
      return 'water-writing'

    return state.seenHints.includes(CHAPTER_ZERO_HINTS.shelf) ? 'water-sale' : 'shelf'
  }

  if (!isProgressionActionDone(state.progression, 'lesson:R-ri'))
    return state.seenHints.includes(CHAPTER_ZERO_HINTS.resources) ? 'sun-lesson' : 'resources'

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
      return state.unlockedCharacters.includes('R-mai') ? 'svo-lesson-writing' : 'svo-lesson'
    case 8:
      if (!state.hasSvoTablets)
        return 'svo-preparation'

      return state.ownsSvo ? 'svo-assembly' : 'svo-purchase'
  }

  if (state.day === 1)
    return 'dawn'

  if (!state.seenHints.includes(CHAPTER_ZERO_HINTS.memory))
    return 'memory'

  if (!state.seenHints.includes(CHAPTER_ZERO_HINTS.review))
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
