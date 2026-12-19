import type { TreatiseBranchProgress, TreatiseCharacterSlot, TreatiseOverview } from '../entities/treatise'
import type { TreatiseBranchGraph, TreatiseGraphEdge, TreatiseGraphNode } from '../entities/treatise-graph'
import { positionTree } from './treatise-graph-service'

export interface TreatiseFamilyGraph extends TreatiseBranchGraph {
  familyId: string | null
  childIds: string[]
}

// Первые примеры знакомы по свиткам. Дальше доступен весь каталог ветви.
const introductions = '日月水雨火金土山天风人女子心手口言木林禾牛马犬门丝书田刀一八大小力'
const examples = '明雪冰河海林焚休从好雷雾霜泉钱银铁热湖'

// Индекс строится один раз при смене фильтра. Уровень ограничивает результаты,
// но у выбранного знака всегда можно разобрать состав и проследить его до основ.
export function indexTreatiseFamilies(
  overview: TreatiseOverview,
  branch: TreatiseBranchProgress,
  scope: ReadonlySet<string> | undefined,
  revealAll: boolean,
) {
  const slots = overview.branches.flatMap(item => item.slots)
  const byId = new Map(slots.map(slot => [slot.character.id, slot]))
  const byGlyph = new Map(slots.map(slot => [slot.character.char, slot.character]))
  const forms = new Map<string, string[]>()
  const original = new Map<string, string>()
  const direct = new Map<string, TreatiseCharacterSlot[]>()

  for (const slot of slots) {
    const c = slot.character

    if (c.tier === 0) {
      for (const glyph of c.variants) {
        const form = byGlyph.get(glyph)

        if (!form || form.tier !== 0 || form.id === c.id)
          continue

        forms.set(c.id, [...(forms.get(c.id) ?? []), form.id])
        original.set(form.id, c.id)
      }
    }

    if (scope && !scope.has(c.id))
      continue

    for (const id of new Set(c.components)) {
      if (!direct.has(id))
        direct.set(id, [])

      direct.get(id)!.push(slot)
    }
  }

  function order(chars: string, c: Pick<TreatiseCharacterSlot, 'character'>) {
    const pos = chars.indexOf(c.character.char)

    return pos < 0 ? chars.length : pos
  }

  const children = new Map(direct)

  for (const [id, variants] of forms)
    children.set(id, [...new Set([id, ...variants].flatMap(form => direct.get(form) ?? []))])

  for (const group of children.values()) {
    group.sort((a, b) => Number(b.isUnlocked) - Number(a.isUnlocked)
      || order(examples, a) - order(examples, b)
      || Number(b.character.themeGroupId === branch.group.id) - Number(a.character.themeGroupId === branch.group.id)
      || (a.character.hskLevel || 10) - (b.character.hskLevel || 10)
      || a.character.strokeCount - b.character.strokeCount)
  }

  const entries = branch.slots
    .filter(slot => (revealAll || slot.isUnlocked) && (!scope || scope.has(slot.character.id)))
    .map(({ character }) => ({ character, count: children.get(character.id)?.length ?? 0 }))
    .sort((a, b) => Number(byId.get(b.character.id)!.isUnlocked) - Number(byId.get(a.character.id)!.isUnlocked)
      || order(introductions, a) - order(introductions, b)
      || b.count - a.count)

  return {
    entries,
    byId,
    children,
    forms,
    original,
    group: branch.group,
    revealAll,
  }
}

export type TreatiseFamilies = ReturnType<typeof indexTreatiseFamilies>

/**
 * Большое семейство переносим на несколько строк. Общие корни повторяются
 * в каждой строке, чтобы ни одна связь не уходила за границы своего рисунка.
 */
export function splitTreatiseFamily(graph: TreatiseFamilyGraph, limit: number): TreatiseBranchGraph[] {
  const { familyId, childIds } = graph

  if (!familyId || limit < 1 || childIds.length <= limit)
    return [graph]

  const parents = new Map<string, TreatiseGraphEdge[]>()

  for (const edge of graph.edges)
    parents.set(edge.toId, [...(parents.get(edge.toId) ?? []), edge])

  const forms = graph.edges.filter(edge => edge.variant && edge.fromId === familyId).map(edge => edge.toId)
  const sections: TreatiseBranchGraph[] = []

  for (let offset = 0; offset < childIds.length; offset += limit) {
    const ids = new Set([familyId, ...forms, ...childIds.slice(offset, offset + limit)])
    const edges: TreatiseGraphEdge[] = []

    for (const id of ids) {
      for (const edge of parents.get(id) ?? []) {
        ids.add(edge.fromId)
        edges.push({ ...edge })
      }
    }

    const nodes = graph.nodes.filter(n => ids.has(n.character.id)).map(node => ({ ...node }))
    sections.push({ ...positionTree(nodes, edges), nodes, group: graph.group, pendingLinkCount: 0 })
  }

  return sections
}

