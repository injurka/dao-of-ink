/** Сколько длится рост древа: успевают прорисоваться связи всех ярусов. */
export const TREE_GROWTH_DURATION_MS = 2400

/** Шаг прорисовки между соседними ярусами: сначала нижние. */
export const TREE_LAYER_GROWTH_STEP_MS = 160

/** Сдвиг проявления знаков внутри одного яруса, слева направо. */
export const TREE_NODE_GROWTH_STAGGER_MS = 45

/**
 * Запускает рост древа и возвращает функцию, которая его останавливает.
 * `onGrown` сработает, когда все связи успеют прорисоваться.
 */
export function startTreeGrowth(onGrown: () => void): () => void {
  const timer = window.setTimeout(onGrown, TREE_GROWTH_DURATION_MS)

  return () => window.clearTimeout(timer)
}
