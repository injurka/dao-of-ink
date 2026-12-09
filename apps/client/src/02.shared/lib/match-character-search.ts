import { formatPinyin } from './format-pinyin'

const pinyinToneMarks = /[\u0300\u0301\u0304\u030C]/gu

function withoutTones(text: string): string {
  return text.normalize('NFD').replace(pinyinToneMarks, '').normalize('NFC')
}

export function getPlainPinyin(pinyin: string) {
  return withoutTones(formatPinyin(pinyin.toLowerCase()))
}

export function matchCharacterSearch(query: string, { includeTranslation = false } = {}) {
  const term = query.trim().toLowerCase().normalize('NFC')

  if (!term)
    return () => true

  const hasToneMarks = withoutTones(term) !== term
  const translationTerm = term.replaceAll('ё', 'е')

  return (entry: { char: string, pinyin: string, translation?: string }): boolean => {
    const raw = entry.pinyin.toLowerCase()
    const formatted = formatPinyin(raw).normalize('NFC')

    return entry.char.includes(term)
      || raw.includes(term)
      || (hasToneMarks ? formatted : withoutTones(formatted)).includes(term)
      || (includeTranslation && (entry.translation?.toLowerCase().normalize('NFC').replaceAll('ё', 'е').includes(translationTerm) ?? false))
  }
}
