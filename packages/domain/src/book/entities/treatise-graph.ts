import type { CharacterData, RadicalGroupData } from '@dao-of-ink/data'
import type { TreatiseCharacterSlot } from './treatise'

export interface TreatiseGraphNode {
  character: CharacterData
  slot: TreatiseCharacterSlot
  /** Знак самой ветви; иначе — гость из другой ветви (составляющая или потомок). */
  isOwn: boolean
  /** Нет раскрытых связей: в древо не входит и показывается отдельным рядом. */
  isIsolated: boolean
  /** Строка схемы, когда показаны также варианты одного ключа. */
  row?: number
  /** Число разных знаков с этим компонентом, включая его графические формы. */
  childCount?: number
  /** Порядок слева направо внутри своего яруса. */
  order: number
  /** Позиция центра по горизонтали в ячейках (1 ячейка = шаг сетки). */
  x: number
}

export interface TreatiseGraphEdge {
  /** Вариант написания не является ингредиентом рецепта. */
  variant?: boolean
  id: string
  /** Составляющий знак (ярусом ниже). */
  fromId: string
  /** Составной знак (ярусом выше). */
  toId: string
  /** Сколько раз составляющая входит в составной знак (木 + 木 → 林). */
  usage: number
  /**
   * Путь связи через промежуточные ярусы: x в ячейках для каждого яруса между from и to.
   * Пусто, когда составляющая и составной знак в соседних ярусах.
   */
  via: number[]
}

export interface TreatiseGraphLayer {
  tier: number
  nodes: TreatiseGraphNode[]
}

export interface TreatiseBranchGraph {
  group: RadicalGroupData
  nodes: TreatiseGraphNode[]
  /** Ярусы древа снизу вверх: радикалы — первыми. Пустые ярусы не входят. */
  layers: TreatiseGraphLayer[]
  edges: TreatiseGraphEdge[]
  /** Ширина древа в ячейках; 0, если раскрытых связей ещё нет. */
  width: number
  /**
   * Сколько отдельных страниц ещё могут попасть в древо: в каталоге есть составные знаки,
   * в которые они входят, но состав тех пока не раскрыт.
   */
  pendingLinkCount: number
}

export interface TreatiseLineage {
  ancestorIds: Set<string>
  descendantIds: Set<string>
}
