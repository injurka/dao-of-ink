import { lexicon, partOfSpeechLessons, partsOfSpeech } from '@dao-of-ink/data'
import { SPELL_FORMULAS } from '@dao-of-ink/domain'
import { describe, expect, it } from 'bun:test'
import { constructionLesson, partOfSpeechLesson, wordLesson } from './study-lesson'

describe('study lesson model', () => {
  it('builds a lesson with playable and reference examples for every formula', () => {
    for (const formula of SPELL_FORMULAS) {
      const lesson = constructionLesson(formula.id)

      expect(lesson, formula.id).toBeDefined()
      expect(lesson?.title, formula.id).toBe(formula.title)
      expect(lesson?.intro, formula.id).toBeTruthy()
      expect(lesson?.steps?.length, formula.id).toBeGreaterThan(0)
      expect(lesson?.examples?.length, formula.id).toBeGreaterThan(0)
    }

    expect(constructionLesson('F-time')?.examples?.some(example => example.referenceOnly)).toBe(true)
  })

  it('covers added formulas with detailed steps and examples', () => {
    for (const id of ['F-also', 'F-tai-le', 'F-choice'] as const) {
      const lesson = constructionLesson(id)

      expect(lesson, id).toBeDefined()
      expect(lesson?.steps?.length, id).toBeGreaterThan(2)
      expect(lesson?.examples?.length, id).toBeGreaterThan(1)
      expect(lesson?.sections?.[0]?.text, id).toBeTruthy()
    }
  })

  it('keeps a journal phrase as the featured example without duplicating it', () => {
    const featured = {
      chinese: '你喝茶还是咖啡',
      pinyin: 'ni3 he1 cha2 hai2 shi4 ka1 fei1',
      translation: 'Ты пьёшь чай или кофе?',
    }
    const lesson = constructionLesson('F-choice', featured)

    expect(lesson?.category).toBe('Журнал фраз')
    expect(lesson?.featured).toEqual(featured)
    expect(lesson?.examples?.some(example => example.chinese === featured.chinese)).toBe(false)
  })

  it('builds a word lesson for every lexeme and keeps its reading', () => {
    for (const word of lexicon) {
      const lesson = wordLesson(word)

      expect(lesson, word.id).toBeDefined()
      expect(lesson?.featured, word.id).toEqual({
        chinese: word.form,
        pinyin: word.pinyin,
        translation: word.gloss.lemma,
      })
    }
  })

  it('builds a part-of-speech lesson for every reference entry', () => {
    expect(Object.keys(partOfSpeechLessons).sort()).toEqual(partsOfSpeech.map(role => role.id).sort())

    for (const role of partsOfSpeech) {
      const lesson = partOfSpeechLesson(role)

      expect(lesson, role.id).toBeDefined()
      expect(lesson?.examples?.length, role.id).toBeGreaterThan(0)
      expect(lesson?.sections?.length, role.id).toBeGreaterThan(0)
    }
  })
})
