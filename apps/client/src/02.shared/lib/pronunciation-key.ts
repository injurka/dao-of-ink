import type { CharacterData } from '@dao-of-ink/data'

const ASCII_PINYIN_RE = /^[a-z]+[1-5]?$/
const CJK_UNIFIED_IDEOGRAPH_RE = /^[\u4E00-\u9FFF]$/

export type PronunciationCharacter = Pick<CharacterData, 'char' | 'pinyin'>

export function getPrimaryPinyin(pinyin: string): string {
  return pinyin.split('/')[0]!.trim()
}

/** ASCII-ключ записи для одного чтения; null для фраз и не-ASCII пиньиня. */
export function getReadingPronunciationKey(pinyin: string): string | null {
  const normalized = getPrimaryPinyin(pinyin).toLowerCase().replaceAll('ü', 'v')

  return ASCII_PINYIN_RE.test(normalized) ? normalized : null
}

/**
 * Ключ файла озвучки в `public/audio/pronunciation/<key>.mp3`.
 * Для обычных чтений пиньиня возвращает нормализованный ASCII-ключ (`mu4`, `lv3`, `le`),
 * чтобы омофоны делили один MP3. Если чтение не укладывается в ASCII-пиньинь, используется сам иероглиф.
 */
export function getPronunciationKey(character: PronunciationCharacter): string {
  return getReadingPronunciationKey(character.pinyin) ?? character.char
}

/**
 * Ключи записей в порядке приоритета: сам текст, контекстное чтение, затем чтение карточки.
 * Контекстное чтение нужно многозначным знакам: 干 в «сухой» — gān (gan1),
 * хотя основной ключ карточки R-gn-5 — gan4.
 */
export function pronunciationKeyCandidates(text: string, pinyin?: string, characterKey?: string): string[] {
  const keys = [text]

  if (pinyin) {
    const readingKey = getReadingPronunciationKey(pinyin)

    if (readingKey)
      keys.push(readingKey)
  }

  if (characterKey)
    keys.push(characterKey)

  return [...new Set(keys)]
}

export function isPinyinPronunciationKey(key: string): boolean {
  return ASCII_PINYIN_RE.test(key)
}

/**
 * Выбирает наиболее однозначный знак из группы омофонов для отправки в TTS:
 * сначала неполифонический иероглиф, затем любой стандартный иероглиф, иначе первый в списке.
 */
export function pickRepresentativeCharacter<T extends PronunciationCharacter>(characters: readonly [T, ...T[]]): T {
  const unambiguous = characters.find(c => !c.pinyin.includes('/') && CJK_UNIFIED_IDEOGRAPH_RE.test(c.char))

  if (unambiguous)
    return unambiguous

  const ideograph = characters.find(c => CJK_UNIFIED_IDEOGRAPH_RE.test(c.char))

  return ideograph ?? characters[0]
}
