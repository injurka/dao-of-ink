import type { PuzzleNode, ResearchCharacter } from './research-service'
import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import { describe, expect, test } from 'bun:test'
import { createResearchService } from './research-service'

const characters: ResearchCharacter[] = [
  { id: 'wood', char: '木', components: [], themeGroupId: 'plants' },
  { id: 'forest', char: '林', components: ['wood', 'wood'], themeGroupId: 'plants' },
  { id: 'mouth', char: '口', components: [], themeGroupId: 'body' },
  { id: 'grove', char: '森', components: ['wood', 'forest'], themeGroupId: 'plants' },
]
const service = createResearchService(characters)
function node(
  q: number,
  character: string,
  type: PuzzleNode['type'] = 'empty',
  r = 0,
): PuzzleNode {
  return {
    id: `${q},${r}`,
    q,
    r,
    type,
    character,
  }
}

describe('scroll research rules', () => {
  test('equal symbols and ID aliases never connect', () => {
    expect(service.isRelatedSymbols('木', 'wood')).toBe(false)
    expect(service.evaluate([node(-1, '木', 'anchor'), node(0, '木'), node(1, '木', 'anchor')]).isFinished).toBe(false)
    expect(service.isRelatedSymbols('', '林')).toBe(false)
    expect(service.isRelatedSymbols('unknown', '林')).toBe(false)
  })
  test('all anchors connect through a different related symbol at negative coordinates', () => {
    const result = service.evaluate([node(-2, '木', 'anchor'), node(-1, '林'), node(0, '木', 'anchor')])
    expect(result.connections).toHaveLength(2)
    expect(result.isFinished).toBe(true)
  })
  test('many connections do not win while an anchor remains isolated', () => {
    const result = service.evaluate([node(-2, '木', 'anchor'), node(-1, '林'), node(0, '木'), node(1, '林'), node(3, '口', 'anchor')])
    expect(result.connections).toHaveLength(3)
    expect(result.isFinished).toBe(false)
  })
  test('unrelated or nonadjacent symbols and missing anchors cannot win', () => {
    expect(service.evaluate([node(0, '木', 'anchor'), node(1, '口', 'anchor')]).connections).toHaveLength(0)
    expect(service.evaluate([node(0, '木', 'anchor'), node(2, '林', 'anchor')]).isFinished).toBe(false)
    expect(service.evaluate([node(0, '木'), node(1, '林')]).isFinished).toBe(false)
    expect(service.evaluate([node(0, '木', 'anchor')]).isFinished).toBe(false)
  })
  test('component aliases are normalized before comparing shared components', () => {
    const custom = createResearchService([...characters, { id: 'alias', char: '本', components: ['木'], themeGroupId: '' }])
    expect(custom.isRelatedSymbols('本', '林')).toBe(true)
  })
  test('a chapter scroll counts distinct tablets in the connected network only', () => {
    const connected = [
      node(-3, '木', 'anchor'),
      node(-2, '林'),
      node(-1, '木'),
      node(0, '林', 'anchor'),
      node(3, '森'),
    ]

    expect(service.evaluate(connected, 2).isFinished).toBe(true)
    expect(service.evaluate(connected, 3).isFinished).toBe(false)
    expect(service.evaluate(connected, 3).connectedDistinctCount).toBe(2)
  })

  test('each chapter has four distinct scrolls with attainable milestones and a usable solution', () => {
    const game = createResearchService(allCharacters)
    const usedTargets = new Set(mysteryScrolls.map(scroll => scroll.targetCharacterId))

    expect(usedTargets.size).toBe(mysteryScrolls.length)

    for (let level = 1; level <= 9; level++) {
      const scrolls = mysteryScrolls.filter(scroll => scroll.studyUnlock?.level === level)

      expect(scrolls.map(scroll => scroll.studyUnlock?.opened).sort((a, b) => a! - b!)).toEqual([12, 36, 72, 120])

      for (const scroll of scrolls) {
        const { nodes: board } = game.createBoard(scroll.targetCharacterId)
        const pool = allCharacters
          .filter(c => c.hskLevel && c.hskLevel <= level && c.id !== scroll.targetCharacterId)
          .map(c => c.char)
        const start = board.find(node => node.q === 0 && node.r === -3)?.character
        const end = board.find(node => node.q === 0 && node.r === 3)?.character
        const minDistinct = scroll.studyUnlock!.minDistinctTablets

        expect(start).toBeDefined()
        expect(end).toBeDefined()

        function findPath(from: string, chosen: string[]): string[] | null {
          if (chosen.length === 5)
            return game.isRelatedSymbols(from, end!) ? chosen : null

          for (const glyph of pool) {
            if (chosen.includes(glyph) || !game.isRelatedSymbols(from, glyph))
              continue

            const result = findPath(glyph, [...chosen, glyph])

            if (result)
              return result
          }

          return null
        }

        const path = findPath(start!, [])

        expect(path).not.toBeNull()

        const solution = board.map(node => node.q === 0 && node.type === 'empty'
          ? { ...node, character: path?.[node.r + 2] }
          : node)

        expect(game.evaluate(solution, minDistinct).isFinished).toBe(true)
      }
    }
  })

  test('every supported research scroll has distinct perimeter anchors and starts unfinished', () => {
    const game = createResearchService(allCharacters)
    const byId = new Set(allCharacters.map(item => item.id))
    const bySymbol = new Set(allCharacters.map(item => item.char))
    expect(byId.size).toBe(allCharacters.length)
    expect(bySymbol.size).toBe(allCharacters.length)

    for (const character of allCharacters) {
      for (const component of character.components)
        expect(byId.has(component) || bySymbol.has(component)).toBe(true)
    }

    const targets = allCharacters.filter(item => item.tier > 0 && item.components.filter(id => byId.has(id)).length >= 2)
    expect(targets.length).toBeGreaterThan(0)

    for (const target of targets) {
      const board = game.createBoard(target.id)
      const anchors = board.nodes.filter(node => node.type === 'anchor')
      expect(new Set(board.nodes.map(node => node.id)).size).toBe(board.nodes.length)
      expect(board.nodes).toHaveLength(1 + 3 * board.radius * (board.radius + 1))
      expect(anchors).toHaveLength(target.components.length)
      expect(anchors.map(node => node.character).sort()).toEqual(target.components.map(id => allCharacters.find(item => item.id === id)?.char).sort())
      expect(anchors.every(node => Math.max(Math.abs(node.q), Math.abs(node.r), Math.abs(node.q + node.r)) === board.radius)).toBe(true)
      expect(game.evaluate(board.nodes).isFinished).toBe(false)
    }

    for (const scroll of mysteryScrolls) {
      const target = allCharacters.find(item => item.id === scroll.targetCharacterId)
      expect(target?.char).toBe(scroll.char)
      expect(target?.tier).toBe(scroll.tier)
      expect(target?.pinyin).toBe(scroll.pinyin)
      expect(target?.translation).toBe(scroll.translation)
    }

    expect(() => game.createBoard('missing')).toThrow()
    expect(() => service.createBoard('wood')).toThrow()
  })
})
