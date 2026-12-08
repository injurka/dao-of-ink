import type { TreatiseBranchGraph, TreatiseBranchProgress, TreatiseGraphEdge, TreatiseGraphNode } from '@dao-of-ink/domain'

/** Состояние ветви на пути Трактата. */
export type TreatiseBranchState = 'sealed' | 'opening' | 'restored'

export interface TreatiseBranchPathItem {
  branch: TreatiseBranchProgress
  state: TreatiseBranchState
  /** Насколько пройден участок пути от этой ветви к следующей. */
  linkProgress: number
}

/** Навигация по соседним ветвям на экране древа. */
export interface TreatiseBranchNav {
  index: number
  total: number
  prevId: string | null
  prevName: string | null
  nextId: string | null
  nextName: string | null
}

/** Связь древа, подготовленная к отрисовке. */
export interface TreatiseRenderedLink {
  edge: TreatiseGraphEdge
  /** SVG-путь связи снизу вверх. */
  path: string
  /** Связь входит в родословную подсвеченного знака. */
  lit: boolean
  /** Составляющая не открыта — связь пунктирная. */
  dashed: boolean
  /** Родословная подсвечена, а эта связь вне её. */
  dim: boolean
  /** Задержка появления связи при росте древа, мс. */
  delay: number
}

/** Составная часть знака в карточке. */
export interface TreatiseCompositionPart {
  node: TreatiseGraphNode
  /** Сколько раз составляющая входит в знак (木 + 木 → 林). */
  usage: number
}

/** Как пояснить страницы ветви, стоящие вне древа. */
export interface TreatiseLoosePagesCaption {
  title: string
  note: string
}

/**
 * Страницы ветви без раскрытых связей: одни ещё попадут в древо, другие стоят особняком,
 * потому что в Трактате нет знаков, составленных из них.
 */
export function getTreatiseLoosePagesCaption(graph: TreatiseBranchGraph): TreatiseLoosePagesCaption | null {
  const count = graph.nodes.filter(node => node.isIsolated).length

  if (count === 0)
    return null

  const title = 'Страницы без раскрытых связей'

  if (graph.pendingLinkCount === 0) {
    return {
      title: 'Самостоятельные страницы',
      note: 'в Трактате пока нет знаков, составленных из них',
    }
  }

  if (graph.pendingLinkCount === count)
    return { title, note: 'попадут в древо, когда откроются составленные из них знаки' }

  return { title, note: `${graph.pendingLinkCount} из них попадут в древо, когда откроются составленные из них знаки` }
}

/** Древу ветви есть из чего расти: связи уже есть или страницы ждут раскрытия составных знаков. */
export function hasTreatiseTreePotential(graph: TreatiseBranchGraph): boolean {
  return graph.layers.length > 0 || graph.pendingLinkCount > 0
}
