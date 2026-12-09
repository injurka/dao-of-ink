export interface TierStep {
  tier: number
  name: string
  hint: string
}

const TIER_STEPS: Record<number, Omit<TierStep, 'tier'>> = {
  0: { name: 'Основы', hint: 'Ключи и знаки без рецепта синтеза' },
  1: { name: 'Первые сочетания', hint: 'Собраны из знаков основной ступени' },
  2: { name: 'Сложные сочетания', hint: 'Включают знаки первой ступени' },
  3: { name: 'Составные печати', hint: 'Включают знаки второй ступени' },
}

/** Ступень постижения по tier знака: глубина его состава (0 — радикалы). */
export function getTierStep(tier: number): TierStep {
  const step = TIER_STEPS[tier]

  return step ? { tier, ...step } : { tier, name: `Знаки ступени ${tier}`, hint: '' }
}

export function formatTierStep(tier: number): string {
  return `Ступень ${tier} · ${getTierStep(tier).name}`
}

export function formatHskLevel(level: number | null): string {
  if (level === null)
    return 'Дополнительный знак'

  if (level === 0)
    return 'Ключ'

  return `HSK ${level}`
}
