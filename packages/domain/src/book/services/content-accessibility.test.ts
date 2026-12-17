import { allCharacters, chapterRosters, customers, lexicon, practiceSentences, SCRAMBLED_AMULET_TEMPLATES } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { getSpellFormulaById } from '../../grammar/services/grammar-service'
import { canBuildRequestedPhrase } from '../../grammar/services/phrase-request'

const idsByGlyph = new Map<string, string[]>()

for (const character of allCharacters) {
  const ids = idsByGlyph.get(character.char) ?? []
  ids.push(character.id)
  idsByGlyph.set(character.char, ids)
}

function glyphUnlocked(glyph: string, unlocked: ReadonlySet<string>): boolean {
  return (idsByGlyph.get(glyph) ?? []).some(id => unlocked.has(id))
}

function textUnlocked(text: string, unlocked: ReadonlySet<string>): boolean {
  return [...text].every(glyph => glyphUnlocked(glyph, unlocked))
}

/**
 * Проверяет, что учебный контент не лежит мёртвым грузом: к концу каждой
 * главы обязательный ростер открывает новые лексемы, смысловые заказы,
 * шаблоны перепутанных амулетов и проверяемые фразы.
 */
describe('Content accessibility across the campaign', () => {
  it('grows the playable pool at the end of every chapter', () => {
    const expected = [
      {
        chapter: 1,
        chars: 10,
        lexemes: 10,
        orders: 8,
        scrambled: 8,
        practice: 2,
      },
      {
        chapter: 2,
        chars: 20,
        lexemes: 17,
        orders: 20,
        scrambled: 25,
        practice: 10,
      },
      {
        chapter: 3,
        chars: 32,
        lexemes: 30,
        orders: 30,
        scrambled: 30,
        practice: 15,
      },
      {
        chapter: 4,
        chars: 43,
        lexemes: 45,
        orders: 40,
        scrambled: 45,
        practice: 22,
      },
      {
        chapter: 5,
        chars: 52,
        lexemes: 52,
        orders: 55,
        scrambled: 58,
        practice: 30,
      },
      {
        chapter: 6,
        chars: 62,
        lexemes: 62,
        orders: 75,
        scrambled: 80,
        practice: 45,
      },
      {
        chapter: 7,
        chars: 70,
        lexemes: 70,
        orders: 78,
        scrambled: 95,
        practice: 55,
      },
      {
        chapter: 8,
        chars: 75,
        lexemes: 72,
        orders: 80,
        scrambled: 105,
        practice: 65,
      },
      {
        chapter: 9,
        chars: 79,
        lexemes: 75,
        orders: 85,
        scrambled: 115,
        practice: 75,
      },
    ]

    let previous: { lexemes: number, orders: number, scrambled: number, practice: number } | null = null

    for (const row of expected) {
      const unlocked = new Set(chapterRosters
        .filter(roster => roster.chapter <= row.chapter)
        .flatMap(roster => roster.lessons.flatMap(lesson => lesson.characters)))
      const unlockedIds = [...unlocked]
      const formulas = new Set(['F-svo'])

      for (const roster of chapterRosters.filter(item => item.chapter <= row.chapter)) {
        for (const lesson of roster.lessons) {
          if (lesson.formulaId)
            formulas.add(lesson.formulaId)
        }
      }

      const availableLexemes = lexicon.filter(entry => textUnlocked(entry.form, unlocked))
      const availableOrders = customers.filter((customer) => {
        if (!customer.phraseRequest || !customer.requiredFormulaId || !formulas.has(customer.requiredFormulaId))
          return false

        const formula = getSpellFormulaById(customer.requiredFormulaId)

        return Boolean(formula && canBuildRequestedPhrase(customer.phraseRequest, formula, unlockedIds))
      })
      const availableScrambled = SCRAMBLED_AMULET_TEMPLATES.filter(template =>
        (!template.formulaId || formulas.has(template.formulaId))
        && template.correctChars.every(glyph => glyphUnlocked(glyph, unlocked)))
      const availablePractice = practiceSentences.filter(sentence =>
        formulas.has(sentence.formulaId) && textUnlocked(sentence.chinese, unlocked))

      expect(unlocked.size, `глава ${row.chapter}: знаки`).toBeGreaterThanOrEqual(row.chars)
      expect(availableLexemes.length, `глава ${row.chapter}: лексемы`).toBeGreaterThanOrEqual(row.lexemes)
      expect(availableOrders.length, `глава ${row.chapter}: смысловые заказы`).toBeGreaterThanOrEqual(row.orders)
      expect(availableScrambled.length, `глава ${row.chapter}: амулеты`).toBeGreaterThanOrEqual(row.scrambled)
      expect(availablePractice.length, `глава ${row.chapter}: примеры`).toBeGreaterThanOrEqual(row.practice)

      const current = {
        lexemes: availableLexemes.length,
        orders: availableOrders.length,
        scrambled: availableScrambled.length,
        practice: availablePractice.length,
      }

      if (previous) {
        expect(current.lexemes).toBeGreaterThanOrEqual(previous.lexemes)
        expect(current.orders).toBeGreaterThanOrEqual(previous.orders)
        expect(current.scrambled).toBeGreaterThanOrEqual(previous.scrambled)
        expect(current.practice).toBeGreaterThanOrEqual(previous.practice)
      }

      previous = current
    }
  })

  it('keeps the expanded content pool well above the campaign minimums', () => {
    expect(lexicon.length).toBeGreaterThanOrEqual(1850)
    expect(customers.length).toBeGreaterThanOrEqual(700)
    expect(customers.filter(customer => customer.phraseRequest).length).toBeGreaterThanOrEqual(280)
    expect(practiceSentences.length).toBeGreaterThanOrEqual(360)
    expect(SCRAMBLED_AMULET_TEMPLATES.length).toBeGreaterThanOrEqual(380)
  })
})
