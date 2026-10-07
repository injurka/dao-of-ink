import type { MysteryScrollData } from '@dao-of-ink/data'
import type { GridConnection, PuzzleNode } from '../types'
import { mysteryScrolls } from '@dao-of-ink/data'

export const useResearchStore = defineStore('research', () => {
  const hexSize = ref(38)
  const activeScroll = ref<MysteryScrollData | null>(null)
  const activeWord = ref<string | null>(null)
  const activeGrid = ref<PuzzleNode[]>([])
  const gridConnections = ref<GridConnection[]>([])
  const selectedTablet = ref<string | null>('火')
  const isFinished = ref(false)
  const completedScrollIds = ref<string[]>([])
  const hoveredNodeId = ref<string | null>(null)

  // Hex direction neighbors
  const hexDirections = [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ]

  function loadScroll(scroll: MysteryScrollData) {
    activeScroll.value = scroll
    activeWord.value = `${scroll.title} 「${scroll.char}」`
    isFinished.value = false
    const grid: PuzzleNode[] = []

    const radius = 2
    for (let q = -radius; q <= radius; q++) {
      for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
        let type: 'empty' | 'anchor' | 'target' = 'empty'
        let char: string | undefined

        // Check if target
        if (q === scroll.targetPos.q && r === scroll.targetPos.r) {
          type = 'target'
          char = '?'
        }
        else {
          // Check if anchor
          const anchor = scroll.anchors.find(a => a.q === q && a.r === r)
          if (anchor) {
            type = 'anchor'
            char = anchor.char
          }
        }

        grid.push({
          id: `${q},${r}`,
          q,
          r,
          type,
          character: char,
        })
      }
    }

    activeGrid.value = grid
    updateConnections()
  }

  function initGrid() {
    const defaultScroll = mysteryScrolls[0]
    if (defaultScroll) {
      loadScroll(defaultScroll)
    }
  }

  function clearGrid() {
    activeScroll.value = null
    activeWord.value = null
    activeGrid.value = []
    gridConnections.value = []
  }

  function handleNodeDrop(symbol: string, node: PuzzleNode) {
    if (node.type === 'empty' && !isFinished.value) {
      node.character = symbol
      updateConnections()
      checkWin()
    }
  }

  function handleNodeClick(node: PuzzleNode) {
    if (node.type === 'empty' && selectedTablet.value && !isFinished.value) {
      if (node.character === selectedTablet.value) {
        node.character = undefined
      }
      else {
        node.character = selectedTablet.value
      }
      updateConnections()
      checkWin()
    }
  }

  function updateConnections() {
    const connections: GridConnection[] = []
    const nodes = activeGrid.value

    const filledNodes = nodes.filter(n => n.type === 'anchor' || (n.type === 'empty' && n.character))

    for (let i = 0; i < filledNodes.length; i++) {
      for (let j = i + 1; j < filledNodes.length; j++) {
        const n1 = filledNodes[i]
        const n2 = filledNodes[j]

        const dq = n1.q - n2.q
        const dr = n1.r - n2.r

        const isAdjacent = hexDirections.some(([dirQ, dirR]) => dq === dirQ && dr === dirR)

        if (isAdjacent) {
          connections.push({
            id: `${n1.id}-${n2.id}`,
            q1: n1.q,
            r1: n1.r,
            q2: n2.q,
            r2: n2.r,
            active: true,
          })
        }
      }
    }

    gridConnections.value = connections
  }

  function checkWin() {
    // Basic puzzle check: user formed at least N connections to activate target
    const target = activeGrid.value.find(n => n.type === 'target')
    if (!target || isFinished.value)
      return

    const requiredConnections = Math.max(2, (activeScroll.value?.anchors.length || 2))
    if (gridConnections.value.length >= requiredConnections) {
      isFinished.value = true
      if (activeScroll.value) {
        target.character = activeScroll.value.char
        if (!completedScrollIds.value.includes(activeScroll.value.id)) {
          completedScrollIds.value.push(activeScroll.value.id)
        }
      }
      else {
        target.character = '★'
      }
    }
  }

  return {
    hexSize,
    activeScroll,
    activeWord,
    activeGrid,
    gridConnections,
    selectedTablet,
    isFinished,
    completedScrollIds,
    hoveredNodeId,
    loadScroll,
    initGrid,
    clearGrid,
    handleNodeDrop,
    handleNodeClick,
  }
})
