import type { CharacterData } from '@dao-of-ink/data'

const ASCII_PINYIN_RE = /^[a-z]+[1-5]?$/
const CJK_UNIFIED_IDEOGRAPH_RE = /^[\u4E00-\u9FFF]$/

export type PronunciationCharacter = Pick<CharacterData, 'char' | 'pinyin'>

export function getPrimaryPinyin(pinyin: string): string {
  return pinyin.split('/')[0]!.trim()
}

/**
 * Ключ файла озвучки в `public/audio/pronunciation/<key>.mp3`.
 * Для обычных чтений пиньиня возвращает нормализованный ASCII-ключ (`mu4`, `lv3`, `le`),
 * чтобы омофоны делили один MP3. Если чтение не укладывается в ASCII-пиньинь, используется сам иероглиф.
 */
export function getPronunciationKey(character: PronunciationCharacter): string {
  const normalized = getPrimaryPinyin(character.pinyin).toLowerCase().replaceAll('ü', 'v')

  return ASCII_PINYIN_RE.test(normalized) ? normalized : character.char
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
