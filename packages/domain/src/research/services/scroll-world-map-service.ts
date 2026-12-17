import type {
  CompletedScrollSolution,
  ScrollFogState,
  ScrollMapStatus,
  ScrollWorldBounds,
  ScrollWorldEdge,
  ScrollWorldEdgeState,
  ScrollWorldMap,
  ScrollWorldMapInputScroll,
  ScrollWorldNode,
  ScrollWorldRegion,
} from '../entities/scroll-world-map'
import type { PuzzleNode, ResearchCharacter } from './research-service'
import { createResearchService, resolveResearchBoardRadius } from './research-service'

export const ORIGIN_SCROLL_ID = 'scroll-ming'
export const SANCTUARY_POSITION = { x: 0, y: 1080, radius: 330 } as const

const COMPACT_ISLAND_RADIUS = 225
const RING2_ISLAND_RADIUS = 270
const RING3_ISLAND_RADIUS = 305
const RING4_ISLAND_RADIUS = 330
const MIN_FALLBACK_SPACING = 940

function resolveScrollIslandRadius(scroll: ScrollWorldMapInputScroll): number {
  if (scroll.useComponentSlots)
    return COMPACT_ISLAND_RADIUS

  const rings = resolveResearchBoardRadius({ tier: scroll.tier }, 2, scroll.chapter)

  if (rings <= 2)
    return RING2_ISLAND_RADIUS

  if (rings === 3)
    return RING3_ISLAND_RADIUS

  return RING4_ISLAND_RADIUS
}

interface RegionMeta {
  id: string
  chapter: number
  name: string
  chineseNumeral: string
}

const REGION_META: readonly RegionMeta[] = [
  { id: 'region-1', chapter: 1, name: 'Долина Света', chineseNumeral: '一' },
  { id: 'region-2', chapter: 2, name: 'Нефритовая Заводь', chineseNumeral: '二' },
  { id: 'region-3', chapter: 3, name: 'Тропа Путника', chineseNumeral: '三' },
  { id: 'region-4', chapter: 4, name: 'Горный Родник', chineseNumeral: '四' },
  { id: 'region-5', chapter: 5, name: 'Ремесленный Посад', chineseNumeral: '五' },
  { id: 'region-6', chapter: 6, name: 'Храмовый Склон', chineseNumeral: '六' },
  { id: 'region-7', chapter: 7, name: 'Долина Стел', chineseNumeral: '七' },
  { id: 'region-8', chapter: 8, name: 'Перевал Журавля', chineseNumeral: '八' },
  { id: 'region-9', chapter: 9, name: 'Туманные Пики', chineseNumeral: '九' },
  { id: 'region-10', chapter: 10, name: 'Созвездие Монаха', chineseNumeral: '十' },
]

/**
 * Curated shan-shui constellation coordinates for all named scrolls.
 * Every pair maintains generous misty breathing room (>= 860 world units).
 */
