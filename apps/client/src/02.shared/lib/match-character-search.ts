import { formatPinyin } from './format-pinyin'

const pinyinToneMarks = /[\u0300\u0301\u0304\u030C]/gu

function withoutTones(text: string): string {
  return text.normalize('NFD').replace(pinyinToneMarks, '').normalize('NFC')
}

function normalizePinyin(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFC')
    .replaceAll('u:', 'ü')
    .replaceAll('v', 'ü')
}

function compact(text: string): string {
  return text.replace(/\s+/g, '')
}

function normalizeTranslation(text: string): string {
  return text.toLowerCase().normalize('NFC').replaceAll('ё', 'е')
}

export function getPlainPinyin(pinyin: string) {
  return withoutTones(formatPinyin(pinyin.toLowerCase()))
}

export function matchCharacterSearch(query: string, { includeTranslation = false } = {}) {
  const term = query.trim().toLowerCase().normalize('NFC')

  if (!term)
    return () => true

  const pinyinTerm = normalizePinyin(term)
  const compactTerm = compact(pinyinTerm)
  const hasToneMarks = withoutTones(pinyinTerm) !== pinyinTerm
  const translationTerm = normalizeTranslation(term)

  return (entry: { char: string, pinyin: string, translation?: string }): boolean => {
    const raw = normalizePinyin(entry.pinyin)
    const formatted = normalizePinyin(formatPinyin(entry.pinyin))
    const toneSource = hasToneMarks ? formatted : withoutTones(formatted)

    return entry.char.includes(term)
      || raw.includes(pinyinTerm)
      || compact(raw).includes(compactTerm)
      || toneSource.includes(pinyinTerm)
      || compact(toneSource).includes(compactTerm)
      || (includeTranslation && normalizeTranslation(entry.translation ?? '').includes(translationTerm))
  }
}
