import type { TreatiseGraphEdge, TreatiseGraphNode } from '../entities/treatise-graph'

export interface TreatiseTreeLayout {
  /** X центра знака в ячейках по id знака. */
  positions: Map<string, number>
  /** Порядок знака слева направо в своём ярусе по id знака. */
  orders: Map<string, number>
  /** Путь длинной связи через промежуточные ярусы: x в ячейках по id связи. */
  viaByEdge: Map<string, number[]>
  width: number
}

interface LayoutNode {
  key: string
  /** Знак; null у виртуальной точки, через которую длинная связь проходит промежуточный ярус. */
  node: TreatiseGraphNode | null
  layer: number
  /** Свои знаки первыми, затем по числу черт; виртуальные точки — в конце. */
  sortKey: readonly [number, number, string]
  x: number
}

interface LayoutSegment {
  from: LayoutNode
  to: LayoutNode
}

interface LayoutComponent {
  key: readonly [number, number, string]
  layers: LayoutNode[][]
  segments: LayoutSegment[]
}

/** Минимальная дистанция между центрами двух знаков, в ячейках. */
const NODE_GAP = 1

/** Дистанция от знака до виртуальной точки длинной связи: вокруг линии остаётся свободный коридор. */
const DUMMY_GAP = 0.6

const DUMMY_DUMMY_GAP = 0.35

const COMPONENT_GAP = 0.6

/** До такого числа сочетаний порядков ярусов порядок ищется полным перебором. */
const EXACT_LIMIT = 300_000

const PULL_PASSES = 6

const CROSSING_WEIGHT = 100_000

const permutationsCache = new Map<number, number[][]>()

function swap<T>(items: T[], a: number, b: number): void {
  const temp = items[a]

  items[a] = items[b]!
  items[b] = temp!
}

/** Следующая перестановка в лексикографическом порядке. */
function nextPermutation(current: number[]): boolean {
  const count = current.length
  let pivot = count - 2

  while (pivot >= 0 && current[pivot]! >= current[pivot + 1]!)
    pivot -= 1

  if (pivot < 0)
    return false

  let successor = count - 1

  while (current[successor]! <= current[pivot]!)
    successor -= 1

  swap(current, pivot, successor)

  for (let left = pivot + 1, right = count - 1; left < right; left += 1, right -= 1)
    swap(current, left, right)

  return true
}

function permutations(count: number): number[][] {
  const cached = permutationsCache.get(count)

  if (cached)
    return cached

  const current = Array.from({ length: count }, (_value, index) => index)
  const result: number[][] = []

  do
    result.push([...current])
  while (nextPermutation(current))

  permutationsCache.set(count, result)

  return result
}

function compareSortKey(a: LayoutNode, b: LayoutNode): number {
  return a.sortKey[0] - b.sortKey[0]
    || a.sortKey[1] - b.sortKey[1]
    || a.sortKey[2].localeCompare(b.sortKey[2])
}

function gapBetween(a: LayoutNode, b: LayoutNode): number {
  if (a.node === null && b.node === null)
    return DUMMY_DUMMY_GAP

  if (a.node === null || b.node === null)
    return DUMMY_GAP

  return NODE_GAP
}

function mean(values: readonly number[]): number {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
}

/** Массив нулей заданной длины. */
function zeros(count: number): number[] {
  const result: number[] = []

  for (let index = 0; index < count; index += 1)
    result.push(0)

  return result
}

/**
 * Расставляет узлы яруса по целям, слева направо, сохраняя порядок и минимальные дистанции.
 * Узел, чья цель слишком близка к уже поставленному, объединяется с соседними в группу:
 * группа центрируется по среднему целей и при необходимости подрастает влево.
 */
