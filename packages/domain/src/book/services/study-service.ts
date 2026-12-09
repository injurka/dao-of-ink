import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'

export function canStudyCharacter(character: CharacterData): boolean {
  return character.hskLevel !== null || character.tier === 0
}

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

export function getStudyChoices(target: CharacterData, chapter: readonly CharacterData[]): CharacterData[] {
  const seed = target.char.codePointAt(0) ?? 0
  const distractors = chapter
    .filter(character => character.id !== target.id && character.pinyin !== target.pinyin && character.translation !== target.translation)
    .map(character => ({
      character,
      distance: Math.abs(character.strokeCount - target.strokeCount),
      order: ((character.char.codePointAt(0) ?? 0) * 31 + seed) % 97,
    }))
    .sort((a, b) => a.distance - b.distance || a.order - b.order)
    .slice(0, 3)
    .map(({ character }) => character)

  const position = seed % (distractors.length + 1)

  return [...distractors.slice(0, position), target, ...distractors.slice(position)]
}
