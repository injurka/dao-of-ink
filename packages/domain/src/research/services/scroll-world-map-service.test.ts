import type { ScrollMapStatus } from '../entities/scroll-world-map'
import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import { describe, expect, test } from 'bun:test'
import { createResearchService } from './research-service'
import { buildScrollWorldMap, createFallbackScrollSolution, ORIGIN_SCROLL_ID, SANCTUARY_POSITION } from './scroll-world-map-service'

describe('scroll world map layout and fog of war', () => {
  test('places every named scroll without overlap and keeps the entire constellation connected', () => {
    const map = buildScrollWorldMap({
      scrolls: mysteryScrolls,
      getStatus: () => 'completed',
    })

    expect(map.nodes).toHaveLength(mysteryScrolls.length)

    // Zero overlaps between any pair of scroll islands (minimum spacing >= 840)
    for (let i = 0; i < map.nodes.length; i++) {
      const a = map.nodes[i]!
      const sanctuaryDist = Math.hypot(a.x - SANCTUARY_POSITION.x, a.y - SANCTUARY_POSITION.y)
      expect(sanctuaryDist).toBeGreaterThanOrEqual(840)

      for (let j = i + 1; j < map.nodes.length; j++) {
        const b = map.nodes[j]!
        const dist = Math.hypot(a.x - b.x, a.y - b.y)
        expect(dist).toBeGreaterThanOrEqual(840)
      }
    }

    // Connected graph reachable from ORIGIN_SCROLL_ID
    const adjacency = new Map<string, string[]>()

    for (const edge of map.edges) {
      adjacency.set(edge.fromId, [...(adjacency.get(edge.fromId) ?? []), edge.toId])
      adjacency.set(edge.toId, [...(adjacency.get(edge.toId) ?? []), edge.fromId])
    }

    const visited = new Set<string>()
    const queue = [ORIGIN_SCROLL_ID]

    while (queue.length > 0) {
      const id = queue.shift()!

      if (visited.has(id))
        continue

      visited.add(id)

      for (const neighbor of adjacency.get(id) ?? []) {
        if (!visited.has(neighbor))
          queue.push(neighbor)
      }
    }

    expect(visited.size).toBe(mysteryScrolls.length)
  })

  test('hides all scrolls except origin glimpse before first scroll is acquired', () => {
    const map = buildScrollWorldMap({
      scrolls: mysteryScrolls,
      getStatus: scroll => scroll.studyUnlock ? 'locked-study' : 'locked-merchant',
    })

    const visible = map.nodes.filter(node => node.fogState !== 'hidden')
    expect(visible).toHaveLength(1)
    expect(visible[0]?.id).toBe(ORIGIN_SCROLL_ID)
    expect(visible[0]?.fogState).toBe('glimpse')
  })

  test('keeps the scrolls of each chapter together and its title above revealed islands', () => {
    const map = buildScrollWorldMap({ scrolls: mysteryScrolls, getStatus: () => 'completed' })

    for (const region of map.regions) {
      const islands = map.nodes.filter(n => n.regionId === region.id)
      const ids = new Set(islands.map(n => n.id))
      const connected = new Set([islands[0]!.id])

      for (let step = 0; step < islands.length; step++) {
        for (const { fromId, toId } of map.edges) {
          if (!ids.has(fromId) || !ids.has(toId))
            continue

          if (connected.has(fromId) || connected.has(toId))
            connected.add(fromId).add(toId)
        }
      }

      expect(connected).toEqual(ids)

      for (const node of islands) {
        expect(Math.abs(node.x - region.centerX)).toBeLessThan(2000)
        expect(node.y - node.radius).toBeGreaterThan(region.centerY)
        expect(node.y - region.centerY).toBeLessThan(3200)
      }
    }

    const intro = buildScrollWorldMap({
      scrolls: mysteryScrolls,
      getStatus: scroll => scroll.id === ORIGIN_SCROLL_ID ? 'completed' : 'locked-study',
    })
    const titles = intro.regions.filter(r => r.visible)
    expect(titles).toHaveLength(1)
    expect(titles[0]?.centerX).toBe(0)
    expect(intro.nodes.map(n => [n.x, n.y])).toEqual(map.nodes.map(n => [n.x, n.y]))
  })

  test('reveals origin scroll cleanly and expands glimpses once completed', () => {
    const mapBeforeCompletion = buildScrollWorldMap({
      scrolls: mysteryScrolls,
      getStatus: (scroll): ScrollMapStatus => scroll.id === ORIGIN_SCROLL_ID ? 'ready' : 'locked-study',
    })

    expect(mapBeforeCompletion.nodes.find(n => n.id === ORIGIN_SCROLL_ID)?.fogState).toBe('revealed')
    expect(mapBeforeCompletion.nodes.filter(n => n.fogState === 'glimpse')).toHaveLength(1)

    const mapAfterCompletion = buildScrollWorldMap({
      scrolls: mysteryScrolls,
      getStatus: (scroll): ScrollMapStatus => scroll.id === ORIGIN_SCROLL_ID ? 'completed' : 'locked-study',
    })

    const glimpses = mapAfterCompletion.nodes.filter(n => n.fogState === 'glimpse').map(n => n.id)
    expect(glimpses).toContain('scroll-hao')
    expect(glimpses).toContain('scroll-cong')
    expect(glimpses).toContain('scroll-lin')
    expect(glimpses).toContain('scroll-hsk-95ee')
    expect(mapAfterCompletion.nodes.filter(n => n.fogState === 'hidden').length).toBeGreaterThan(35)
  })

  test('marks edges according to endpoint completion and fog visibility', () => {
    const map = buildScrollWorldMap({
      scrolls: mysteryScrolls,
      getStatus: (scroll): ScrollMapStatus => {
        if (scroll.id === 'scroll-ming' || scroll.id === 'scroll-hao')
          return 'completed'

        if (scroll.id === 'scroll-lin')
          return 'ready'

        return 'locked-study'
      },
    })

    expect(map.edges.find(e => e.fromId === 'scroll-ming' && e.toId === 'scroll-hao')?.state).toBe('completed')
    expect(map.edges.find(e => e.fromId === 'scroll-ming' && e.toId === 'scroll-lin')?.state).toBe('active')
    expect(map.edges.find(e => e.fromId === 'scroll-ming' && e.toId === 'scroll-cong')?.state).toBe('glimpse')
    expect(map.edges.find(e => e.fromId === 'scroll-zhe' && e.toId === 'scroll-xi')?.state).toBe('hidden')
  })

  test('produces a valid connected fallback solution for every named scroll', () => {
    const service = createResearchService(allCharacters)

    for (const scroll of mysteryScrolls) {
      const solution = createFallbackScrollSolution(
        allCharacters,
        scroll.targetCharacterId,
        scroll.useComponentSlots ?? false,
        scroll.chapter,
      )

      expect(solution.nodes.length).toBeGreaterThanOrEqual(3)
      expect(solution.connections.length).toBeGreaterThan(0)
      expect(service.evaluate(solution.nodes).isFinished).toBe(true)
    }
  })
})
