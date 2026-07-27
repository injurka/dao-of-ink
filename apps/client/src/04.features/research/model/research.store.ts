import type { GridConnection, PuzzleNode } from '../types'

export const useResearchStore = defineStore('research', () => {
  const hexSize = ref(38)
  const activeWord = ref<string | null>(null)
  const activeGrid = ref<PuzzleNode[]>([])
  const gridConnections = ref<GridConnection[]>([])
  const selectedTablet = ref<string | null>('火')
  const isFinished = ref(false)

  // Hex direction neighbors
  const hexDirections = [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ]

  function initGrid() {
    activeWord.value = 'Секрет'
    isFinished.value = false
    const grid: PuzzleNode[] = []

    const radius = 2
    for (let q = -radius; q <= radius; q++) {
      for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
        let type: 'empty' | 'anchor' | 'target' = 'empty'
        let char

        if (q === 0 && r === 0) {
          type = 'target'
          char = '?'
        }
        else if (q === 0 && r === -2) {
          type = 'anchor'
          char = '水'
        }
        else if (q === -2 && r === 2) {
          type = 'anchor'
          char = '木'
        }
        else if (q === 2 && r === 0) {
          type = 'anchor'
          char = '火'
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

  function clearGrid() {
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
    // Basic mock check: if user placed enough items to form some connections
    if (gridConnections.value.length >= 3) {
      isFinished.value = true
      const target = activeGrid.value.find(n => n.type === 'target')
      if (target) {
        target.character = 'Огонь!'
      }
    }
  }

  return {
    hexSize,
    activeWord,
    activeGrid,
    gridConnections,
    selectedTablet,
    isFinished,
    initGrid,
    clearGrid,
    handleNodeDrop,
    handleNodeClick,
  }
})