const CURATED_POSITIONS: Readonly<Record<string, { x: number, y: number }>> = {
  // Region 1 — Долина Света (Origin & East-Northeast arc)
  'scroll-ming': { x: 0, y: 0 },
  'scroll-hsk-95ee': { x: 900, y: -240 }, // 问
  'scroll-hsk-65e9': { x: 1780, y: -460 }, // 早
  'scroll-hsk-661f': { x: 2680, y: -240 }, // 星
  'scroll-hsk-95f4': { x: 3560, y: -520 }, // 间

  // Region 2 — Нефритовая Заводь (East-Southeast arc)
  'scroll-hao': { x: 760, y: 640 },
  'scroll-hsk-6674': { x: 1660, y: 880 }, // 晴
  'scroll-hsk-7406': { x: 2560, y: 660 }, // 理
  'scroll-hsk-54cd': { x: 3460, y: 940 }, // 响
  'scroll-hsk-613f': { x: 4360, y: 680 }, // 愿

  // Region 3 — Тропа Путника (North-Northwest arc)
  'scroll-cong': { x: -640, y: -680 },
  'scroll-hsk-53e4': { x: 220, y: -1240 }, // 古
  'scroll-hsk-6750': { x: 1140, y: -1480 }, // 材
  'scroll-hsk-70df': { x: 2060, y: -1340 }, // 烟
  'scroll-hsk-666f': { x: 2980, y: -1580 }, // 景

  // Region 4 — Горный Родник (West arc)
  'scroll-hsk-6cc9': { x: -1540, y: -460 }, // 泉
  'scroll-hsk-677e': { x: -2440, y: -720 }, // 松
  'scroll-hsk-68af': { x: -3340, y: -380 }, // 梯
  'scroll-hsk-7cae': { x: -4220, y: -680 }, // 粮

  // Region 5 — Ремесленный Посад (South arc, below Sanctuary)
  'scroll-hsk-7fbd': { x: 120, y: 1980 }, // 羽
  'scroll-hsk-70e4': { x: 1020, y: 2240 }, // 烤
  'scroll-hsk-67dc': { x: 1920, y: 2000 }, // 柜
  'scroll-hsk-95f2': { x: 2820, y: 2260 }, // 闲

  // Region 6 — Храмовый Склон (High Northwest arc)
  'scroll-hsk-5bfa': { x: -1460, y: -1380 }, // 寺
  'scroll-hsk-58a8': { x: -2360, y: -1720 }, // 墨
  'scroll-hsk-7089': { x: -1520, y: -2340 }, // 炉
  'scroll-hsk-679d': { x: -580, y: -2240 }, // 枝

  // Region 7 — Долина Стел (Far East crown)
  'scroll-hsk-7891': { x: 4440, y: -240 }, // 碑
  'scroll-hsk-5824': { x: 5340, y: -540 }, // 堤
  'scroll-hsk-971c': { x: 5360, y: 420 }, // 霜
  'scroll-hsk-68cb': { x: 6260, y: 120 }, // 棋

  // Region 8 — Перевал Журавля (High North ridge)
  'scroll-hsk-67cf': { x: 380, y: -2440 }, // 柏
  'scroll-hsk-708a': { x: 1320, y: -2580 }, // 炊
  'scroll-hsk-7aff': { x: 2280, y: -2420 }, // 竿
  'scroll-hsk-9e3d': { x: 3240, y: -2660 }, // 鸽

  // Region 9 — Туманные Пики (Far Southeast peaks)
  'scroll-hsk-5ca9': { x: 3740, y: 1940 }, // 岩
  'scroll-hsk-7076': { x: 4640, y: 1680 }, // 灶
  'scroll-hsk-96fe': { x: 5540, y: 1460 }, // 雾
  'scroll-hsk-8f74': { x: 6420, y: 1180 }, // 轴

  // Region 10 — Созвездие Монаха (Ancient Western-Southwestern constellation)
  'scroll-lin': { x: -960, y: 440 }, // 林
  'scroll-sen': { x: -1900, y: 380 }, // 森
  'scroll-fen': { x: -2820, y: 600 }, // 焚
  'scroll-xiang': { x: -1780, y: 1220 }, // 相
  'scroll-think': { x: -2700, y: 1460 }, // 想
  'scroll-ji': { x: -920, y: 1360 }, // 吉
  'scroll-zhe': { x: -1480, y: 2180 }, // 喆
  'scroll-xi': { x: -2440, y: 2380 }, // 囍
}

/**
 * Curated Qi trail connections forming a coherent world constellation graph.
 */
