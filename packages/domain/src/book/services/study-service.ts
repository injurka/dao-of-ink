import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'

export function isCompositeStudyTarget(character: CharacterData | undefined): character is CharacterData {
  return Boolean(character && character.tier > 0 && character.components.length >= 2)
}

export function hasUnlockedStudyComponents(character: CharacterData, unlocked: ReadonlySet<string>, catalog: ReadonlyMap<string, CharacterData>): boolean {
  return character.components.every(id => unlocked.has(catalog.get(id)?.id ?? id))
}

/**
 * Накопительные счётчики: `counts.get(level)` — сколько открыто знаков полосы `level` **и ниже**.
 * Иначе свиток главы N требует 12 открытых знаков главы N, а взять их неоткуда: порог замыкается сам на себя.
 */
export function getStudyChapterCounts(catalog: readonly CharacterData[], unlockedIds: ReadonlySet<string>): Map<number, number> {
  const perLevel = new Map<number, number>()

  for (const { id, hskLevel } of catalog) {
    if (hskLevel && unlockedIds.has(id))
      perLevel.set(hskLevel, (perLevel.get(hskLevel) ?? 0) + 1)
  }

  const counts = new Map<number, number>()
  let cumulative = 0

  for (let level = 1; level <= 9; level++) {
    cumulative += perLevel.get(level) ?? 0
    counts.set(level, cumulative)
  }

  return counts
}

export function isStudyScrollDiscovered(scroll: MysteryScrollData, counts: ReadonlyMap<number, number>): boolean {
  const goal = scroll.studyUnlock

  if (goal === undefined)
    return false

  // Порог накопительный: к полосе N относится всё, что открыто на N и ниже.
  const own = counts.get(goal.level)

  if (own !== undefined)
    return own >= goal.opened

  // Поддержка разреженных счётчиков: старшая полоса не может
  // служить подтверждением порога младшей полосы.
  return [...counts].some(([level, count]) => level < goal.level && count >= goal.opened)
}
