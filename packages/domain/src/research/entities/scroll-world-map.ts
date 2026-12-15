import type { GridConnection, PuzzleNode } from '../services/research-service'

export interface CompletedScrollSolution {
  nodes: PuzzleNode[]
  connections: GridConnection[]
  radius: number
  hexSize: number
  completedAt?: number
}

export type CompletedScrollSolutionsMap = Record<string, CompletedScrollSolution>

export type ScrollMapStatus = 'locked-merchant' | 'locked-study' | 'missing-components' | 'ready' | 'completed'

export type ScrollFogState = 'revealed' | 'glimpse' | 'hidden'

export type ScrollWorldEdgeState = 'completed' | 'active' | 'glimpse' | 'hidden'

export interface ScrollWorldMapInputScroll {
  id: string
  targetCharacterId: string
  char: string
  chapter: number
  tier: number
  useComponentSlots?: boolean
  studyUnlock?: {
    level: number
    opened: number
    minDistinctTablets: number
  }
}

export interface ScrollWorldRegion {
  id: string
  chapter: number
  name: string
  chineseNumeral: string
  centerX: number
  centerY: number
  revealedCount: number
  completedCount: number
  totalCount: number
  visible: boolean
}

export interface ScrollWorldNode {
  id: string
  scrollId: string
  targetCharacterId: string
  x: number
  y: number
  radius: number
  regionId: string
  chapter: number
  status: ScrollMapStatus
  fogState: ScrollFogState
  orderIndex: number
}

export interface ScrollWorldEdge {
  id: string
  fromId: string
  toId: string
  state: ScrollWorldEdgeState
}

export interface ScrollWorldBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export interface ScrollWorldMap {
  nodes: ScrollWorldNode[]
  edges: ScrollWorldEdge[]
  regions: ScrollWorldRegion[]
  bounds: ScrollWorldBounds
  sanctuaryPosition: { x: number, y: number, radius: number }
}
