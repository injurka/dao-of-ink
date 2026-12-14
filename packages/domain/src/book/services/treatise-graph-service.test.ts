import type { TreatiseBranchGraph, TreatiseGraphEdge } from '../entities/treatise-graph'
import { allCharacters, legacyCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { buildTreatiseBranchGraph, getTreatiseLineage } from './treatise-graph-service'
import { buildTreatiseOverview } from './treatise-service'

const ALL_IDS = legacyCharacters.map(character => character.id)

interface LinkSegment {
  /** X внизу отрезка. */
  a: number
  /** X вверху отрезка. */
  b: number
  fromKey: string
  toKey: string
  /** Индекс нижнего яруса отрезка. */
  lowerLayer: number
}

function buildGraphs(unlockedCharacters: readonly string[], revealAll = false): TreatiseBranchGraph[] {
  const overview = buildTreatiseOverview({
    unlockedCharacters,
    srsProgress: {},
    completedScrollIds: [],
    currentDay: 1,
  })

  const legacyIds = new Set(ALL_IDS)

  return overview.branches.map(branch => buildTreatiseBranchGraph(
    {
      ...branch,
      slots: branch.slots.filter(slot => legacyIds.has(slot.character.id)),
    },
    overview,
    allCharacters,
    legacyIds,
    revealAll,
  ))
}

it('reveals archive connections while keeping the sign unopened', () => {
  const graph = buildGraphs([], true).find(branch => branch.nodes.some(node => node.character.id === 'C-lin' && node.isOwn))!
  const node = graph.nodes.find(item => item.character.id === 'C-lin')!

  expect(hasEdge(graph, 'R-mu', 'C-lin')?.usage).toBe(2)
  expect(node.slot.isUnlocked).toBe(false)
  expect(node.slot.isMastered).toBe(false)
})

function findGraph(graphs: readonly TreatiseBranchGraph[], groupId: string): TreatiseBranchGraph {
  return graphs.find(graph => graph.group.id === groupId)!
}

function hasEdge(graph: TreatiseBranchGraph, fromId: string, toId: string): TreatiseGraphEdge | undefined {
  return graph.edges.find(edge => edge.fromId === fromId && edge.toId === toId)
}

/** Каждая связь превращается в отрезки между соседними ярусами — длинные идут через свои точки `via`. */
function linkSegments(graph: TreatiseBranchGraph): LinkSegment[] {
  const nodeById = new Map(graph.nodes.map(node => [node.character.id, node] as const))
  const layerIndex = new Map(graph.layers.map((layer, index) => [layer.tier, index] as const))
  const segments: LinkSegment[] = []

  for (const edge of graph.edges) {
    const points = [nodeById.get(edge.fromId)!.x, ...edge.via, nodeById.get(edge.toId)!.x]
    const lowerLayer = layerIndex.get(nodeById.get(edge.fromId)!.character.tier)!

    for (let step = 0; step < points.length - 1; step += 1) {
      segments.push({
        a: points[step]!,
        b: points[step + 1]!,
        fromKey: step === 0 ? edge.fromId : `${edge.id}#${step}`,
        toKey: step === points.length - 2 ? edge.toId : `${edge.id}#${step + 1}`,
        lowerLayer: lowerLayer + step,
      })
    }
  }

  return segments
}

function countCrossings(graph: TreatiseBranchGraph): number {
  const segments = linkSegments(graph)
  let crossings = 0

  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const first = segments[i]!
      const second = segments[j]!

      if (first.lowerLayer !== second.lowerLayer || first.fromKey === second.fromKey || first.toKey === second.toKey)
        continue

      if ((first.a - second.a) * (first.b - second.b) < 0)
        crossings += 1
    }
  }

  return crossings
}

function expectValidGeometry(graph: TreatiseBranchGraph): void {
  for (const layer of graph.layers) {
    const sorted = [...layer.nodes].sort((a, b) => a.x - b.x)

    expect(sorted.map(node => node.order)).toEqual(sorted.map((_node, index) => index))

    sorted.forEach((node, index) => {
      expect(node.x).toBeGreaterThanOrEqual(0.5 - 1e-9)

      if (index > 0)
        expect(node.x - sorted[index - 1]!.x).toBeGreaterThanOrEqual(1 - 1e-9)

      expect(node.x + 0.5).toBeLessThanOrEqual(graph.width + 1e-9)
    })
  }

  // Длинная связь проходит промежуточный ярус свободным коридором — не сквозь знак.
  for (const edge of graph.edges) {
    const from = graph.nodes.find(node => node.character.id === edge.fromId)!
    const fromTier = from.character.tier

    edge.via.forEach((x, step) => {
      const tier = graph.layers.map(layer => layer.tier).filter(t => t > fromTier)[step]!

      for (const node of graph.layers.find(layer => layer.tier === tier)!.nodes)
        expect(Math.abs(node.x - x)).toBeGreaterThanOrEqual(0.6 - 1e-9)
    })
  }
}

