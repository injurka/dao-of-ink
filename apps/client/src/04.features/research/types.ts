import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import type { CompletedScrollSolution, ResearchBoard, ScrollWorldNode } from '@dao-of-ink/domain'

export type {
  CompletedScrollSolution,
  CompletedScrollSolutionsMap,
  GridConnection,
  PuzzleNode,
  ResearchBoard,
  ScrollFogState,
  ScrollMapStatus,
  ScrollWorldBounds,
  ScrollWorldEdge,
  ScrollWorldEdgeState,
  ScrollWorldMap,
  ScrollWorldNode,
  ScrollWorldRegion,
} from '@dao-of-ink/domain'

export const SANCTUARY_NODE_ID = 'sanctuary'

export interface ScrollMapNodeView extends ScrollWorldNode {
  scroll: MysteryScrollData
  target: CharacterData
  isActive: boolean
  isSelected: boolean
  isNewlyRevealed: boolean
  solution: CompletedScrollSolution | null
  previewBoard: ResearchBoard | null
  chapterOpenedCount: number
}
