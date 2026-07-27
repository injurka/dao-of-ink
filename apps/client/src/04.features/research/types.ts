export interface PuzzleNode {
  id: string
  q: number
  r: number
  type: 'empty' | 'anchor' | 'target'
  character?: string
}

export interface GridConnection {
  id: string
  q1: number
  r1: number
  q2: number
  r2: number
  active: boolean
}
