import { getPlainPinyin, matchCharacterSearch } from '~/02.shared/lib/match-character-search'

export interface PickerCharacter {
  id: string
  char: string
  pinyin: string
  tier: number
  hskLevel: number | null
  masked?: boolean
}

export type PickerScope = 'writing' | 'alchemy' | 'research' | 'shop'
export type CharacterKind = 'all' | 'keys' | 'compounds'

export interface PickerFilters {
  query: string
  kind: CharacterKind
  chapter: string
}

const pinyinOrder = new Intl.Collator('zh-Latn-pinyin')

function getChapter(item: PickerCharacter) {
  return item.hskLevel || 'extra'
}

export function selectPickerCharacters<T extends PickerCharacter>(items: readonly T[], filters: PickerFilters, byChapter: boolean) {
  const match = matchCharacterSearch(filters.query)
  const filtered = items.filter((item) => {
    if (item.masked)
      return !filters.query.trim() && filters.kind === 'all' && filters.chapter === 'all'

    return (filters.kind === 'all' || (filters.kind === 'keys' ? item.tier === 0 : item.tier > 0))
      && (filters.chapter === 'all' || String(getChapter(item)) === filters.chapter)
      && match(item)
  })

  const exactSign = filters.query.trim()
  const ordered = filtered.map(item => ({
    item,
    priority: item.masked || item.char === exactSign ? 0 : 1,
    pinyin: item.masked ? '' : getPlainPinyin(item.pinyin),
  })).sort((a, b) => a.priority - b.priority || pinyinOrder.compare(a.pinyin, b.pinyin))

  if (!byChapter)
    return [{ label: '', items: ordered.map(({ item }) => item) }]

  const chapters = new Map<number, T[]>()

  for (const { item } of ordered) {
    const key = item.masked ? -1 : (item.hskLevel || 10)
    const group = chapters.get(key)

    if (group)
      group.push(item)
    else
      chapters.set(key, [item])
  }

  return [...chapters].sort(([a], [b]) => a - b).map(([chapter, items]) => ({
    label: chapter === -1 ? 'Текущий знак' : chapter === 10 ? 'Вне глав HSK' : `Глава HSK ${chapter}`,
    items,
  }))
}