const CURATED_EDGES: readonly (readonly [string, string])[] = [
  // Region 1 trail from Origin
  ['scroll-ming', 'scroll-hsk-95ee'],
  ['scroll-hsk-95ee', 'scroll-hsk-65e9'],
  ['scroll-hsk-65e9', 'scroll-hsk-661f'],
  ['scroll-hsk-661f', 'scroll-hsk-95f4'],

  // Region 2 trail from Origin
  ['scroll-ming', 'scroll-hao'],
  ['scroll-hao', 'scroll-hsk-6674'],
  ['scroll-hsk-6674', 'scroll-hsk-7406'],
  ['scroll-hsk-7406', 'scroll-hsk-54cd'],
  ['scroll-hsk-54cd', 'scroll-hsk-613f'],

  // Region 3 trail from Origin
  ['scroll-ming', 'scroll-cong'],
  ['scroll-cong', 'scroll-hsk-53e4'],
  ['scroll-hsk-53e4', 'scroll-hsk-6750'],
  ['scroll-hsk-6750', 'scroll-hsk-70df'],
  ['scroll-hsk-70df', 'scroll-hsk-666f'],

  // Region 4 trail from Region 3
  ['scroll-cong', 'scroll-hsk-6cc9'],
  ['scroll-hsk-6cc9', 'scroll-hsk-677e'],
  ['scroll-hsk-677e', 'scroll-hsk-68af'],
  ['scroll-hsk-68af', 'scroll-hsk-7cae'],

  // Region 5 trail from Region 2
  ['scroll-hao', 'scroll-hsk-7fbd'],
  ['scroll-hsk-7fbd', 'scroll-hsk-70e4'],
  ['scroll-hsk-70e4', 'scroll-hsk-67dc'],
  ['scroll-hsk-67dc', 'scroll-hsk-95f2'],

  // Region 6 trail from Region 3 & 4
  ['scroll-hsk-6cc9', 'scroll-hsk-5bfa'],
  ['scroll-hsk-5bfa', 'scroll-hsk-58a8'],
  ['scroll-hsk-58a8', 'scroll-hsk-7089'],
  ['scroll-hsk-7089', 'scroll-hsk-679d'],

  // Region 7 trail from Regions 1 & 2
  ['scroll-hsk-95f4', 'scroll-hsk-7891'],
  ['scroll-hsk-613f', 'scroll-hsk-7891'],
  ['scroll-hsk-7891', 'scroll-hsk-5824'],
  ['scroll-hsk-7891', 'scroll-hsk-971c'],
  ['scroll-hsk-5824', 'scroll-hsk-68cb'],
  ['scroll-hsk-971c', 'scroll-hsk-68cb'],

  // Region 8 trail from Regions 3 & 6
  ['scroll-hsk-679d', 'scroll-hsk-67cf'],
  ['scroll-hsk-67cf', 'scroll-hsk-708a'],
  ['scroll-hsk-708a', 'scroll-hsk-7aff'],
  ['scroll-hsk-7aff', 'scroll-hsk-9e3d'],
  ['scroll-hsk-666f', 'scroll-hsk-9e3d'],

  // Region 9 trail from Regions 5 & 7
  ['scroll-hsk-95f2', 'scroll-hsk-5ca9'],
  ['scroll-hsk-5ca9', 'scroll-hsk-7076'],
  ['scroll-hsk-7076', 'scroll-hsk-96fe'],
  ['scroll-hsk-96fe', 'scroll-hsk-8f74'],
  ['scroll-hsk-971c', 'scroll-hsk-96fe'],

  // Region 10 — Ancient Monk Constellation from Origin
  ['scroll-ming', 'scroll-lin'],
  ['scroll-lin', 'scroll-sen'],
  ['scroll-sen', 'scroll-fen'],
  ['scroll-lin', 'scroll-xiang'],
  ['scroll-xiang', 'scroll-think'],
  ['scroll-lin', 'scroll-ji'],
  ['scroll-ji', 'scroll-zhe'],
  ['scroll-zhe', 'scroll-xi'],
  ['scroll-think', 'scroll-xi'],
]

function isRevealedStatus(status: ScrollMapStatus): boolean {
  return status === 'completed' || status === 'ready' || status === 'missing-components'
}

function getRegionMeta(chapter: number): RegionMeta {
  const found = REGION_META.find(region => region.chapter === chapter)

  if (found)
    return found

  return REGION_META[REGION_META.length - 1]!
}

function findNonOverlappingPosition(existing: readonly { x: number, y: number }[], seedIndex: number): { x: number, y: number } {
  const goldenAngle = 2.399963229728653

  for (let attempt = seedIndex; attempt < seedIndex + 400; attempt++) {
    const distance = 2200 + attempt * 180
    const angle = attempt * goldenAngle
    const candidate = {
      x: Math.round(Math.cos(angle) * distance),
      y: Math.round(Math.sin(angle) * distance),
    }

    const collides = existing.some(point => Math.hypot(point.x - candidate.x, point.y - candidate.y) < MIN_FALLBACK_SPACING)

    if (!collides)
      return candidate
  }

  return { x: 7400 + seedIndex * MIN_FALLBACK_SPACING, y: 0 }
}

