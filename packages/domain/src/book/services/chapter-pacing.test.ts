import { allCharacters, chapterRosters, customers, getChapterRoster, getLessonsUpToDay, merchantOffers, mysteryScrolls } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { campaignCompletionId } from '../../economy/services/campaign-service'
import { generateDailyVisitors } from '../../economy/services/trade-service'
import {
  canCustomerSpawn,
  chapterCharacterIds,
  chapterGate,
  scheduledCharacterIds,
  todayLessonCharacterIds,
  validateChapterRosters,
} from './chapter-pacing'
import { getStudyChapterCounts, isStudyScrollDiscovered } from './study-service'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const byId = new Map(allCharacters.map(character => [character.id, character]))

function glyphIds(text: string): string[] {
  return [...text].map(glyph => byGlyph.get(glyph)?.id ?? `missing:${glyph}`)
}

describe('Chapter pacing', () => {
  it('keeps every roster lesson inside the chapter budget and the HSK cap', () => {
    expect(validateChapterRosters()).toEqual([])

    for (const roster of chapterRosters) {
      expect(roster.lessons.length).toBeGreaterThan(0)

      for (const lesson of roster.lessons) {
        expect(lesson.characters.length).toBeLessThanOrEqual(roster.maxNewPerDay)

        for (const id of lesson.characters) {
          const character = byId.get(id)
          expect(character).toBeDefined()
          expect(character!.hskLevel === null || character!.hskLevel === 0 || character!.hskLevel <= roster.maxHskLevel).toBeTrue()
        }
      }
    }
  })

  it('opens the first chapter with one sign per day and a single composite on day four', () => {
    expect(chapterGate(1)?.visitorsPerDay).toBe(2)
    expect(todayLessonCharacterIds(1)).toEqual(['R-shui'])
    expect(todayLessonCharacterIds(4)).toEqual(['C-ming'])
    expect(scheduledCharacterIds(1)).toEqual(['R-shui'])
    expect(scheduledCharacterIds(8)).toEqual(chapterCharacterIds(1))
    expect(chapterCharacterIds(1)).toHaveLength(10)
  })

  it('keeps all 32 story scenes on roster chapter titles and ordered days', () => {
    const scenes = customers
      .filter(customer => customer.campaign)
      .sort((a, b) => a.campaign!.chapter - b.campaign!.chapter || a.campaign!.scene - b.campaign!.scene)

    expect(scenes).toHaveLength(32)

    for (const customer of scenes) {
      const scene = customer.campaign!
      const roster = getChapterRoster(scene.minDay)

      expect(roster?.chapter, customer.id).toBe(scene.chapter)
      expect(scene.chapterTitle, customer.id).toBe(roster!.title)
    }

    for (let chapter = 1; chapter <= 9; chapter++) {
      const chapterScenes = scenes.filter(customer => customer.campaign!.chapter === chapter)
      const days = chapterScenes.map(customer => customer.campaign!.minDay)

      expect(chapterScenes.map(customer => customer.campaign!.scene)).toEqual(chapterScenes.map((_, index) => index + 1))
      expect(days).toEqual([...days].sort((a, b) => a - b))
      expect(new Set(days).size).toBe(days.length)
    }
  })

  it('makes every chapter 1–4 story glyph a roster sign available before its scene', () => {
    const scenes = customers.filter(customer => customer.campaign && customer.campaign.chapter <= 4)

    expect(scenes.length).toBe(12)

    for (const customer of scenes) {
      const scene = customer.campaign!
      const roster = getChapterRoster(scene.minDay)
      expect(roster?.chapter).toBe(scene.chapter)

      const learned = getLessonsUpToDay(scene.minDay).flatMap(lesson => lesson.characters)

      for (const id of glyphIds(customer.studyLine!.target)) {
        expect(byId.get(id)).toBeDefined()
        // Знак уже открыт уроками к дню сцены (в том числе в предыдущих главах).
        expect(learned).toContain(id)
      }
    }
  })

  it('never asks a guest for a sign the player cannot have yet', () => {
    for (const customer of customers.filter(item => !item.campaign)) {
      expect(canCustomerSpawn(customer, { unlockedCharacterIds: [], ownedFormulaIds: [] })).toBeFalse()
    }

    // Как только все знаки фразы открыты, гость появляется.
    const practice = customers.find(customer => customer.id === 'NPC-practice-01')!
    const unlocked = glyphIds(practice.studyLine!.target)

    expect(canCustomerSpawn(practice, { unlockedCharacterIds: unlocked, ownedFormulaIds: ['F-question'] })).toBeTrue()
  })

  it('keeps chapter 1–2 merchant stock to restock and formulas', () => {
    const known = new Set(chapterRosters.filter(roster => roster.chapter <= 2).flatMap(roster => roster.lessons.flatMap(lesson => lesson.characters)))
    const earlyOffers = merchantOffers.filter(offer => offer.chapter <= 2)

    expect(earlyOffers.length).toBeGreaterThan(0)

    for (const offer of earlyOffers) {
      for (const item of offer.items ?? []) {
        const character = byId.get(item.characterId)
        expect(character).toBeDefined()
        expect(known.has(item.characterId)).toBeTrue()
      }
    }
  })

  it('makes chapter scroll milestones reachable instead of self-locked', () => {
    const unlocked = new Set<string>(chapterCharacterIds(1).concat(chapterCharacterIds(2)))
    const counts = getStudyChapterCounts(allCharacters, unlocked)
    const firstQuestion = mysteryScrolls.find(scroll => scroll.studyUnlock?.level === 1 && scroll.studyUnlock.opened === 12)

    expect(firstQuestion).toBeDefined()
    expect(firstQuestion!.studyUnlock!.opened).toBe(12)
    expect(isStudyScrollDiscovered(firstQuestion!, counts)).toBeTrue()
  })

  it('counts cumulative HSK milestones even when a band has no unlocked signs', () => {
    const unlocked = new Set(allCharacters.filter(character => character.hskLevel === 2).slice(0, 20).map(character => character.id))
    const counts = getStudyChapterCounts(allCharacters, unlocked)
    const hsk1 = mysteryScrolls.find(scroll => scroll.studyUnlock?.level === 1 && scroll.studyUnlock.opened === 12)!
    const hsk2 = mysteryScrolls.find(scroll => scroll.studyUnlock?.level === 2 && scroll.studyUnlock.opened === 12)!
    const hsk3 = mysteryScrolls.find(scroll => scroll.studyUnlock?.level === 3 && scroll.studyUnlock.opened === 12)!

    expect(counts.get(1)).toBe(0)
    expect(counts.get(2)).toBe(20)
    expect(counts.get(3)).toBe(20)
    expect(isStudyScrollDiscovered(hsk1, counts)).toBe(false)
    expect(isStudyScrollDiscovered(hsk2, counts)).toBe(true)
    expect(isStudyScrollDiscovered(hsk3, counts)).toBe(true)
    expect(isStudyScrollDiscovered(hsk1, new Map([[2, 20]]))).toBe(false)
  })

  it('lists every chapter sign exactly once across the roster', () => {
    const ids = chapterRosters.flatMap(roster => roster.lessons.flatMap(lesson => lesson.characters))
    const unique = new Set(ids)

    expect(unique.size).toBe(ids.length)
    expect(unique.size).toBe(87)
  })

  it('plays all nine chapters day by day without a single unplayable guest', () => {
    let unlocked: string[] = []
    const formulas: string[] = []
    const completions: string[] = []

    for (let day = 1; day <= 70; day++) {
      const lesson = getChapterRoster(day)?.lessons.find(item => item.day === day)
      const before = unlocked.length

      unlocked = [...new Set([...unlocked, ...scheduledCharacterIds(day)])]
      expect(unlocked.length - before).toBeLessThanOrEqual(chapterGate(day)!.maxNewPerDay)

      if (lesson?.formulaId)
        formulas.push(lesson.formulaId)

      const queue = generateDailyVisitors(
        day,
        200,
        customers,
        merchantOffers,
        [],
        [],
        formulas,
        completions,
        unlocked,
      )

      expect(queue.length).toBeGreaterThan(0)

      for (const visitor of queue) {
        if (visitor.type !== 'customer')
          continue

        const customer = visitor.customer
        let playable: boolean

        if (customer.studyLine) {
          const ids = glyphIds(customer.studyLine.target)
          playable = customer.requestKind === 'amulet'
            ? ids.every(id => unlocked.includes(id)) && (!customer.requiredFormulaId || formulas.includes(customer.requiredFormulaId))
            : unlocked.includes(ids[0]!)
        }
        else if (customer.requestKind === 'amulet') {
          const required = customer.requiredCharacterIds ?? []
          playable = formulas.length > 0 && (required.length === 0 || required.some(id => unlocked.includes(id)))
        }
        else {
          playable = customer.acceptedItemIds.some(id => unlocked.includes(id))
        }

        expect({ id: customer.id, playable }).toEqual({ id: customer.id, playable: true })

        if (customer.campaign)
          completions.push(campaignCompletionId(customer.id, day))
      }
    }

    // Все девять глав: 32 сюжетные встречи, каждая доходит до прилавка.
    expect(completions).toHaveLength(32)
    expect(new Set(completions.map(id => id.split(':')[1])).size).toBe(32)
  })
})