function spread(nodes: readonly LayoutNode[], targets: readonly number[]): number[] {
  const result: number[] = []
  const offsets: number[] = []

  for (let index = 0; index < nodes.length; index += 1) {
    let start = index

    for (;;) {
      offsets.length = 0
      offsets.push(0)

      for (let step = start + 1; step <= index; step += 1)
        offsets.push(offsets[offsets.length - 1]! + gapBetween(nodes[step - 1]!, nodes[step]!))

      const origin = mean(targets.slice(start, index + 1)) - offsets[offsets.length - 1]! / 2

      if (start === 0 || origin >= result[start - 1]! + gapBetween(nodes[start - 1]!, nodes[start]!)) {
        for (let step = start; step <= index; step += 1)
          result[step] = origin + offsets[step - start]!

        break
      }

      start -= 1
    }
  }

  return result
}

function segmentCrossings(segments: readonly LayoutSegment[], slotOf: (node: LayoutNode) => number): number {
  let crossings = 0

  for (let i = 0; i < segments.length; i++) {
    const first = segments[i]!

    for (let j = i + 1; j < segments.length; j++) {
      const second = segments[j]!

      if (first.from === second.from || first.to === second.to || first.from.layer !== second.from.layer)
        continue

      if ((slotOf(first.from) - slotOf(second.from)) * (slotOf(first.to) - slotOf(second.to)) < 0)
        crossings += 1
    }
  }

  return crossings
}

/** Точный порядок: перебор всех сочетаний порядков ярусов, минимум пересечений, затем — суммарной длины связей. */
function orderExactly(component: LayoutComponent): boolean {
  const counts = component.layers.map(layer => layer.length)
  const perms = counts.map(count => permutations(count))
  const total = perms.reduce((product, list) => product * list.length, 1)

  if (total > EXACT_LIMIT)
    return false

  const slots = component.layers.map(layer => zeros(layer.length))
  const localIndex = new Map(component.layers.flatMap(layer => layer.map((node, index) => [node, index] as const)))
  const slotOf = (node: LayoutNode): number => slots[node.layer]![localIndex.get(node)!]!

  function evaluate(): number {
    let crossings = 0
    let length = 0

    for (let i = 0; i < component.segments.length; i++) {
      const first = component.segments[i]!
      const fromSlot = slotOf(first.from)
      const toSlot = slotOf(first.to)

      length += Math.abs(toSlot - fromSlot)

      for (let j = i + 1; j < component.segments.length; j++) {
        const second = component.segments[j]!

        if (first.from === second.from || first.to === second.to || first.from.layer !== second.from.layer)
          continue

        if ((fromSlot - slotOf(second.from)) * (toSlot - slotOf(second.to)) < 0)
          crossings += 1
      }
    }

    return crossings * CROSSING_WEIGHT + length
  }

  const choice = zeros(counts.length)
  let bestScore = Number.POSITIVE_INFINITY
  let bestChoice = choice

  for (;;) {
    for (let index = 0; index < perms.length; index += 1) {
      const perm = perms[index]![choice[index]!]

      perm.forEach((local, slot) => slots[index]![local] = slot)
    }

    const score = evaluate()

    if (score < bestScore) {
      bestScore = score
      bestChoice = [...choice]
    }

    let index = 0

    for (; index < choice.length; index += 1) {
      choice[index] += 1

      if (choice[index] < perms[index]!.length)
        break

      choice[index] = 0
    }

    if (index === choice.length)
      break
  }

  component.layers.forEach((layer, index) => {
    layer.splice(0, layer.length, ...perms[index]![bestChoice[index]!]!.map(local => layer[local]!))
  })

  return true
}

