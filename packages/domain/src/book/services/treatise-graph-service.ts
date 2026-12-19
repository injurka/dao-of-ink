import type { CharacterData } from '@dao-of-ink/data'
import type { TreatiseBranchProgress, TreatiseCharacterSlot, TreatiseOverview } from '../entities/treatise'
import type { TreatiseBranchGraph, TreatiseGraphEdge, TreatiseGraphNode, TreatiseLineage } from '../entities/treatise-graph'
import { layoutTreatiseTree } from './treatise-graph-layout'

/**
 * Строит древо развития ветви: узлы по ярусам состава (tier) и связи «составляющая → составной знак».
 *
 * Правила:
 * - все знаки ветви попадают в граф, даже пустые страницы;
 * - состав знака раскрывается только у открытых страниц — пустые не выдают рецепт;
 * - гости из других ветвей добавляются, только когда без них не показать раскрытую связь.
 */
export function buildTreatiseBranchGraph(
  branch: TreatiseBranchProgress,
  overview: TreatiseOverview,
  catalog: readonly CharacterData[],
  scopeIds?: ReadonlySet<string>,
  revealAll = false,
): TreatiseBranchGraph {
  const slotById = new Map<string, TreatiseCharacterSlot>()

  for (const item of overview.branches) {
    for (const slot of item.slots)
      slotById.set(slot.character.id, slot)
  }

  const characterById = new Map(catalog.map(character => [character.id, character] as const))
  const ownIds = new Set(branch.slots.map(slot => slot.character.id))
  const nodeById = new Map<string, TreatiseGraphNode>()

  function addNode(character: CharacterData): void {
    const slot = slotById.get(character.id)

    if (!slot || nodeById.has(character.id))
      return

    nodeById.set(character.id, {
      character,
      slot,
      isOwn: ownIds.has(character.id),
      isIsolated: true,
      order: 0,
      x: 0,
    })
  }

  for (const slot of branch.slots)
    addNode(slot.character)

  const edgeByPair = new Map<string, TreatiseGraphEdge>()

  for (const character of catalog) {
    const slot = slotById.get(character.id)

    if (!slot || (!revealAll && !slot.isUnlocked) || (scopeIds && !scopeIds.has(character.id)) || character.components.length === 0)
      continue

    const touchesBranch = ownIds.has(character.id) || character.components.some(id => ownIds.has(id))

    if (!touchesBranch)
      continue

    addNode(character)

    for (const componentId of character.components) {
      const component = characterById.get(componentId)

      if (!component || !slotById.has(componentId))
        continue

      addNode(component)

      const id = `${componentId}>${character.id}`
      const existing = edgeByPair.get(id)

      if (existing) {
        existing.usage += 1
      }
      else {
        edgeByPair.set(id, {
          id,
          fromId: componentId,
          toId: character.id,
          usage: 1,
          via: [],
        })
      }
    }
  }

  const edges = [...edgeByPair.values()]
  const linkedIds = new Set(edges.flatMap(edge => [edge.fromId, edge.toId]))
  const connected = [...nodeById.values()].filter((node) => {
    node.isIsolated = !linkedIds.has(node.character.id)

    return !node.isIsolated
  })

  // Отдельная страница ещё ждёт своего места в древе, если в каталоге есть знак, в который она входит.
  const usedAsComponent = new Set(catalog.flatMap(character =>
    !scopeIds || scopeIds.has(character.id) ? character.components : []))

  const pendingLinkCount = [...nodeById.values()]
    .filter(node => node.isOwn && node.isIsolated && usedAsComponent.has(node.character.id))
    .length

  return {
    ...positionTree(connected, edges),
    group: branch.group,
    nodes: [...nodeById.values()],
    pendingLinkCount,
  }
}

export function positionTree(connected: TreatiseGraphNode[], edges: TreatiseGraphEdge[]) {
  const tiers = [...new Set(connected.map(node => node.row ?? node.character.tier))].sort((a, b) => a - b)
  const layout = layoutTreatiseTree(connected, edges, new Map(tiers.map((tier, index) => [tier, index] as const)))

  for (const node of connected) {
    node.x = layout.positions.get(node.character.id) ?? node.x
    node.order = layout.orders.get(node.character.id) ?? 0
  }

  for (const edge of edges)
    edge.via = layout.viaByEdge.get(edge.id) ?? []

  return {
    layers: tiers.map(tier => ({
      tier,
      nodes: connected.filter(node => (node.row ?? node.character.tier) === tier).sort((a, b) => a.x - b.x),
    })),
    edges,
    width: connected.length > 0 ? layout.width : 0,
  }
}

/** Родословная знака: все составляющие вплоть до первоэлементов и всё, что из него выросло. */
export function getTreatiseLineage(graph: TreatiseBranchGraph, characterId: string): TreatiseLineage {
  const ancestorIds = new Set<string>()
  const descendantIds = new Set<string>()
  const parentsOf = new Map<string, string[]>()
  const childrenOf = new Map<string, string[]>()

  for (const edge of graph.edges) {
    parentsOf.set(edge.toId, [...(parentsOf.get(edge.toId) ?? []), edge.fromId])
    childrenOf.set(edge.fromId, [...(childrenOf.get(edge.fromId) ?? []), edge.toId])
  }

  const walk = (nextOf: ReadonlyMap<string, string[]>, visited: Set<string>): void => {
    const queue = [...(nextOf.get(characterId) ?? [])]

    for (let index = 0; index < queue.length; index += 1) {
      const id = queue[index]!

      if (visited.has(id))
        continue

      visited.add(id)
      queue.push(...(nextOf.get(id) ?? []))
    }
  }

  walk(parentsOf, ancestorIds)
  walk(childrenOf, descendantIds)

  return { ancestorIds, descendantIds }
}
