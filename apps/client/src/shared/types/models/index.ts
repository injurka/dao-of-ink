/**
 * Character static metadata from the dictionary database.
 */
export interface Character {
  id: string
  symbol: string
  pinyin: string
  translation: string
  radicals: string[]
  grammaticalTag: string
}

/**
 * SRS (Spaced Repetition System) progress record for a learned character.
 */
export interface SRSItem {
  charId: string
  level: number // SRS interval level: 1 to 5
  nextReview: string // ISO date string when review is next due
}

/**
 * Non-Player Character (NPC) waiting in the client queue.
 */
export interface NPC {
  id: string
  name: string
  dialogue: string
  wantedSymbol?: string // Symbol or Amulet character the NPC wishes to buy
}

/**
 * Radical tablet item stored on the player's shelves.
 */
export interface ShelfItem {
  character: string
  quantity: number
}

/**
 * A completed, combined calligraphic scroll/amulet ready for sale.
 */
export interface Amulet {
  id: string
  name: string
  symbols: string[]
  value: number // Value in copper coins
}

/**
 * Research Desk Puzzle Types
 */
export interface PuzzleNode {
  id: string
  q: number // Hexagonal axial coordinate Q
  r: number // Hexagonal axial coordinate R
  type: 'anchor' | 'empty' | 'target'
  character?: string
}

export interface PuzzleConnection {
  from: string
  to: string
}

export interface PuzzleGraph {
  id: string
  targetChar: string
  nodes: PuzzleNode[]
  connections: PuzzleConnection[]
}
