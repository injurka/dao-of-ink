import type { SlotFill } from '../entities/grammar'

export interface RealizedSentence {
  text: string
  pinyin: string
}

/**
 * Тональные sandhi, которые нельзя вывести из отдельных знаков:
 * 不 перед четвёртым тоном читается bú, 一 — yí перед четвёртым и yì перед 1–3.
 */
export function applyToneSandhi(syllables: readonly string[]): string[] {
  const result = [...syllables]

  for (let index = 0; index < result.length - 1; index++) {
    const current = result[index]
    const next = result[index + 1]!

    if (current === 'bu4' && next.endsWith('4'))
      result[index] = 'bu2'
    else if (current === 'yi1' && next.endsWith('4'))
      result[index] = 'yi2'
    else if (current === 'yi1' && /[123]$/.test(next))
      result[index] = 'yi4'
  }

  return result
}

function slotSyllables(fill: SlotFill): string[] {
  if (!fill.character)
    return []

  if (fill.slot.fixedForm) {
    return [fill.character.char === fill.slot.fixedForm
      ? (fill.slot.pinyin ?? fill.character.pinyin)
      : fill.character.pinyin]
  }

  if (fill.lexeme)
    return fill.lexeme.pinyin.split(/\s+/).filter(Boolean)

  return [fill.character.pinyin]
}

/** Поверхностная реализация: иероглифы и пиньинь без перевода. */
export function realizeSentence(fills: readonly SlotFill[]): RealizedSentence {
  const text = fills
    .flatMap(fill => fill.characters.map(character => character.char))
    .join('')

  const syllables = fills.flatMap(slotSyllables)

  return {
    text,
    pinyin: applyToneSandhi(syllables).join(' '),
  }
}

/** Пословный откат для отладки и невалидных фраз. */
export function roughGloss(fills: readonly SlotFill[]): string {
  const words = fills
    .map((fill) => {
      if (!fill.character)
        return null

      if (fill.lexeme)
        return fill.lexeme.gloss.lemma

      return fill.characters.map(character => character.translation).join(' ')
    })
    .filter((word): word is string => Boolean(word))

  return words.join(' · ')
}