function resolveEdgeState(fromNode: ScrollWorldNode, toNode: ScrollWorldNode): ScrollWorldEdgeState {
  if (fromNode.fogState === 'hidden' || toNode.fogState === 'hidden')
    return 'hidden'

  if (fromNode.status === 'completed' && toNode.status === 'completed')
    return 'completed'

  if (fromNode.fogState === 'revealed' && toNode.fogState === 'revealed')
    return 'active'

  return 'glimpse'
}

function computeBounds(nodes: readonly ScrollWorldNode[]): ScrollWorldBounds {
  const visibleNodes = nodes.filter(node => node.fogState !== 'hidden')
  const source = visibleNodes.length > 0 ? visibleNodes : nodes

  if (source.length === 0)
    return { minX: -900, maxX: 900, minY: -900, maxY: 900 }

  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY

  for (const node of source) {
    minX = Math.min(minX, node.x - node.radius)
    maxX = Math.max(maxX, node.x + node.radius)
    minY = Math.min(minY, node.y - node.radius)
    maxY = Math.max(maxY, node.y + node.radius)
  }

  return { minX, maxX, minY, maxY }
}

export interface BuildScrollWorldMapOptions {
  scrolls: readonly ScrollWorldMapInputScroll[]
  getStatus: (scroll: ScrollWorldMapInputScroll) => ScrollMapStatus
}

/**
 * Builds the Scroll World Map constellation graph, region summaries, and fog-of-war states.
 *
 * Fog rules:
 * - `revealed`: scroll is owned/discovered (`ready`, `missing-components`, or `completed`).
 * - `glimpse`: directly adjacent to a `revealed` scroll (or the origin scroll when nothing is revealed yet).
 * - `hidden`: deep in the mist beyond the explored frontier.
 */
