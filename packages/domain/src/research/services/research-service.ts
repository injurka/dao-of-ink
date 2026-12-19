export const FIRST_SCROLL_COMPLETION_REPUTATION = 1

export interface ResearchCharacter {
  id: string
  char: string
  components: readonly string[]
  themeGroupId: string
  tier?: number
  hskLevel?: number | null
}

export interface PuzzleNode {
  id: string
  q: number
  r: number
  type: 'empty' | 'anchor' | 'target'
  character?: string
  requiredCharacter?: string
}

export interface GridConnection {
  id: string
  q1: number
  r1: number
  q2: number
  r2: number
  active: boolean
}

export interface ResearchBoard {
  nodes: PuzzleNode[]
  radius: number
  hexSize: number
}

const directions = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]] as const

/**
 * Scales hex-board ring count organically with character tier, chapter depth, and component count:
 * - 2 rings (19 hexes): early scrolls (HSK 1–3, tier 1) & tier-1 monk scrolls
 * - 3 rings (37 hexes): mid chapters (HSK 4–6) or tier-2 characters
 * - 4 rings (61 hexes): late chapters (HSK 7–9), tier-3 masterpieces, or 4+ components
 */
export function resolveResearchBoardRadius(target: Pick<ResearchCharacter, 'tier' | 'hskLevel'>, keysCount: number, chapter?: number): number {
  const tier = target.tier ?? 1
  const hskBand = chapter !== undefined
    ? (chapter <= 9 ? chapter : 1)
    : (target.hskLevel ?? 1)

  let baseRadius = 2

  if (tier >= 3 || hskBand >= 7)
    baseRadius = 4
  else if (tier >= 2 || hskBand >= 4)
    baseRadius = 3

  return Math.max(baseRadius, keysCount)
}

function resolveResearchHexSize(radius: number): number {
  if (radius <= 2)
    return 42

  if (radius === 3)
    return 37

  return Math.min(32, 250 / (Math.sqrt(3) * (radius + 0.5)))
}

