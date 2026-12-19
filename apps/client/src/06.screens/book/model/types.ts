import type { TreatiseBranchProgress, TreatiseGraphEdge, TreatiseGraphNode } from '@dao-of-ink/domain'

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
