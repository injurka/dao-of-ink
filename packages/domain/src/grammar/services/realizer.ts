import type { SlotFill } from '../entities/grammar'

export interface RealizedSentence {
  text: string
  pinyin: string
}

/**
 * Нейтральные слоги, у которых исходный тон всё ещё влияет на сандхи 一:
 * 个 в счётном употреблении читается ge5, но исторически/в изоляции — gè (4-й тон),
 * поэтому 一个 произносится yí ge, а не *yī ge.
 */
const NEUTRAL_UNDERLYING_TONE: Readonly<Record<string, string>> = {
  ge5: '4',
}

function toneDigitOf(syllable: string): string {
  return NEUTRAL_UNDERLYING_TONE[syllable] ?? syllable.slice(-1)
}

/**
 * Тональные sandhi, которые нельзя вывести из отдельных знаков:
 * 不 перед четвёртым тоном читается bú, 一 — yí перед четвёртым и yì перед 1–3.
 * `boundaries[i] === true` разрешает sandhi между слогами i и i+1; внутри
 * многосложного слова (医生, 医院, 依然) сандхи не применяется.
 */
export function applyToneSandhi(syllables: readonly string[], boundaries?: readonly boolean[]): string[] {
  const result = [...syllables]

  for (let index = 0; index < result.length - 1; index++) {
    if (boundaries && !boundaries[index])
      continue

    const current = result[index]
    const next = result[index + 1]!
    const nextTone = toneDigitOf(next)

    if (current === 'bu4' && nextTone === '4')
      result[index] = 'bu2'
    else if (current === 'yi1' && nextTone === '4')
      result[index] = 'yi2'
    else if (current === 'yi1' && /[123]/.test(nextTone))
      result[index] = 'yi4'
  }

  return result
}

function slotSyllables(fill: SlotFill): string[] {
  if (!fill.character)
    return []

  if (fill.slot.fixedForm) {
    return [fill.character.char === fill.slot.fixedForm
      ? (fill.slot.pinyin ?? fill.character.pinyin.split('/')[0]!.trim())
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

  const groups = fills.map(slotSyllables)
  const syllables = groups.flat()
  const boundaries: boolean[] = []

  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
    const group = groups[groupIndex]!

    for (let syllableIndex = 0; syllableIndex < group.length; syllableIndex++) {
      const isLastOfGroup = syllableIndex === group.length - 1
      boundaries.push(isLastOfGroup && groupIndex < groups.length - 1)
    }
  }

  return {
    text,
    pinyin: applyToneSandhi(syllables, boundaries).join(' '),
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
