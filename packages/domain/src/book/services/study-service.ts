import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'

export function getStudyChapterCounts(catalog: readonly CharacterData[], unlockedIds: ReadonlySet<string>): Map<number, number> {
  const counts = new Map<number, number>()

  for (const { id, hskLevel } of catalog) {
    if (hskLevel && unlockedIds.has(id))
      counts.set(hskLevel, (counts.get(hskLevel) ?? 0) + 1)
  }

  return counts
}

export function isStudyScrollDiscovered(scroll: MysteryScrollData, counts: ReadonlyMap<number, number>): boolean {
  const goal = scroll.studyUnlock

  return goal !== undefined && (counts.get(goal.level) ?? 0) >= goal.opened
}