export function buildTreatiseFamilyGraph(index: TreatiseFamilies, focus: string | null, compact = false): TreatiseFamilyGraph {
  const {
    byId,
    children,
    forms,
    original,
    group,
    revealAll,
  } = index
  const nodes = new Map<string, TreatiseGraphNode>()
  const links = new Map<string, TreatiseGraphEdge>()
  const visible = (id: string) => revealAll || !!byId.get(id)?.isUnlocked
  const familyId = focus && byId.has(focus) && visible(focus) ? focus : null
  const family = familyId ? children.get(familyId) ?? [] : []
  const childIds = family.map(slot => slot.character.id)

  function add(id: string) {
    const slot = byId.get(id)

    if (!slot || nodes.has(id))
      return

    nodes.set(id, {
      character: slot.character,
      slot,
      isOwn: slot.character.themeGroupId === group.id,
      childCount: visible(id) ? children.get(id)?.length ?? 0 : 0,
      isIsolated: false,
      order: 0,
      x: 0,
      row: 0,
    })
  }
  function connect(fromId: string, toId: string, variant = false) {
    const id = `${fromId}>${toId}`

    if (links.has(id) || !byId.has(fromId) || !byId.has(toId))
      return

    add(fromId)
    add(toId)
    const usage = variant ? 0 : byId.get(toId)!.character.components.filter(key => key === fromId).length
    links.set(id, {
      fromId,
      toId,
      id,
      usage,
      variant,
      via: [],
    })
  }

  function showFamily(id: string, targets: string[]) {
    add(id)
    const variants = forms.get(id) ?? []

    for (const variant of variants)
      connect(id, variant, true)

    for (const target of targets) {
      add(target)

      // У силуэта рисуем только связь с тем ключом, который выбрал игрок.
      if (visible(target))
        continue

      for (const source of [id, ...variants]) {
        if (byId.get(target)?.character.components.includes(source)) {
          connect(source, target)
          break
        }
      }
    }
  }

  if (familyId) {
    showFamily(familyId, childIds)
  }
  else {
    const seeds = index.entries.filter(e => e.count || e.character.components.length || forms.has(e.character.id))

    const featured = (seeds.length ? seeds : index.entries).slice(0, compact ? 3 : 4)
    const hints = new Set<string>()

    for (const { character } of featured) {
      const targets = children.get(character.id) ?? []
      const limit = compact ? 2 : forms.has(character.id) ? 4 : 3
      const sample = targets.filter(s => visible(s.character.id)).slice(0, limit)

      if (sample.length < limit) {
        const hint = targets.find(s => !visible(s.character.id) && !hints.has(s.character.id))

        if (hint) {
          hints.add(hint.character.id)
          sample.push(hint)
        }
      }

      showFamily(character.id, sample.map(s => s.character.id))
    }

    // Сохраняем примеры следующей ступени. Все их части будут добавлены ниже.
    for (const { character } of [...nodes.values()]) {
      if (!visible(character.id) || !character.components.length || featured.some(e => e.character.id === character.id))
        continue

      const next = children.get(character.id)?.find(s => visible(s.character.id) && !nodes.has(s.character.id))

      if (next)
        add(next.character.id)
    }
  }

  // Итератор Map посещает и добавленные элементы. Раскрываем каждый рецепт
  // до основ ровно один раз, включая части из других ветвей и уровней HSK.
  for (const { character } of nodes.values()) {
    if (!visible(character.id))
      continue

    const base = original.get(character.id)

    if (base)
      connect(base, character.id, true)

    for (const part of character.components)
      connect(part, character.id)
  }

  // Отдельные строки для вариантов ключей. Порядок сборки и tier в каталоге не меняются.
  const edges = [...links.values()]
  const parents = new Map<string, string[]>()

  for (const { fromId, toId } of edges)
    parents.set(toId, [...(parents.get(toId) ?? []), fromId])

  const placed = new Set<string>()
  function row(id: string): number {
    const node = nodes.get(id)!

    if (!placed.has(id)) {
      placed.add(id)

      for (const key of parents.get(id) ?? [])
        node.row = Math.max(node.row!, row(key) + 1)
    }

    return node.row!
  }

  for (const id of nodes.keys())
    row(id)

  const shown = [...nodes.values()]

  // В обзоре у большинства дополнительных частей нет собственного состава.
  // Если снизу тесно, поднимаем их ближе к тем знакам, в которые они входят.
  if (!familyId && shown.length) {
    const top = Math.max(...shown.map(n => n.row!))
    const latest = new Map<string, number>()
    const counts = Array.from({ length: top + 1 }, (_, level) => shown.filter(n => n.row === level).length)

    for (const node of [...shown].sort((a, b) => b.row! - a.row!)) {
      const id = node.character.id
      const level = latest.get(id) ?? top

      if (counts[level]! < counts[node.row!]!) {
        counts[node.row!]!--
        counts[level]!++
        node.row = level
      }

      for (const part of parents.get(id) ?? [])
        latest.set(part, Math.min(latest.get(part) ?? top, node.row! - 1))
    }
  }

  return {
    ...positionTree(shown, edges),
    nodes: shown,
    group,
    pendingLinkCount: 0,
    familyId,
    childIds,
  }
}