function expectCleanLayout(graph: TreatiseBranchGraph): void {
  expectValidGeometry(graph)
  expect(countCrossings(graph)).toBe(0)
}

describe('TreatiseGraphService (Book of Dao)', () => {
  it('lays out wide HSK branches with every page and the full recipe links', () => {
    const overview = buildTreatiseOverview({
      unlockedCharacters: allCharacters.map(character => character.id),
      srsProgress: {},
      completedScrollIds: [],
      currentDay: 1,
    })

    for (const [level, groupId] of [[1, 'TG-nature'], [5, 'TG-abstract']] as const) {
      const scope = new Set(allCharacters.filter(character => character.hskLevel === level).map(character => character.id))
      const branch = overview.branches.find(item => item.group.id === groupId)!
      const slots = branch.slots.filter(slot => scope.has(slot.character.id))
      const graph = buildTreatiseBranchGraph(
        { ...branch, slots },
        overview,
        allCharacters,
        scope,
      )

      expect(graph.nodes.filter(node => node.isOwn)).toHaveLength(slots.length)
      expect(graph.layers.some(layer => layer.nodes.length > 20)).toBe(true)
      expect(graph.edges.length).toBeGreaterThan(20)

      for (const { character } of slots) {
        for (const id of new Set(character.components))
          expect(hasEdge(graph, id, character.id)?.usage).toBe(character.components.filter(component => component === id).length)
      }

      expectValidGeometry(graph)
    }
  })

  it('keeps every page of the branch and hides all links while nothing is revealed', () => {
    const nature = findGraph(buildGraphs(['R-shui']), 'TG-nature')

    expect(nature.nodes.map(node => node.character.char)).toContain('水')
    expect(nature.nodes).toHaveLength(11)
    expect(nature.nodes.every(node => node.isIsolated)).toBe(true)
    expect(nature.nodes.every(node => node.isOwn)).toBe(true)
    expect(nature.layers).toEqual([])
    expect(nature.edges).toEqual([])
    expect(nature.width).toBe(0)
    // Горой, огнём, солнцем и луной сложены закрытые пока знаки — их страницы ждут места в древе.
    expect(nature.pendingLinkCount).toBe(4)
  })

  it('separates pages waiting for a link from standalone ones', () => {
    const graphs = buildGraphs([])
    const home = findGraph(graphs, 'TG-home')

    // В «Доме» одни первоэлементы: ни один знак каталога из них не сложен — древу здесь расти не из чего.
    expect(home.nodes).toHaveLength(9)
    expect(home.nodes.every(node => node.isOwn && node.isIsolated)).toBe(true)
    expect(home.pendingLinkCount).toBe(0)

    // В «Человеке» ждут связи семь первоэлементов: 人, 士 и 口, 女 и 子, 目, 心.
    expect(findGraph(graphs, 'TG-human').pendingLinkCount).toBe(7)
  })

  it('reveals the composition only of opened pages', () => {
    const before = findGraph(buildGraphs(['R-mu', 'R-huo']), 'TG-flora')

    expect(before.edges).toEqual([])
    expect(before.nodes.find(node => node.character.id === 'C-sen')?.isIsolated).toBe(true)

    const withForest = findGraph(buildGraphs(['R-mu', 'C-lin']), 'TG-flora')

    expect(hasEdge(withForest, 'R-mu', 'C-lin')?.usage).toBe(2)
    expect(hasEdge(withForest, 'C-lin', 'C-sen')).toBeUndefined()
    expect(withForest.nodes.find(node => node.character.id === 'C-sen')?.isIsolated).toBe(true)

    const withGrove = findGraph(buildGraphs(['R-mu', 'C-lin', 'C-sen']), 'TG-flora')

    expect(hasEdge(withGrove, 'C-lin', 'C-sen')?.usage).toBe(1)
    expect(hasEdge(withGrove, 'R-mu', 'C-sen')?.usage).toBe(1)
    expect(withGrove.nodes.find(node => node.character.id === 'C-sen')?.isIsolated).toBe(false)
  })

  it('shows where signs grow: radicals sit a tier below the signs they compose', () => {
    const grove = findGraph(buildGraphs(['R-mu', 'C-lin', 'C-sen']), 'TG-flora')

    expect(grove.layers.map(layer => layer.tier)).toEqual([0, 1, 2])
    expect(grove.layers[0]!.nodes.map(node => node.character.char)).toEqual(['木'])
    expect(grove.layers[1]!.nodes.map(node => node.character.char)).toEqual(['林'])
    expect(grove.layers[2]!.nodes.map(node => node.character.char)).toEqual(['森'])
  })

  it('invites guests from other branches only to complete a revealed link', () => {
    // 休 = 人 + 木: человек из «Человека и тела», дерево из «Живой природы».
    const graphs = buildGraphs(['R-mu', 'R-ren', 'C-xiu'])

    expect(findGraph(graphs, 'TG-nature').edges).toEqual([])
    expect(findGraph(graphs, 'TG-home').edges).toEqual([])

    const human = findGraph(graphs, 'TG-human')
    const rest = human.nodes.find(node => node.character.id === 'C-xiu')!
    const wood = human.nodes.find(node => node.character.id === 'R-mu')!

    expect(rest.isOwn).toBe(true)
    expect(wood.isOwn).toBe(false)
    expect(wood.isIsolated).toBe(false)
    expect(hasEdge(human, 'R-ren', 'C-xiu')).toBeDefined()
    expect(hasEdge(human, 'R-mu', 'C-xiu')).toBeDefined()

    // В «Живой природе» тот же 休 — гость, выросший из дерева.
    const flora = findGraph(graphs, 'TG-flora')
    const guest = flora.nodes.find(node => node.character.id === 'C-xiu')!

    expect(guest.isOwn).toBe(false)
    expect(guest.isIsolated).toBe(false)
    expect(hasEdge(flora, 'R-mu', 'C-xiu')).toBeDefined()
    expect(hasEdge(flora, 'R-ren', 'C-xiu')).toBeDefined()

    // Свободные радикалы не тянут за собой посторонних гостей.
    expect(flora.nodes.some(node => node.character.id === 'R-shan')).toBe(false)
  })

  it('lays out the fully restored treatise without crossings or overlaps', () => {
    const graphs = buildGraphs(ALL_IDS)
    const ownCounts: Record<string, number> = {
      'TG-nature': 11,
      'TG-human': 15,
      'TG-flora': 5,
      'TG-home': 9,
      'TG-abstract': 15,
    }

    for (const graph of graphs) {
      expect(graph.nodes.filter(node => node.isOwn)).toHaveLength(ownCounts[graph.group.id])
      expectCleanLayout(graph)
    }

    const abstract = findGraph(graphs, 'TG-abstract')

    expect(hasEdge(abstract, 'C-ji', 'C-zhe')?.usage).toBe(2)
    expect(hasEdge(abstract, 'C-zhe', 'C-xi')?.usage).toBe(2)
    expect(hasEdge(abstract, 'C-xiang', 'C-xiang-think')?.usage).toBe(1)
    expect(hasEdge(abstract, 'R-xin', 'C-xiang-think')?.usage).toBe(1)
    expect(abstract.layers.map(layer => layer.tier)).toEqual([0, 1, 2, 3])
    expect(abstract.layers[3]!.nodes.map(node => node.character.char)).toEqual(['囍'])
    expect(abstract.nodes.filter(node => node.isIsolated).map(node => node.character.char)).toEqual(['大', '小', '今', '不', '去', '来', '没', '学'])
    expect(abstract.nodes.filter(node => !node.isOwn && !node.isIsolated).map(node => node.character.char)).toContain('人')

    // Книга — первопричина без раскрытых связей: вся ветвь «Дома» стоит особняком.
    const home = findGraph(graphs, 'TG-home')

    expect(home.nodes.every(node => node.isIsolated)).toBe(true)
    expect(home.width).toBe(0)
    expect(home.pendingLinkCount).toBe(0)
  })

  it('stays clean on partial progress', () => {
    // Детерминированные подмножества открытых знаков имитируют разные стадии игры.
    let seed = 20261208
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648

      return seed / 2147483648
    }

    for (let round = 0; round < 60; round += 1) {
      const unlocked = ALL_IDS.filter(() => next() < 0.2 + round / 100)

      for (const graph of buildGraphs(unlocked))
        expectCleanLayout(graph)
    }
  })

  it('is deterministic', () => {
    const first = buildGraphs(ALL_IDS)
    const second = buildGraphs(ALL_IDS)
    const snapshot = (graphs: TreatiseBranchGraph[]) => graphs.map(graph =>
      graph.nodes.map(node => [node.character.id, node.order, Number(node.x.toFixed(6))]))

    expect(snapshot(second)).toEqual(snapshot(first))
  })

  it('traces lineage through the whole tree', () => {
    const abstract = findGraph(buildGraphs(ALL_IDS), 'TG-abstract')
    const think = getTreatiseLineage(abstract, 'C-xiang-think')

    expect([...think.ancestorIds].sort()).toEqual(['C-xiang', 'R-mu', 'R-mu-eye', 'R-xin'].sort())
    expect([...think.descendantIds]).toEqual([])

    const eye = getTreatiseLineage(abstract, 'R-mu-eye')

    expect([...eye.ancestorIds]).toEqual([])
    expect([...eye.descendantIds].sort()).toEqual(['C-xiang', 'C-xiang-think'].sort())
  })
})
