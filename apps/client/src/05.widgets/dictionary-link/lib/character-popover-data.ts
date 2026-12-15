import type { CharacterData, DictionaryStructureKind } from '@dao-of-ink/data'
import { allCharacters, dictionaryNotes, radicalGroups } from '@dao-of-ink/data'
import { formatHskLevel, resolveCharacterStructure } from '@dao-of-ink/domain'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'

export type ToneNumber = 1 | 2 | 3 | 4 | 5

export interface PinyinToneReading {
  syllable: string
  tone: ToneNumber
  label: string
  values: string
  path: string
}

export interface PopoverStructureBadge {
  kind: DictionaryStructureKind
  label: string
  chinese: string
}

export interface PopoverKeyItem {
  glyph: string
  characterId?: string
  translation?: string
  pinyin?: string
  isUnlocked: boolean
  role?: 'semantic' | 'phonetic'
}

export interface PopoverCharacterInfo {
  character: CharacterData
  isUnlocked: boolean
  isVisible: boolean
  formattedPinyin: string
  hskLabel: string
  strokeLabel: string
  themeGroupName: string | null
  tones: PinyinToneReading[]
  structureBadge: PopoverStructureBadge | null
  keys: PopoverKeyItem[]
  briefNote: string
  lockedHint: string
}

const TONE_CONTOURS: Record<ToneNumber, { label: string, values: string, path: string }> = {
  1: { label: 'высокий ровный', values: '55', path: 'M4 4 H44' },
  2: { label: 'восходящий', values: '35', path: 'M4 14 Q28 13 44 4' },
  3: { label: 'нисходяще-восходящий', values: '214', path: 'M4 17 Q16 26 27 19 T44 8' },
  4: { label: 'нисходящий', values: '51', path: 'M4 4 Q28 9 44 22' },
  5: { label: 'нейтральный', values: '', path: '' },
}

const STRUCTURE_BADGES: Record<DictionaryStructureKind, PopoverStructureBadge> = {
  'pictograph': {
    kind: 'pictograph',
    label: 'Пиктограмма',
    chinese: '象形',
  },
  'ideograph': {
    kind: 'ideograph',
    label: 'Идеограмма',
    chinese: '指事',
  },
  'compound-ideograph': {
    kind: 'compound-ideograph',
    label: 'Составной',
    chinese: '会意',
  },
  'phonosemantic': {
    kind: 'phonosemantic',
    label: 'Фоносемантический',
    chinese: '形声',
  },
}

const charactersById = new Map(allCharacters.map(character => [character.id, character] as const))
const charactersByGlyph = new Map(allCharacters.map(character => [character.char, character] as const))
const groupsById = new Map(radicalGroups.map(group => [group.id, group] as const))

export function getCharacterIdByGlyph(glyph: string): string | undefined {
  return charactersByGlyph.get(glyph)?.id
}

export function getCharacterById(id: string): CharacterData | undefined {
  return charactersById.get(id)
}

export function formatStrokeCount(count: number): string {
  const mod100 = count % 100
  const mod10 = count % 10

  if (mod100 >= 11 && mod100 <= 14)
    return `${count} черт`

  if (mod10 === 1)
    return `${count} черта`

  if (mod10 >= 2 && mod10 <= 4)
    return `${count} черты`

  return `${count} черт`
}

export function parsePinyinTones(pinyin: string): PinyinToneReading[] {
  return pinyin.split('/').flatMap((reading) => {
    const syllable = reading.trim()
    const match = /^[a-zü:]+([0-5])?$/i.exec(syllable)

    if (!match)
      return []

    const rawTone = Number(match[1])
    const tone = (rawTone >= 1 && rawTone <= 4 ? rawTone : 5) as ToneNumber

    return [{
      syllable: formatPinyin(syllable),
      tone,
      ...TONE_CONTOURS[tone],
    }]
  })
}

function resolveLockedHint(character: CharacterData, canStudyScroll: boolean): string {
  if (canStudyScroll)
    return 'Ключи уже открыты — знак можно постичь в Свитках.'

  if (character.tier === 0)
    return 'Базовый знак откроется, когда вы получите его табличку в Лавке.'

  return 'Добудьте ключи выше или свиток, чтобы постичь этот знак.'
}

function buildKeyItems(
  character: CharacterData,
  unlockedSet: ReadonlySet<string>,
  structureParts?: readonly string[],
  semanticGlyph?: string,
  phoneticGlyph?: string,
): PopoverKeyItem[] {
  const rawItems = structureParts?.length
    ? structureParts.map(glyph => ({ glyph, entry: charactersByGlyph.get(glyph) }))
    : character.components
        .map(id => charactersById.get(id) ?? charactersByGlyph.get(id))
        .filter((entry): entry is CharacterData => Boolean(entry))
        .map(entry => ({ glyph: entry.char, entry }))

  return rawItems.map(({ glyph, entry }) => {
    const role = glyph === semanticGlyph
      ? 'semantic'
      : glyph === phoneticGlyph
        ? 'phonetic'
        : undefined

    return {
      glyph,
      characterId: entry?.id,
      translation: entry?.translation,
      pinyin: entry ? formatPinyin(entry.pinyin) : undefined,
      isUnlocked: entry ? unlockedSet.has(entry.id) : false,
      role,
    }
  })
}

export function resolvePopoverCharacterInfo(options: {
  characterId: string
  unlockedCharacters: readonly string[]
  isCampaignComplete: boolean
  canStudyScroll: boolean
}): PopoverCharacterInfo | null {
  const character = charactersById.get(options.characterId)

  if (!character)
    return null

  const unlockedSet = new Set(options.unlockedCharacters)
  const isUnlocked = unlockedSet.has(character.id)
  const isVisible = isUnlocked || options.isCampaignComplete
  const structure = isVisible
    ? resolveCharacterStructure(
        character,
        charactersById,
        dictionaryNotes,
        charactersByGlyph,
      )
    : undefined

  const keys = buildKeyItems(
    character,
    unlockedSet,
    structure?.parts,
    structure?.semantic?.glyph,
    structure?.phonetic?.glyph,
  )

  const rawEtymology = isVisible
    ? (structure?.note || (character.etymology.startsWith('Графический состав:') ? '' : character.etymology))
    : ''

  return {
    character,
    isUnlocked,
    isVisible,
    formattedPinyin: isVisible ? formatPinyin(character.pinyin) : '',
    hskLabel: formatHskLevel(character.hskLevel),
    strokeLabel: formatStrokeCount(character.strokeCount),
    themeGroupName: groupsById.get(character.themeGroupId)?.name ?? null,
    tones: isVisible ? parsePinyinTones(character.pinyin) : [],
    structureBadge: structure ? STRUCTURE_BADGES[structure.kind] : null,
    keys,
    briefNote: rawEtymology,
    lockedHint: resolveLockedHint(character, options.canStudyScroll),
  }
}
