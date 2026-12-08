import { formatPinyin } from './format-pinyin'

const pinyinToneMarks = /[\u0300\u0301\u0304\u030C]/gu

function withoutTones(text: string): string {
  return text.normalize('NFD').replace(pinyinToneMarks, '').normalize('NFC')
}

export function matchCharacterSearch(query: string) {
  const term = query.trim().toLowerCase().normalize('NFC')
  const hasToneMarks = withoutTones(term) !== term

  return (entry: { char: string, pinyin: string }): boolean => {
    const raw = entry.pinyin.toLowerCase()
    const formatted = formatPinyin(raw).normalize('NFC')

    return entry.char.includes(term)
      || raw.includes(term)
      || (hasToneMarks ? formatted : withoutTones(formatted)).includes(term)
  }
}
