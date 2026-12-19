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

// Маршруты привязаны к знакам, чтобы порядок каталога и прогресс игрока
// не сдвигали уже знакомые участки карты. Между долинами есть место для подписей.
const ATLAS: Record<string, readonly [number, number]> = {
  // Долина Света
  明: [0, 0],
  问: [930, -260],
  早: [1900, -100],
  星: [2810, -370],
  间: [3630, -820],
  休: [420, -1120],
  杯: [890, -1980],
  菜: [1820, -1770],
  唱: [2630, -2210],
  读: [2200, -1020],
  // Нефритовая Заводь
  好: [1060, 1290],
  晴: [1830, 1840],
  理: [2730, 1430],
  响: [3640, 1760],
  愿: [4050, 2640],
  记: [1010, 2480],
  笔: [1610, 3310],
  等: [2530, 3630],
  笑: [3310, 3170],
  站: [2670, 2520],
  // Тропа Путника
  从: [-1090, -410],
  古: [-1850, -1080],
  材: [-2810, -890],
  烟: [-3530, -230],
  景: [-3830, -1170],
  草: [-2010, -90],
  灯: [-1190, -1900],
  树: [-2240, -2170],
  海: [-3150, -1910],
  河: [-4040, -2250],
  // Горный Родник
  泉: [-5410, -900],
  松: [-6180, -260],
  梯: [-7080, -480],
  粮: [-7950, -90],
  晨: [-5860, -1810],
  云: [-6770, -2150],
  油: [-7550, -1680],
  味: [-8280, -1060],
  温: [-6690, -1250],
  // Ремесленный Посад
  羽: [5360, 2220],
  烤: [6180, 1570],
  柜: [7110, 1310],
  闲: [7790, 2010],
  湖: [6500, 2480],
  墙: [5650, 3150],
  架: [6600, 3560],
  录: [7460, 3120],
  配: [8410, 2870],
  // Храмовый Склон
  寺: [-4030, -4090],
  墨: [-4910, -3710],
  炉: [-5700, -4230],
  枝: [-6500, -4820],
  雷: [-4920, -4780],
  潮: [-5790, -5390],
  柴: [-4720, -5710],
  珠: [-3820, -5330],
  峰: [-3160, -4640],
  // Долина Стел
  碑: [3460, -4010],
  堤: [4220, -4690],
  霜: [4500, -3710],
  棋: [5270, -4310],
  苗: [3500, -5500],
  谜: [4420, -5800],
  陶: [5220, -5330],
  雕: [6130, -4920],
  灌: [6180, -3890],
  // Перевал Журавля
  柏: [-1660, -4560],
  炊: [-770, -4140],
  竿: [180, -3820],
  鸽: [1060, -4310],
  缘: [-1010, -5400],
  雅: [-80, -5700],
  槽: [810, -5290],
  滨: [1690, -5540],
  掩: [30, -4780],
  // Туманные Пики
  岩: [5060, -630],
  灶: [5780, -20],
  雾: [6740, -280],
  轴: [7670, -40],
  晓: [5400, -1610],
  铭: [6230, -2090],
  酿: [7160, -1900],
  莲: [7940, -1390],
  蕾: [6560, -1170],
  // Созвездие Монаха
  林: [-1090, 1180],
  森: [-2070, 1540],
  焚: [-3010, 1260],
  相: [-2580, 2350],
  想: [-3570, 2110],
  吉: [-1240, 2310],
  喆: [-1910, 3070],
  囍: [-2950, 3250],
}

const TRAILS = [
  '明问早星间',
  '问休杯菜唱',
  '菜读星',
  '明好晴理响愿',
  '晴记笔等笑愿',
  '理站笑',
  '明从古材烟景',
  '从草烟',
  '古灯树海河',
  '材海',
  '景泉松梯粮',
  '泉晨云油味粮',
  '云温梯',
  '愿羽烤柜闲',
  '烤湖墙架录配',
  '湖录闲',
  '河寺墨炉枝',
  '寺雷潮柴珠峰',
  '雷柴',
  '寺峰',
  '唱碑堤棋霜碑',
  '堤苗谜陶雕灌棋',
  '陶棋',
  '峰柏炊竿鸽',
  '柏缘雅槽滨',
  '槽鸽',
  '竿掩雅',
  '间岩灶雾轴',
  '岩晓铭酿莲轴',
  '酿蕾雾',
  '灌铭',
  '明林森焚',
  '相想囍',
  '林吉喆囍',
  '森相',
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

// Дополнительные свитки растут от границы своей области, а не от общей спирали.
function extendRegion(origin: { x: number, y: number }, occupied: readonly { x: number, y: number }[]) {
  for (let ring = 1; ; ring++) {
    const count = 6 * ring

    for (let i = 0; i < count; i++) {
      const angle = 2 * Math.PI * i / count
      const x = Math.round(origin.x + Math.cos(angle) * ring * 1000)
      const y = Math.round(origin.y + Math.sin(angle) * ring * 1000)

      if (occupied.every(p => Math.hypot(p.x - x, p.y - y) >= MIN_FALLBACK_SPACING))
        return { x, y }
    }
  }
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

  const idByGlyph = new Map(scrolls.map(s => [s.char, s.id]))
  const statusById = new Map(scrolls.map(s => [s.id, getStatus(s)]))

  for (const scroll of scrolls) {
    const point = ATLAS[scroll.char]

    if (point) {
      const pos = { x: point[0], y: point[1] }
      positionById.set(scroll.id, pos)
      occupied.push(pos)
    }
  }

  for (const scroll of scrolls) {
    if (positionById.has(scroll.id))
      continue

    const neighbor = scrolls.find(s => s.chapter === scroll.chapter && positionById.has(s.id))
    const pos = extendRegion(neighbor ? positionById.get(neighbor.id)! : { x: 0, y: 0 }, occupied)
    positionById.set(scroll.id, pos)
    occupied.push(pos)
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

  for (const trail of TRAILS) {
    let last: string | undefined

    for (const glyph of trail) {
      const id = idByGlyph.get(glyph)

      if (last && id)
        connect(last, id)

      last = id
    }
  }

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
      const shown = regionNodes.filter(node => node.fogState === 'revealed')
      // Не тянем название к скрытым свиткам на другом конце долины.
      const source = shown.length ? shown : regionNodes
      const left = Math.min(...source.map(n => n.x))
      const right = Math.max(...source.map(n => n.x))
      const top = Math.min(...source.map(n => n.y - n.radius))

      return {
        ...meta,
        centerX: Math.round((left + right) / 2),
        centerY: Math.round(top - 320),
        revealedCount,
        completedCount,
        totalCount: regionNodes.length,
        visible: revealedCount > 0,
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

/** Builds a visual board for scrolls granted by tutorial skip or dev presets. */
export function createFallbackScrollSolution(
  characters: readonly ResearchCharacter[],
  characterId: string,
  useComponentSlots = false,
  chapter?: number,
): CompletedScrollSolution {
  const service = createResearchService(characters)
  // У выданного без прохождения свитка рисунок остаётся одинаковым после перезагрузки.
  const layout = Array.from(characterId).reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 0)
  const board = service.createBoard(
    characterId,
    useComponentSlots,
    chapter,
    layout,
  )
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