export function createResearchService(characters: readonly ResearchCharacter[]) {
  const bySymbol = new Map(characters.flatMap(character => [
    [character.id, character] as const,
    [character.char, character] as const,
  ]))

  function isRelatedSymbols(first: string, second: string): boolean {
    const a = bySymbol.get(first)
    const b = bySymbol.get(second)

    if (!a || !b || a.id === b.id)
      return false

    const aComponents = a.components.map(id => bySymbol.get(id)?.id ?? id)
    const bComponents = b.components.map(id => bySymbol.get(id)?.id ?? id)

    return aComponents.includes(b.id)
      || bComponents.includes(a.id)
      || aComponents.some(id => bComponents.includes(id))
      || Boolean(a.themeGroupId && a.themeGroupId === b.themeGroupId)
  }

  function createBoard(
    characterId: string,
    useComponentSlots = false,
    chapter?: number,
    layout = Math.floor(Math.random() * 1_000_000),
  ): ResearchBoard {
    const target = bySymbol.get(characterId)

    if (!target)
      throw new Error(`Unknown research character: ${characterId}`)

    const keys = target.components.map(id => bySymbol.get(id)?.char).filter((char): char is string => !!char)

    if (keys.length < 2)
      throw new Error('Research requires at least two known components')

    if (useComponentSlots && keys.length === 2) {
      return {
        radius: 2,
        hexSize: 44,
        nodes: [
          {
            id: '-1,0',
            q: -1,
            r: 0,
            type: 'empty',
            requiredCharacter: keys[0],
          },
          {
            id: '0,0',
            q: 0,
            r: 0,
            type: 'target',
            character: target.char,
          },
          {
            id: '1,0',
            q: 1,
            r: 0,
            type: 'empty',
            requiredCharacter: keys[1],
          },
        ],
      }
    }

    const radius = resolveResearchBoardRadius(target, keys.length, chapter)
    const perimeter: { q: number, r: number }[] = []
    let q = 0
    let r = radius

    for (const [dq, dr] of [[1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1], [1, 0]]) {
      for (let step = 0; step < radius; step++) {
        perimeter.push({ q, r })
        q += dq
        r += dr
      }
    }

    // У двух частей оставляем между ними от двух до трёх сторон кольца.
    // Так обе дорожки до центра независимы, а ключи не лежат на одном диаметре.
    const start = layout % perimeter.length
    const gap = keys.length === 2
      ? radius * 2 + Math.floor(layout / perimeter.length) % radius
      : perimeter.length / keys.length
    const anchors = new Map<string, string>(keys.map((char, index) => {
      const position = perimeter[(start + Math.floor(index * gap)) % perimeter.length]!

      return [`${position.q},${position.r}`, char] as const
    }))
    const nodes: PuzzleNode[] = []

    for (let q = -radius; q <= radius; q++) {
      for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
        const id = `${q},${r}`
        const anchorCharacter = anchors.get(id)
        const isCenterTarget = q === 0 && r === 0

        nodes.push({
          id,
          q,
          r,
          type: isCenterTarget ? 'target' : (anchorCharacter ? 'anchor' : 'empty'),
          character: isCenterTarget ? target.char : anchorCharacter,
        })
      }
    }

    return { nodes, radius, hexSize: resolveResearchHexSize(radius) }
  }

  function evaluate(nodes: readonly PuzzleNode[], minDistinctTablets = 0) {
    const filled = new Map(nodes.filter(node => node.character).map(node => [`${node.q},${node.r}`, node]))
    const connections: GridConnection[] = []
    const graph = new Map<string, string[]>()

    for (const node of filled.values()) {
      // Visit only three directions so each edge is created once.
      for (const [dq, dr] of directions.slice(0, 3)) {
        const neighbor = filled.get(`${node.q + dq},${node.r + dr}`)

        if (!neighbor || !isRelatedSymbols(node.character!, neighbor.character!))
          continue

        const first = `${node.q},${node.r}`
        const second = `${neighbor.q},${neighbor.r}`
        connections.push({
          id: `${first}:${second}`,
          q1: node.q,
          r1: node.r,
          q2: neighbor.q,
          r2: neighbor.r,
          active: true,
        })
        graph.set(first, [...(graph.get(first) ?? []), second])
        graph.set(second, [...(graph.get(second) ?? []), first])
      }
    }

    const componentSlots = nodes.filter(node => node.requiredCharacter)

    if (componentSlots.length > 0) {
      const matched = componentSlots.filter(slot => slot.character === slot.requiredCharacter)
      const matchedIds = new Set(matched.map(slot => slot.id))

      return {
        connections: connections.filter(link => matchedIds.has(`${link.q1},${link.r1}`) || matchedIds.has(`${link.q2},${link.r2}`)),
        connectedDistinctCount: new Set(matched.map(slot => slot.character)).size,
        isFinished: matched.length === componentSlots.length,
      }
    }

    const anchors = nodes.filter(node => node.type === 'anchor')
    const targetNode = nodes.find(node => node.type === 'target')
    const startNode = targetNode ?? anchors[0]
    const visited = new Set<string>()
    const queue = startNode ? [`${startNode.q},${startNode.r}`] : []

    for (let index = 0; index < queue.length; index++) {
      const id = queue[index]!

      if (visited.has(id))
        continue

      visited.add(id)
      queue.push(...(graph.get(id) ?? []).filter(next => !visited.has(next)))
    }

    const distinctTablets = new Set<string>()

    for (const id of visited) {
      const node = filled.get(id)

      if (node?.type === 'empty' && node.character)
        distinctTablets.add(bySymbol.get(node.character)?.id ?? node.character)
    }

    return {
      connections,
      connectedDistinctCount: distinctTablets.size,
      isFinished: anchors.length > 1
        && distinctTablets.size >= minDistinctTablets
        && (!targetNode || visited.has(`${targetNode.q},${targetNode.r}`))
        && anchors.every(node => visited.has(`${node.q},${node.r}`)),
    }
  }

  return { createBoard, evaluate, isRelatedSymbols }
}
