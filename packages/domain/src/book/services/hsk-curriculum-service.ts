import type { CharacterData, LexemeData } from '@dao-of-ink/data'
import type { SrsProgressMap } from '../../writing/services/srs-service'
import { allCharacters } from '@dao-of-ink/data/characters'
import { lexicon, practiceSentences } from '@dao-of-ink/data/grammar'
import { isSrsDue, isSrsMastered } from '../../writing/services/srs-service'

export interface HskThemeModule {
  id: string
  title: string
  icon: string
  total: number
  unlocked: number
  mastered: number
  due: number
  characters: CharacterData[]
  nextBatch: CharacterData[]
  relatedWords: LexemeData[]
}

export interface HskVolumeOverview {
  level: number
  title: string
  subtitle: string
  unlockChapter: number
  isUnlocked: boolean
  total: number
  unlocked: number
  mastered: number
  due: number
  progress: number
  modules: HskThemeModule[]
  nextBatch: CharacterData[]
  relatedWords: LexemeData[]
}

export interface HskArchiveLevelOverview {
  level: number
  title: string
  total: number
  unlocked: number
  mastered: number
  due: number
  progress: number
  nextBatch: CharacterData[]
}

export interface HskCurriculumOverview {
  volumes: HskVolumeOverview[]
  archiveLevels: HskArchiveLevelOverview[]
  activeVolumeLevel: number | null
  courseTotal: number
  courseUnlocked: number
  courseMastered: number
  archiveTotal: number
  archiveUnlocked: number
  archiveMastered: number
}

export interface BuildHskCurriculumInput {
  catalog?: readonly CharacterData[]
  lexiconEntries?: readonly LexemeData[]
  unlockedIds: readonly string[]
  srsProgress: Readonly<SrsProgressMap>
  currentDay: number
  nowMs?: number
  writableIds?: readonly string[]
  currentChapter?: number | null
  batchSize?: number
}

const VOLUME_META: Readonly<Record<number, { title: string, subtitle: string, unlockChapter: number }>> = {
  1: {
    title: 'Том I · Основы (HSK 1)',
    subtitle: 'Люди, числа, предметы быта и первые глаголы общения',
    unlockChapter: 2,
  },
  2: {
    title: 'Том II · Речь и путь (HSK 2)',
    subtitle: 'Повседневные действия, город, время и живые диалоги',
    unlockChapter: 4,
  },
  3: {
    title: 'Том III · Мастерство (HSK 3)',
    subtitle: 'Сложные связи, эмоции, культура и рассуждения',
    unlockChapter: 7,
  },
}

export function isHskVolumeUnlocked(level: number | null, chapter?: number | null) {
  const volume = level == null ? undefined : VOLUME_META[level]

  return Boolean(volume && (chapter == null || chapter >= volume.unlockChapter))
}

function classifyThemeModule(character: CharacterData): { id: string, title: string, icon: string } {
  if (character.themeGroupId === 'TG-human')
    return { id: 'human', title: 'Люди и общение', icon: 'i-mdi-account-group-outline' }

  if (character.themeGroupId === 'TG-nature' || character.themeGroupId === 'TG-flora')
    return { id: 'nature', title: 'Природа и стихии', icon: 'i-mdi-pine-tree' }

  if (character.themeGroupId === 'TG-home')
    return { id: 'home', title: 'Дом, еда и вещи', icon: 'i-mdi-home-outline' }

  const posSet = new Set(character.partOfSpeech)

  if (posSet.has('verb') || posSet.has('v'))
    return { id: 'actions', title: 'Действия и движение', icon: 'i-mdi-run' }

  if (posSet.has('adjective') || posSet.has('adj'))
    return { id: 'qualities', title: 'Свойства и оценки', icon: 'i-mdi-tune-variant' }

  if (
    posSet.has('numeral')
    || posSet.has('measure')
    || posSet.has('pronoun')
    || posSet.has('particle')
    || posSet.has('conjunction')
    || posSet.has('preposition')
    || posSet.has('adverb')
    || posSet.has('time_word')
  ) {
    return { id: 'grammar', title: 'Счёт, время и связки', icon: 'i-mdi-compass-outline' }
  }

  return { id: 'concepts', title: 'Дела и понятия', icon: 'i-mdi-script-text-outline' }
}

