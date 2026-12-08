export interface TierStep {
  tier: number
  name: string
  hint: string
}

const TIER_STEPS: Record<number, Omit<TierStep, 'tier'>> = {
  0: { name: 'Радикалы', hint: 'Первоэлементы, из которых складывается вся письменность' },
  1: { name: 'Первые знаки', hint: 'Сложены из радикалов' },
  2: { name: 'Сложные знаки', hint: 'Выросли из первых знаков' },
  3: { name: 'Вершина', hint: 'Венчает древо Трактата' },
}

/** Ступень постижения по tier знака: глубина его состава (0 — радикалы). */
export function getTierStep(tier: number): TierStep {
  const step = TIER_STEPS[tier]

  return step ? { tier, ...step } : { tier, name: `Знаки ступени ${tier}`, hint: '' }
}

export function formatTierStep(tier: number): string {
  return `Ступень ${tier} · ${getTierStep(tier).name}`
}

/** Уровень HSK для показа игроку: 0 — служебный ключ, null — знак вне экзаменационной лексики. */
export function formatHskLevel(level: number | null): string {
  if (level === null)
    return 'Вне HSK'

  if (level === 0)
    return 'Ключ'

  return `HSK ${level}`
}