export function buildScrollWorldMap(options: BuildScrollWorldMapOptions): ScrollWorldMap {
  const { scrolls, getStatus } = options
  const occupied: { x: number, y: number }[] = [
    { x: SANCTUARY_POSITION.x, y: SANCTUARY_POSITION.y },
  ]
  const positionById = new Map<string, { x: number, y: number }>()

  for (const [id, pos] of Object.entries(CURATED_POSITIONS)) {
    positionById.set(id, pos)
    occupied.push(pos)
  }

  const statusById = new Map<string, ScrollMapStatus>()
  let fallbackSeed = 0

  for (const scroll of scrolls) {
    statusById.set(scroll.id, getStatus(scroll))

    if (!positionById.has(scroll.id)) {
      const pos = findNonOverlappingPosition(occupied, fallbackSeed++)
      positionById.set(scroll.id, pos)
      occupied.push(pos)
    }
  }

  const scrollIds = new Set(scrolls.map(scroll => scroll.id))
  const edgePairs: [string, string][] = []
  const adjacency = new Map<string, Set<string>>()

  function connect(a: string, b: string) {
    if (!scrollIds.has(a) || !scrollIds.has(b) || a === b)
      return

    const existingA = adjacency.get(a) ?? new Set<string>()
    const existingB = adjacency.get(b) ?? new Set<string>()

    if (existingA.has(b))
      return

    existingA.add(b)
    existingB.add(a)
    adjacency.set(a, existingA)
    adjacency.set(b, existingB)
    edgePairs.push([a, b])
  }

  for (const [fromId, toId] of CURATED_EDGES)
    connect(fromId, toId)

  // Attach all remaining components to the constellation. Connecting each
  // isolated node to an arbitrary nearest neighbor can create detached pairs.
  // Only connect across the reachable boundary and keep all curated trails.
  const reachable = new Set<string>()
  function visitComponent(start: string) {
    const queue = [start]

    for (let index = 0; index < queue.length; index++) {
      const current = queue[index]!

      if (reachable.has(current))
        continue

      reachable.add(current)
      queue.push(...adjacency.get(current) ?? [])
    }
  }

  const root = scrollIds.has(ORIGIN_SCROLL_ID) ? ORIGIN_SCROLL_ID : scrolls[0]?.id

  if (root)
    visitComponent(root)

  while (reachable.size < scrolls.length) {
    let next: [string, string] | undefined
    let nearestDist = Number.POSITIVE_INFINITY

    for (const from of reachable) {
      const fromPosition = positionById.get(from)!

      for (const to of scrolls) {
        if (reachable.has(to.id))
          continue

        const toPosition = positionById.get(to.id)!
        const distance = Math.hypot(fromPosition.x - toPosition.x, fromPosition.y - toPosition.y)

        if (distance < nearestDist) {
          nearestDist = distance
          next = [from, to.id]
        }
      }
    }

    if (!next)
      break

    connect(...next)
    visitComponent(next[1])
  }

  const revealedIds = new Set<string>()

  for (const scroll of scrolls) {
    const status = statusById.get(scroll.id)!

    if (isRevealedStatus(status))
      revealedIds.add(scroll.id)
  }

  const hasCompletedAny = scrolls.some(scroll => statusById.get(scroll.id) === 'completed')
  const originExists = scrollIds.has(ORIGIN_SCROLL_ID)

  // Determine fog state per scroll.
  const fogById = new Map<string, ScrollFogState>()

  for (const scroll of scrolls) {
    if (revealedIds.has(scroll.id)) {
      fogById.set(scroll.id, 'revealed')
      continue
    }

    // Before the very first scroll is acquired, keep only the Origin lantern visible in the mist.
    if (revealedIds.size === 0) {
      const isOrigin = originExists ? scroll.id === ORIGIN_SCROLL_ID : scroll === scrolls[0]
      fogById.set(scroll.id, isOrigin ? 'glimpse' : 'hidden')
      continue
    }

    const neighbors = adjacency.get(scroll.id)
    const touchesRevealed = neighbors
      ? [...neighbors].some(neighborId => revealedIds.has(neighborId))
      : false

    // While the player is still working on their very first scroll (none completed yet),
    // show only a single gentle hint ahead along Chapter 1 so the opening feels focused.
    if (!hasCompletedAny && revealedIds.size === 1 && revealedIds.has(ORIGIN_SCROLL_ID)) {
      fogById.set(scroll.id, scroll.id === 'scroll-hsk-95ee' ? 'glimpse' : 'hidden')
      continue
    }

    fogById.set(scroll.id, touchesRevealed ? 'glimpse' : 'hidden')
  }

  const nodes: ScrollWorldNode[] = scrolls.map((scroll, index) => {
    const pos = positionById.get(scroll.id)!
    const region = getRegionMeta(scroll.chapter)

    return {
      id: scroll.id,
      scrollId: scroll.id,
      targetCharacterId: scroll.targetCharacterId,
      x: pos.x,
      y: pos.y,
      radius: resolveScrollIslandRadius(scroll),
      regionId: region.id,
      chapter: region.chapter,
      status: statusById.get(scroll.id)!,
      fogState: fogById.get(scroll.id)!,
      orderIndex: index,
    }
  })

  const nodeById = new Map(nodes.map(node => [node.id, node]))

  const edges: ScrollWorldEdge[] = edgePairs.map(([fromId, toId]) => {
    const fromNode = nodeById.get(fromId)!
    const toNode = nodeById.get(toId)!

    return {
      id: `${fromId}--${toId}`,
      fromId,
      toId,
      state: resolveEdgeState(fromNode, toNode),
    }
  })

  const regions: ScrollWorldRegion[] = REGION_META
    .map((meta) => {
      const regionNodes = nodes.filter(node => node.regionId === meta.id)

      if (regionNodes.length === 0)
        return null

      const revealedCount = regionNodes.filter(node => node.fogState === 'revealed').length
      const completedCount = regionNodes.filter(node => node.status === 'completed').length
      const visible = regionNodes.some(node => node.fogState !== 'hidden')
      const sumX = regionNodes.reduce((sum, node) => sum + node.x, 0)
      const minY = regionNodes.reduce((min, node) => Math.min(min, node.y - node.radius), Number.POSITIVE_INFINITY)

      return {
        ...meta,
        centerX: Math.round(sumX / regionNodes.length),
        centerY: Math.round(minY - 84),
        revealedCount,
        completedCount,
        totalCount: regionNodes.length,
        visible,
      }
    })
    .filter((region): region is ScrollWorldRegion => region !== null)

  return {
    nodes,
    edges,
    regions,
    bounds: computeBounds(nodes),
    sanctuaryPosition: { ...SANCTUARY_POSITION },
  }
}