function sortCandidates(items: readonly CharacterData[], unlockedSet: ReadonlySet<string>, practiceScores: ReadonlyMap<string, number>): CharacterData[] {
  const readyScore = (character: CharacterData): number => {
    if (character.components.length === 0 || character.tier === 0)
      return 0

    return character.components.every(id => unlockedSet.has(id)) ? 1 : 2
  }

  return [...items].sort((a, b) =>
    readyScore(a) - readyScore(b)
    || (practiceScores.get(b.id) ?? 0) - (practiceScores.get(a.id) ?? 0)
    || a.tier - b.tier
    || a.strokeCount - b.strokeCount
    || a.id.localeCompare(b.id))
}

function buildMultiCharWordIndex(lexiconEntries: readonly LexemeData[]): LexemeData[] {
  return lexiconEntries.filter(entry => [...entry.form].length >= 2 && (entry.characters?.length ?? 0) >= 2)
}

/**
 * Организует HSK 1–3 (основной курс ~655 знаков) по томам и тематическим модулям,
 * а HSK 4–9 выносит в отдельный пост-кампанийный «Великий Архив».
 */
export function buildHskCurriculum(input: BuildHskCurriculumInput): HskCurriculumOverview {
  const catalog = input.catalog ?? allCharacters
  const lexemes = buildMultiCharWordIndex(input.lexiconEntries ?? lexicon)
  const unlockedSet = new Set(input.unlockedIds)
  const writableSet = input.writableIds ? new Set(input.writableIds) : null
  const safeDay = Math.max(1, Math.floor(input.currentDay))
  const batchSize = Math.max(1, Math.floor(input.batchSize ?? 5))
  const byId = new Map(catalog.map(c => [c.id, c] as const))

  const byLevel = new Map<number, CharacterData[]>()

  for (let level = 1; level <= 9; level++)
    byLevel.set(level, [])

  for (const character of catalog) {
    if (character.hskLevel && character.hskLevel >= 1 && character.hskLevel <= 9)
      byLevel.get(character.hskLevel)!.push(character)
  }

  // Дополнительные пятёрки знаков должны не только расширять коллекцию,
  // но и открывать готовые примеры и темы заказов в лавке. Чем меньше
  // недостающих знаков в фразе, тем выше приоритет (без обхода полосы HSK).
  const byGlyph = new Map(catalog.map(character => [character.char, character.id]))
  const practiceScores = new Map<string, number>()

  for (const sentence of practiceSentences) {
    const ids = [...new Set([...sentence.chinese].map(glyph => byGlyph.get(glyph)))]

    if (ids.some(id => !id))
      continue

    const missing = ids.filter((id): id is string => Boolean(id && !unlockedSet.has(id)))

    if (missing.length === 0 || missing.length > batchSize || missing.length === ids.length)
      continue

    for (const id of missing)
      practiceScores.set(id, (practiceScores.get(id) ?? 0) + 1 / missing.length ** 2)
  }

  const volumes: HskVolumeOverview[] = []
  let activeVolumeLevel: number | null = null
  let courseTotal = 0
  let courseUnlocked = 0
  let courseMastered = 0

  for (const level of [1, 2, 3]) {
    const items = byLevel.get(level)!
    const meta = VOLUME_META[level]!
    const isUnlocked = isHskVolumeUnlocked(level, input.currentChapter)

    let unlocked = 0
    let mastered = 0
    let due = 0
    const lockedAll: CharacterData[] = []
    const moduleBuckets = new Map<string, { id: string, title: string, icon: string, chars: CharacterData[] }>()

    for (const character of items) {
      const card = input.srsProgress[character.id]

      if (unlockedSet.has(character.id)) {
        unlocked += 1

        if (isSrsMastered(card))
          mastered += 1

        if ((!writableSet || writableSet.has(character.id)) && isSrsDue(card, safeDay, input.nowMs))
          due += 1
      }
      else {
        lockedAll.push(character)
      }

      const mod = classifyThemeModule(character)

      if (!moduleBuckets.has(mod.id))
        moduleBuckets.set(mod.id, { ...mod, chars: [] })

      moduleBuckets.get(mod.id)!.chars.push(character)
    }

    const levelCharIds = new Set(items.map(item => item.id))
    const relatedWordsForVolume = lexemes.filter((entry) => {
      const charIds = entry.characters ?? []

      return charIds.some(id => levelCharIds.has(id))
        && charIds.every((id) => {
          const ch = byId.get(id)

          return ch && (ch.hskLevel ?? 1) <= level
        })
    })

    const modules: HskThemeModule[] = Array.from(moduleBuckets.values(), (bucket) => {
      let modUnlocked = 0
      let modMastered = 0
      let modDue = 0
      const modLocked: CharacterData[] = []

      for (const character of bucket.chars) {
        const card = input.srsProgress[character.id]

        if (unlockedSet.has(character.id)) {
          modUnlocked += 1

          if (isSrsMastered(card))
            modMastered += 1

          if ((!writableSet || writableSet.has(character.id)) && isSrsDue(card, safeDay, input.nowMs))
            modDue += 1
        }
        else {
          modLocked.push(character)
        }
      }

      const bucketIds = new Set(bucket.chars.map(item => item.id))
      const modWords = relatedWordsForVolume.filter(entry =>
        (entry.characters ?? []).some(id => bucketIds.has(id)))

      return {
        id: bucket.id,
        title: bucket.title,
        icon: bucket.icon,
        total: bucket.chars.length,
        unlocked: modUnlocked,
        mastered: modMastered,
        due: modDue,
        characters: bucket.chars,
        nextBatch: sortCandidates(modLocked, unlockedSet, practiceScores).slice(0, batchSize),
        relatedWords: modWords.slice(0, 8),
      }
    }).sort((a, b) => b.total - a.total)

    const nextBatch = sortCandidates(lockedAll, unlockedSet, practiceScores).slice(0, batchSize)

    if (isUnlocked && activeVolumeLevel === null && unlocked < items.length)
      activeVolumeLevel = level

    courseTotal += items.length
    courseUnlocked += unlocked
    courseMastered += mastered

    volumes.push({
      level,
      title: meta.title,
      subtitle: meta.subtitle,
      unlockChapter: meta.unlockChapter,
      isUnlocked,
      total: items.length,
      unlocked,
      mastered,
      due,
      progress: items.length > 0 ? Math.round((mastered / items.length) * 100) : 0,
      modules,
      nextBatch,
      relatedWords: relatedWordsForVolume,
    })
  }

  const archiveLevels: HskArchiveLevelOverview[] = []
  let archiveTotal = 0
  let archiveUnlocked = 0
  let archiveMastered = 0

  for (let level = 4; level <= 9; level++) {
    const items = byLevel.get(level)!
    let unlocked = 0
    let mastered = 0
    let due = 0
    const locked: CharacterData[] = []

    for (const character of items) {
      const card = input.srsProgress[character.id]

      if (unlockedSet.has(character.id)) {
        unlocked += 1

        if (isSrsMastered(card))
          mastered += 1

        if ((!writableSet || writableSet.has(character.id)) && isSrsDue(card, safeDay, input.nowMs))
          due += 1
      }
      else {
        locked.push(character)
      }
    }

    archiveTotal += items.length
    archiveUnlocked += unlocked
    archiveMastered += mastered

    archiveLevels.push({
      level,
      title: `HSK ${level}`,
      total: items.length,
      unlocked,
      mastered,
      due,
      progress: items.length > 0 ? Math.round((mastered / items.length) * 100) : 0,
      nextBatch: sortCandidates(locked, unlockedSet, practiceScores).slice(0, batchSize),
    })
  }

  return {
    volumes,
    archiveLevels,
    activeVolumeLevel,
    courseTotal,
    courseUnlocked,
    courseMastered,
    archiveTotal,
    archiveUnlocked,
    archiveMastered,
  }
}
