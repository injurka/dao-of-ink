import type { TreatiseBranchGraph, TreatiseGraphNode } from '@dao-of-ink/domain'

export interface TreatiseGraphLayerBand {
  tier: number
  /** Y центра узлов яруса, px. */
  centerY: number
  /** Верх полосы яруса, px. */
  top: number
  /** Высота полосы яруса, px. */
  height: number
}

export interface TreatiseGraphNodeBox {
  x: number
  y: number
  width: number
  height: number
}

export interface TreatiseGraphGeometry {
  width: number
  height: number
  nodeBoxById: Map<string, TreatiseGraphNodeBox>
  layerBands: TreatiseGraphLayerBand[]
  /** SVG-путь связи по id: снизу вверх, через точки `via`. */
  linkPathById: Map<string, string>
}

interface Point {
  x: number
  y: number
}

/** Доля ячейки: ширина и высота своего знака. */
const OWN_SIZE = { width: 0.86, height: 1.12 }

/** Доля ячейки: гость из другой ветви меньше своего знака. */
const GUEST_SIZE = { width: 0.7, height: 0.94 }

/** Отступы от краёв холста и между ярусами, в ячейках. */
const PADDING = { top: 0.22, bottom: 0.18 }

/** Боковые отступы холста, в ячейках. */
export const TREATISE_GRAPH_SIDE_PADDING = 0.3

/** Дистанция между ярусами: под подпись с пиньинем и дугу связи. */
const LAYER_GAP = 1.78

const EDGE_INSET = 0.08

function nodeSize(node: TreatiseGraphNode, unit: number): { width: number, height: number } {
  const size = node.isOwn ? OWN_SIZE : GUEST_SIZE

  return { width: size.width * unit, height: size.height * unit }
}

/** Путь снизу вверх: кубические кривые с вертикальными касательными в точках, стыки гладкие. */
function linkPath(points: readonly Point[]): string {
  if (points.length < 2)
    return ''

  const [first, ...rest] = points as [Point, ...Point[]]
  const commands = [`M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`]

  for (let index = 0; index < rest.length; index += 1) {
    const from = index === 0 ? first : rest[index - 1]!
    const to = rest[index]!
    const middleY = ((from.y + to.y) / 2).toFixed(1)

    commands.push(`C ${from.x.toFixed(1)} ${middleY} ${to.x.toFixed(1)} ${middleY} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`)
  }

  return commands.join(' ')
}

/**
 * Переводит древо из ячеек в пиксели: ярус 0 (радикалы) внизу, составные знаки растут вверх.
 * `gutter` — ширина колонки слева под подписи ярусов.
 */
export function createTreatiseGraphGeometry(graph: TreatiseBranchGraph, unit: number, gutter: number): TreatiseGraphGeometry {
  const nodeById = new Map(graph.nodes.map(node => [node.character.id, node] as const))
  const layerIndexByTier = new Map(graph.layers.map((layer, index) => [layer.tier, index] as const))
  const maxNodeHeight = OWN_SIZE.height * unit
  const layerCount = graph.layers.length
  const contentHeight = layerCount > 0 ? (layerCount - 1) * LAYER_GAP * unit + maxNodeHeight : 0
  const height = Math.round((PADDING.top + PADDING.bottom) * unit + contentHeight)
  const top = PADDING.top * unit
  const originX = gutter + TREATISE_GRAPH_SIDE_PADDING * unit

  const centerYOf = (layerIndex: number): number => top + maxNodeHeight / 2 + (layerCount - 1 - layerIndex) * LAYER_GAP * unit

  const nodeBoxById = new Map<string, TreatiseGraphNodeBox>()
  const centerYById = new Map<string, number>()

  for (const layer of graph.layers) {
    const centerY = centerYOf(layerIndexByTier.get(layer.tier)!)

    for (const node of layer.nodes) {
      const size = nodeSize(node, unit)

      nodeBoxById.set(node.character.id, {
        x: originX + node.x * unit - size.width / 2,
        y: centerY - size.height / 2,
        width: size.width,
        height: size.height,
      })
      centerYById.set(node.character.id, centerY)
    }
  }

  const linkPathById = new Map<string, string>()

  for (const edge of graph.edges) {
    const from = nodeById.get(edge.fromId)
    const to = nodeById.get(edge.toId)

    if (!from || !to)
      continue

    const fromBox = nodeBoxById.get(edge.fromId)!
    const toBox = nodeBoxById.get(edge.toId)!
    const fromLayer = layerIndexByTier.get(from.row ?? from.character.tier)!
    const points: Point[] = [{ x: fromBox.x + fromBox.width / 2, y: fromBox.y - EDGE_INSET * unit }]

    edge.via.forEach((cellX, step) => {
      points.push({ x: originX + cellX * unit, y: centerYOf(fromLayer + 1 + step) })
    })

    points.push({ x: toBox.x + toBox.width / 2, y: toBox.y + toBox.height + EDGE_INSET * unit })

    linkPathById.set(edge.id, linkPath(points))
  }

  return {
    width: Math.ceil(originX + graph.width * unit + TREATISE_GRAPH_SIDE_PADDING * unit),
    height,
    nodeBoxById,
    layerBands: graph.layers.map((layer, index) => {
      const centerY = centerYOf(index)
      const isFirst = index === 0
      const isLast = index === layerCount - 1
      const bandTop = isFirst ? 0 : centerY - LAYER_GAP * unit / 2

      return {
        tier: layer.tier,
        centerY,
        top: bandTop,
        height: (isLast ? height : centerY + LAYER_GAP * unit / 2) - bandTop,
      }
    }),
    linkPathById,
  }
}