const HEX_DIRECTIONS: readonly (readonly [number, number])[] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
]

function stepTowardOrigin(q: number, r: number): [number, number] {
  let bestQ = q
  let bestR = r
  let bestDist = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))

  for (const [dq, dr] of HEX_DIRECTIONS) {
    const nq = q + dq
    const nr = r + dr
    const dist = Math.max(Math.abs(nq), Math.abs(nr), Math.abs(nq + nr))

    if (dist < bestDist) {
      bestDist = dist
      bestQ = nq
      bestR = nr
    }
  }

  return [bestQ, bestR]
}

function findBridgeGlyphs(
  fromGlyph: string,
  goalGlyph: string,
  steps: number,
  pool: readonly string[],
  isRelated: (first: string, second: string) => boolean,
  used: Set<string>,
): string[] | null {
  if (steps === 0)
    return isRelated(fromGlyph, goalGlyph) ? [] : null

  for (const candidate of pool) {
    if (used.has(candidate) || !isRelated(fromGlyph, candidate))
      continue

    used.add(candidate)
    const tail = findBridgeGlyphs(
      candidate,
      goalGlyph,
      steps - 1,
      pool,
      isRelated,
      used,
    )

    if (tail !== null)
      return [candidate, ...tail]

    used.delete(candidate)
  }

  return null
}

/**
 * Generates a valid visual solution board for scrolls that were completed before
 * solution persistence was added (legacy saves & dev presets).
 */
export function createFallbackScrollSolution(
  characters: readonly ResearchCharacter[],
  characterId: string,
  useComponentSlots = false,
  chapter?: number,
): CompletedScrollSolution {
  const service = createResearchService(characters)
  const board = service.createBoard(characterId, useComponentSlots, chapter)
  const nodes: PuzzleNode[] = board.nodes.map(node => ({ ...node }))

  if (useComponentSlots) {
    for (const node of nodes) {
      if (node.requiredCharacter)
        node.character = node.requiredCharacter
    }

    const evaluated = service.evaluate(nodes)

    return {
      nodes,
      connections: evaluated.connections,
      radius: board.radius,
      hexSize: board.hexSize,
    }
  }

  const targetNode = nodes.find(node => node.type === 'target')
  const anchors = nodes.filter(node => node.type === 'anchor')
  const nodeByCoord = new Map(nodes.map(node => [`${node.q},${node.r}`, node]))

  if (targetNode?.character) {
    const pool = characters
      .filter(character => character.id !== characterId && character.char !== targetNode.character)
      .map(character => character.char)
    const usedGlyphs = new Set<string>()

    for (const anchor of anchors) {
      if (!anchor.character)
        continue

      const pathNodes: PuzzleNode[] = []
      let currQ = anchor.q
      let currR = anchor.r

      while (currQ !== 0 || currR !== 0) {
        const [nextQ, nextR] = stepTowardOrigin(currQ, currR)

        if (nextQ === 0 && nextR === 0)
          break

        const cell = nodeByCoord.get(`${nextQ},${nextR}`)

        if (cell && cell.type === 'empty')
          pathNodes.push(cell)

        currQ = nextQ
        currR = nextR
      }

      if (pathNodes.length === 0)
        continue

      const bridge = findBridgeGlyphs(
        anchor.character,
        targetNode.character,
        pathNodes.length,
        pool,
        service.isRelatedSymbols,
        new Set(usedGlyphs),
      ) ?? findBridgeGlyphs(
        anchor.character,
        targetNode.character,
        pathNodes.length,
        pool,
        service.isRelatedSymbols,
        new Set(),
      )

      if (bridge) {
        pathNodes.forEach((cell, idx) => {
          const glyph = bridge[idx]

          if (glyph) {
            cell.character = glyph
            usedGlyphs.add(glyph)
          }
        })
      }
    }
  }

  const evaluated = service.evaluate(nodes)

  return {
    nodes,
    connections: evaluated.connections,
    radius: board.radius,
    hexSize: board.hexSize,
  }
}
