import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import { chapterRosters, progressionPlan } from '@dao-of-ink/data/curriculum'
import { initialInventory } from '@dao-of-ink/data/inventory'
import { mysteryScrolls } from '@dao-of-ink/data/scrolls'
import { merchantOffers } from '@dao-of-ink/data/shop'

const DIRECT_SOURCE_IDS = new Set<string>([
  ...Object.keys(initialInventory.quantities),
  ...chapterRosters.flatMap(roster => roster.lessons.flatMap(lesson => lesson.characters)),
  ...progressionPlan.flatMap(step => step.newCharacters),
  ...merchantOffers.flatMap(offer => offer.items?.map(item => item.characterId) ?? []),
])

const obtainableByCatalog = new WeakMap<ReadonlyMap<string, CharacterData>, ReadonlySet<string>>()

function collectObtainableIds(catalog: ReadonlyMap<string, CharacterData>): Set<string> {
  const byId = new Map<string, CharacterData>()

  for (const character of catalog.values())
    byId.set(character.id, character)

  const scrollTargetIds = new Set(mysteryScrolls.map(scroll => scroll.targetCharacterId))
  const resolve = (id: string) => {
    const byKey = catalog.get(id)

    return byId.get(id) ?? (byKey ? byId.get(byKey.id) ?? byKey : undefined)
  }
  const obtainable = new Set<string>()

  for (const character of byId.values()) {
    if ((character.hskLevel && character.hskLevel > 0) || DIRECT_SOURCE_IDS.has(character.id))
      obtainable.add(character.id)
  }

  let changed = true

  while (changed) {
    changed = false

    for (const scroll of mysteryScrolls) {
      const target = byId.get(scroll.targetCharacterId)

      if (!target || obtainable.has(target.id))
        continue

      if (target.components.length > 0 && target.components.every(component => obtainable.has(resolve(component)?.id ?? component))) {
        obtainable.add(target.id)
        changed = true
      }
    }

    for (const character of byId.values()) {
      if (obtainable.has(character.id) || scrollTargetIds.has(character.id))
        continue

      if (character.tier > 0
        && character.components.length >= 2
        && character.components.every(component => obtainable.has(resolve(component)?.id ?? component))) {
        obtainable.add(character.id)
        changed = true
      }
    }
  }

  return obtainable
}

function getObtainableIds(catalog: ReadonlyMap<string, CharacterData>): ReadonlySet<string> {
  const cached = obtainableByCatalog.get(catalog)

  if (cached)
    return cached

  const computed = collectObtainableIds(catalog)
  obtainableByCatalog.set(catalog, computed)

  return computed
}

export function isCompositeStudyTarget(character: CharacterData | undefined): character is CharacterData {
  return Boolean(character && character.tier > 0 && character.components.length >= 2)
}

/**
 * Свиток можно начать, когда известны его составные ключи. Служебные графические
 * компоненты (например, 艹 или 氵), которых нет ни в ростове, ни в HSK-курсе, ни в
 * лавке, не являются изучаемыми знаками и не должны навсегда запирать свиток.
 */
export function hasUnlockedStudyComponents(character: CharacterData, unlocked: ReadonlySet<string>, catalog: ReadonlyMap<string, CharacterData>): boolean {
  const obtainable = getObtainableIds(catalog)

  return character.components.every((id) => {
    const canonical = catalog.get(id)?.id ?? id

    return unlocked.has(canonical) || !obtainable.has(canonical)
  })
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
