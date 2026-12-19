import { allCharacters, legacyCharacters } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { buildTreatiseFamilyGraph, indexTreatiseFamilies, splitTreatiseFamily } from './treatise-families'
import { getTreatiseLineage } from './treatise-graph-service'
import { buildTreatiseOverview } from './treatise-service'

function overview(unlockedCharacters: string[]) {
  return buildTreatiseOverview({ unlockedCharacters, currentDay: 1, srsProgress: {}, completedScrollIds: [] })
}

const full = overview(allCharacters.map(c => c.id))
const nature = full.branches.find(branch => branch.group.id === 'TG-nature')!
const index = indexTreatiseFamilies(
  full,
  nature,
  undefined,
  true,
)

describe('семейства Трактата', () => {
  it('по умолчанию открывает всю ветвь, позволяет ограничить результаты свитком и HSK', () => {
    const legacy = new Set(legacyCharacters.map(c => c.id))
    const hsk = new Set(allCharacters.filter(c => c.hskLevel === 1).map(c => c.id))
    const filtered = indexTreatiseFamilies(
      full,
      nature,
      hsk,
      true,
    )
    expect(index.entries).toHaveLength(320)
    expect(indexTreatiseFamilies(
      full,
      nature,
      legacy,
      true,
    ).entries).toHaveLength(11)
    expect(filtered.entries).toHaveLength(27)
    expect(filtered.children.get('R-shui')!.every(c => hsk.has(c.character.id))).toBe(true)
  })

  it('отделяет формы ключа от рецептов и показывает настоящее написание части', () => {
    for (const [source, form] of [['R-shui', 'R-shu-3'], ['R-ren', 'R-rn-3'], ['R-huo', 'R-bio'], ['R-jin', 'R-jn-2']] as const) {
      const graph = buildTreatiseFamilyGraph(index, source)
      expect(graph.edges.find(e => e.toId === form)).toMatchObject({ fromId: source, variant: true, usage: 0 })
      expect(graph.childIds).not.toContain(form)
    }

    const water = buildTreatiseFamilyGraph(index, 'R-shui')
    expect(water.childIds.length).toBe(155)
    expect(buildTreatiseFamilyGraph(index, 'R-shu-3').childIds.length).toBe(151)
    expect(water.edges.filter(e => e.toId === 'C-h-7').map(e => e.fromId)).toEqual(expect.arrayContaining(['R-shu-3', allCharacters.find(c => c.char === '可')!.id]))
    expect(getTreatiseLineage(water, 'C-h-7').ancestorIds.has('R-shui')).toBe(true)
  })

  it('раскрывает все продолжения сразу и сохраняет полный состав при переносе строк', () => {
    for (const id of ['R-shui', 'R-yu', 'R-y-15']) {
      const graph = buildTreatiseFamilyGraph(index, id)
      const sources = [id, ...index.forms.get(id) ?? []]
      const expectedIds = allCharacters.filter(c => c.components.some(part => sources.includes(part))).map(c => c.id)
      expect(graph.childIds).toHaveLength(expectedIds.length)
      expect(new Set(graph.childIds)).toEqual(new Set(expectedIds))

      for (const limit of [3, 6]) {
        const sections = splitTreatiseFamily(graph, limit)
        expect(new Set(sections.flatMap(section => section.edges.map(edge => edge.id)))).toEqual(new Set(graph.edges.map(edge => edge.id)))

        for (const section of sections) {
          expect(section.nodes.some(n => n.character.id === id)).toBe(true)

          for (const { character } of section.nodes) {
            for (const part of new Set(character.components))
              expect(section.edges.some(edge => edge.fromId === part && edge.toId === character.id)).toBe(true)
          }
        }
      }
    }
  })

  it('показывает общую цепочку 木 → 林 → 焚 с повтором компонента и гостем из другой ветви', () => {
    const flora = full.branches.find(branch => branch.group.id === 'TG-flora')!
    const trees = indexTreatiseFamilies(
      full,
      flora,
      undefined,
      true,
    )
    const forest = buildTreatiseFamilyGraph(trees, 'C-lin', true)
    expect(forest.edges.find(e => e.fromId === 'R-mu')).toMatchObject({ toId: 'C-lin', usage: 2 })
    expect(forest.nodes.find(n => n.character.id === 'C-fen')?.isOwn).toBe(false)
    expect(getTreatiseLineage(forest, 'R-mu').descendantIds.has('C-fen')).toBe(true)
    const fire = buildTreatiseFamilyGraph(trees, 'C-fen')
    expect(getTreatiseLineage(fire, 'C-fen').ancestorIds).toEqual(new Set(['R-huo', 'R-mu', 'C-lin']))
  })

  it('оставляет силуэты без остальных подсказок к закрытому рецепту', () => {
    const start = overview(['R-yu'])
    const branch = start.branches.find(b => b.group.id === nature.group.id)!
    const early = indexTreatiseFamilies(
      start,
      branch,
      undefined,
      false,
    )
    expect(early.entries.map(e => e.character.id)).toEqual(['R-yu'])
    const graph = buildTreatiseFamilyGraph(early, 'R-yu')
    expect(graph.nodes.some(n => !n.slot.isUnlocked)).toBe(true)
    expect(graph.nodes.every(n => n.slot.isUnlocked || n.childCount === 0)).toBe(true)
    expect(graph.edges.every(e => e.fromId === 'R-yu')).toBe(true)
    expect(buildTreatiseFamilyGraph(early, 'C-xu-2').familyId).toBeNull()
    expect(buildTreatiseFamilyGraph(early, null).nodes).toHaveLength(2)
    const archive = indexTreatiseFamilies(
      start,
      branch,
      undefined,
      true,
    )
    expect(buildTreatiseFamilyGraph(archive, 'C-xu-2').nodes.some(n => n.character.id === 'R-j-5')).toBe(true)
  })

  it('выводит компактный обзор каждой ветви с непрерывными путями от основ к потомкам', () => {
    for (const branch of full.branches) {
      const families = indexTreatiseFamilies(
        full,
        branch,
        undefined,
        true,
      )
      const graph = buildTreatiseFamilyGraph(families, null)

      for (const { character } of graph.nodes) {
        const inputs = graph.edges.filter(edge => !edge.variant && edge.toId === character.id)
        expect(inputs.flatMap(e => Array.from({ length: e.usage }).fill(e.fromId)).sort()).toEqual([...character.components].sort())
      }

      expect(graph.edges.length).toBeGreaterThan(0)
      const rows = new Map(graph.nodes.map(n => [n.character.id, n.row!]))
      expect(graph.layers.flatMap(layer => layer.nodes)).toHaveLength(graph.nodes.length)
      expect(graph.nodes.every(n => Number.isFinite(n.x))).toBe(true)

      for (const edge of graph.edges) {
        const height = rows.get(edge.toId)! - rows.get(edge.fromId)!
        expect(height).toBeGreaterThan(0)
        expect(edge.via).toHaveLength(height - 1)
      }
    }
  })
})