/** Эвристический порядок для широких ярусов: усреднение по соседям, затем жадные обмены соседей. */
function orderHeuristically(component: LayoutComponent): void {
  const parentsOf = new Map<LayoutNode, LayoutNode[]>()
  const childrenOf = new Map<LayoutNode, LayoutNode[]>()

  for (const segment of component.segments) {
    parentsOf.set(segment.to, [...(parentsOf.get(segment.to) ?? []), segment.from])
    childrenOf.set(segment.from, [...(childrenOf.get(segment.from) ?? []), segment.to])
  }

  const slotOf = (node: LayoutNode): number => component.layers[node.layer]!.indexOf(node)

  for (let sweep = 0; sweep < 4; sweep += 1) {
    const sortBy = (layerIndex: number, anchorsOf: (node: LayoutNode) => readonly LayoutNode[]): void => {
      component.layers[layerIndex]!.sort((a, b) => {
        const aAnchors = anchorsOf(a)
        const bAnchors = anchorsOf(b)

        return (aAnchors.length > 0 ? mean(aAnchors.map(anchor => slotOf(anchor))) : slotOf(a))
          - (bAnchors.length > 0 ? mean(bAnchors.map(anchor => slotOf(anchor))) : slotOf(b))
          || compareSortKey(a, b)
      })
    }

    for (let index = 1; index < component.layers.length; index += 1)
      sortBy(index, node => parentsOf.get(node) ?? [])

    for (let index = component.layers.length - 2; index >= 0; index -= 1)
      sortBy(index, node => childrenOf.get(node) ?? [])
  }

  for (let round = 0; round < 2; round += 1) {
    const upward = round % 2 === 0
    const indices = component.layers.map((_layer, index) => index)

    for (const index of upward ? indices : [...indices].reverse()) {
      const layer = component.layers[index]!

      for (let slot = 0; slot < layer.length - 1; slot += 1) {
        const before = segmentCrossings(component.segments, slotOf)

        swap(layer, slot, slot + 1)

        if (segmentCrossings(component.segments, slotOf) >= before)
          swap(layer, slot, slot + 1)
      }
    }
  }
}

/** Позиции: узлы стягиваются к центру масс своих связей снизу вверх и сверху вниз. */
function positionComponent(component: LayoutComponent): number {
  const parentsOf = new Map<LayoutNode, LayoutNode[]>()
  const childrenOf = new Map<LayoutNode, LayoutNode[]>()

  for (const segment of component.segments) {
    parentsOf.set(segment.to, [...(parentsOf.get(segment.to) ?? []), segment.from])
    childrenOf.set(segment.from, [...(childrenOf.get(segment.from) ?? []), segment.to])
  }

  for (const layer of component.layers)
    layer.forEach((node, index) => node.x = index + NODE_GAP / 2)

  const pull = (nodes: readonly LayoutNode[], anchorsOf: (node: LayoutNode) => readonly LayoutNode[]): void => {
    const targets = nodes.map((node) => {
      const anchors = anchorsOf(node)

      return anchors.length > 0 ? mean(anchors.map(anchor => anchor.x)) : node.x
    })

    spread(nodes, targets).forEach((value, index) => nodes[index]!.x = value)
  }

  for (let pass = 0; pass < PULL_PASSES; pass += 1) {
    for (let index = 1; index < component.layers.length; index += 1)
      pull(component.layers[index]!, node => parentsOf.get(node) ?? [])

    for (let index = component.layers.length - 2; index >= 0; index -= 1)
      pull(component.layers[index]!, node => childrenOf.get(node) ?? [])
  }

  const all = component.layers.flat()
  const shift = NODE_GAP / 2 - Math.min(...all.map(node => node.x))

  for (const node of all)
    node.x += shift

  return Math.max(...all.map(node => node.x)) + NODE_GAP / 2
}

/**
 * Раскладка древа развития ветви.
 *
 * Ярусы соответствуют tier знаков, длинные связи (想 = 相 + 心) получают виртуальные точки
 * в промежуточных ярусах, чтобы линия прошла свободным коридором. Древо распадается
 * на независимые части — они раскладываются по отдельности и ставятся слева направо:
 * сначала части со своими знаками, внутри — по числу черт.
 */
export function layoutTreatiseTree(nodes: readonly TreatiseGraphNode[], edges: readonly TreatiseGraphEdge[], layerOfTier: ReadonlyMap<number, number>): TreatiseTreeLayout {
  const realByKey = new Map<string, LayoutNode>()

  for (const node of nodes) {
    realByKey.set(node.character.id, {
      key: node.character.id,
      node,
      layer: layerOfTier.get(node.character.tier)!,
      sortKey: [node.isOwn ? 0 : 1, node.character.strokeCount, node.character.id],
      x: 0,
    })
  }

  const segments: LayoutSegment[] = []
  const viaByEdge = new Map<string, LayoutNode[]>()

  for (const edge of edges) {
    const from = realByKey.get(edge.fromId)
    const to = realByKey.get(edge.toId)

    if (!from || !to)
      continue

    const via: LayoutNode[] = []

    for (let layer = from.layer + 1; layer < to.layer; layer += 1) {
      via.push({
        key: `${edge.id}#${layer}`,
        node: null,
        layer,
        sortKey: [2, 0, `${edge.id}#${layer}`],
        x: 0,
      })
    }

    if (via.length > 0)
      viaByEdge.set(edge.id, via)

    let previous = from

    for (const step of [...via, to]) {
      segments.push({ from: previous, to: step })
      previous = step
    }
  }

  const layerCount = Math.max(0, ...[...realByKey.values()].map(node => node.layer)) + 1
  const all = [...realByKey.values(), ...[...viaByEdge.values()].flat()]
  const parent = new Map(all.map(node => [node, node] as const))

  function find(node: LayoutNode): LayoutNode {
    let root = node

    while (parent.get(root) !== root)
      root = parent.get(root)!

    return root
  }

  for (const segment of segments) {
    const fromRoot = find(segment.from)
    const toRoot = find(segment.to)

    if (fromRoot !== toRoot)
      parent.set(fromRoot, toRoot)
  }

  const groups = new Map<LayoutNode, LayoutNode[]>()

  for (const node of all) {
    const root = find(node)

    groups.set(root, [...(groups.get(root) ?? []), node])
  }

  const components: LayoutComponent[] = [...groups.values()]
    .map((members) => {
      const layers = Array.from({ length: layerCount }, () => [] as LayoutNode[])

      for (const node of members)
        layers[node.layer]!.push(node)

      for (const layer of layers)
        layer.sort(compareSortKey)

      const memberSet = new Set(members)
      const real = members.filter((node): node is LayoutNode & { node: TreatiseGraphNode } => node.node !== null)
      // Свои составные знаки первыми; затем — по числу черт корней части.
      const key: [number, number, string] = [
        real.some(node => node.node.isOwn && node.node.character.tier > 0) ? 0 : 1,
        Math.min(...real.map(node => node.node.character.strokeCount)),
        real.map(node => node.node.character.id).sort()[0]!,
      ]

      return {
        key,
        layers,
        segments: segments.filter(segment => memberSet.has(segment.from) && memberSet.has(segment.to)),
      }
    })
    .sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2].localeCompare(b.key[2]))

  const positions = new Map<string, number>()
  const orders = new Map<string, number>()
  const layerBases = zeros(layerCount)
  let offset = 0

  for (const component of components) {
    if (!orderExactly(component))
      orderHeuristically(component)

    const width = positionComponent(component)

    component.layers.forEach((layer, index) => {
      let local = 0

      for (const node of layer) {
        node.x += offset

        if (node.node) {
          positions.set(node.node.character.id, node.x)
          orders.set(node.node.character.id, layerBases[index]! + local)
          local += 1
        }
      }

      layerBases[index]! += local
    })

    offset += width + COMPONENT_GAP
  }

  return {
    positions,
    orders,
    viaByEdge: new Map([...viaByEdge].map(([edgeId, via]) => [edgeId, via.map(node => node.x)])),
    width: Math.max(0, offset - COMPONENT_GAP),
  }
}
