import { allCharacters, customers, SCRAMBLED_AMULET_TEMPLATES, constructions as SPELL_FORMULAS } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { recordCustomerMemory } from './customer-memory-service'
import {
  buildAudioGuestChallenge,
  buildHaggleChallenge,
  buildToneCheckChallenge,
  calculateSaleReward,
  enrichDailyShopQueue,
  evaluateHaggleAnswer,
  evaluateInspectionSubmission,
  evaluateToneCheckAnswer,
  generateCounterfeitInspection,
} from './shop-encounter-service'
import { generateDailyVisitors } from './trade-service'

describe('ShopEncounterService', () => {
  const regularCustomer = customers.find(c => c.id === 'NPC-farmer-01')!
  const specialCustomer = customers.find(c => c.kind === 'special')!
  const shui = allCharacters.find(c => c.id === 'R-shui')!
  const yue = allCharacters.find(c => c.id === 'R-yue')!
  const ming = allCharacters.find(c => c.id === 'C-ming')!

  it('shows the same rounded haggle and seal bonuses for the quote and the sale', () => {
    const haggle = {
      won: true,
      multiplier: 1.2,
      reputationBonus: 1,
      bonusLabel: 'Торг',
      dialogue: '',
    }
    expect(calculateSaleReward(
      28,
      2,
      null,
      null,
      null,
      false,
    )).toEqual({ copper: 28, reputation: 2, bonusLabel: null })
    expect(calculateSaleReward(
      28,
      2,
      'Амулет',
      null,
      haggle,
      true,
    )).toEqual({
      copper: 43,
      reputation: 3,
      bonusLabel: 'Амулет · Торг · Печать Мастера +25%',
    })
  })

  it('builds varied symmetric competence checks with real syllables and reveal notes on all 4 options', () => {
    const catalogPinyins = new Set(allCharacters.map(c => c.pinyin.trim().toLowerCase()))
    const observedKinds = new Set<string>()

    for (let seed = 1; seed <= 40; seed++) {
      const challenge = buildToneCheckChallenge(
        yue,
        regularCustomer,
        seed * 37,
        allCharacters,
      )
      observedKinds.add(challenge.kind)

      expect(challenge.options).toHaveLength(4)
      expect(challenge.options.some(o => o.id === challenge.correctOptionId)).toBe(true)
      // У ВСЕХ 4 вариантов должно быть непустое пояснение после ответа
      expect(challenge.options.every(o => o.revealNote.trim().length > 0)).toBe(true)

      // Бейдж либо у всех 4, либо ни у кого (полная симметрия)
      const badgeCount = challenge.options.filter(o => Boolean(o.badge)).length
      expect([0, 4]).toContain(badgeCount)

      if (challenge.kind === 'reading') {
        for (const opt of challenge.options)
          expect(catalogPinyins.has(opt.label.toLowerCase())).toBe(true)
      }
    }

    // Разнообразие: для одного и того же знака 月 выпадают разные форматы проверки
    expect(observedKinds.size).toBeGreaterThanOrEqual(3)

    const sample = buildToneCheckChallenge(
      shui,
      regularCustomer,
      42,
      allCharacters,
    )
    const win = evaluateToneCheckAnswer(
      sample,
      sample.correctOptionId,
      20,
      4,
    )
    expect(win.passed).toBe(true)
    expect(win.aborted).toBe(false)
    expect(win.copperReward).toBe(25)
    expect(win.reputationReward).toBe(5)

    const wrongOption = sample.options.find(o => o.id !== sample.correctOptionId)!
    const loseRegular = evaluateToneCheckAnswer(
      sample,
      wrongOption.id,
      20,
      4,
    )
    expect(loseRegular.passed).toBe(false)
    expect(loseRegular.aborted).toBe(false)
    expect(loseRegular.copperReward).toBe(14)

    const strictChallenge = buildToneCheckChallenge(
      shui,
      specialCustomer,
      42,
      allCharacters,
    )
    const strictWrong = strictChallenge.options.find(o => o.id !== strictChallenge.correctOptionId)!
    const loseStrict = evaluateToneCheckAnswer(
      strictChallenge,
      strictWrong.id,
      20,
      4,
    )
    expect(loseStrict.passed).toBe(false)
    expect(loseStrict.aborted).toBe(true)
    expect(loseStrict.reputationReward).toBe(-1)
  })

  it('creates an audio-only challenge with fitting persona for eligible regular customers', () => {
    const challenge = buildAudioGuestChallenge(regularCustomer, ['R-shui', 'R-ri', 'R-yue'], allCharacters)

    expect(challenge).not.toBeNull()
    expect(challenge!.spokenChar).toBe('水')
    expect(challenge!.guestName).toBe(regularCustomer.name)
    expect(challenge!.maxRepeats).toBe(2)
  })

  it('generates and evaluates both visual lookalike and scrambled amulet inspections', () => {
    const unlocked = ['R-ni', 'R-mai', 'R-shui', 'R-ri', 'R-yue', 'C-ming']

    // Чётный день отдаёт предпочтение lookalike, нечётный — scrambled-amulet
    const lookalike = generateCounterfeitInspection(6, unlocked, allCharacters)
    expect(lookalike?.mode).toBe('lookalike')

    if (lookalike?.mode === 'lookalike') {
      const ok = evaluateInspectionSubmission(lookalike, { mode: 'lookalike', chosenChar: lookalike.authenticChar })
      expect(ok.passed).toBe(true)
      expect(ok.copperReward).toBeGreaterThan(0)
      expect(ok.reputationDelta).toBeGreaterThan(0)

      const fail = evaluateInspectionSubmission(lookalike, { mode: 'lookalike', chosenChar: lookalike.fakeChar })
      expect(fail.passed).toBe(false)
      expect(fail.reputationDelta).toBeLessThan(0)
    }

    const amuletFake = generateCounterfeitInspection(
      5,
      unlocked,
      allCharacters,
      ['F-svo'],
    )
    expect(amuletFake?.mode).toBe('scrambled-amulet')

    if (amuletFake?.mode === 'scrambled-amulet') {
      const ok = evaluateInspectionSubmission(amuletFake, { mode: 'scrambled-amulet', arrangedChars: amuletFake.correctChars })
      expect(ok.passed).toBe(true)

      const fail = evaluateInspectionSubmission(amuletFake, { mode: 'scrambled-amulet', arrangedChars: amuletFake.scrambledChars })
      expect(fail.passed).toBe(false)
      expect(fail.reputationDelta).toBe(-2)
    }
  })

  it('only offers scrambled amulets for learned formulas', () => {
    const unlocked = allCharacters.map(character => character.id)
    expect(generateCounterfeitInspection(
      5,
      unlocked,
      allCharacters,
      [],
    )?.mode).not.toBe('scrambled-amulet')

    const visitor = generateCounterfeitInspection(
      5,
      unlocked,
      allCharacters,
      ['F-question'],
    )
    expect(visitor?.mode).toBe('scrambled-amulet')
    expect(SCRAMBLED_AMULET_TEMPLATES.find(template => visitor?.id.endsWith(template.id))?.formulaId).toBe('F-question')
  })

  it('gates every scrambled template by its claimed formula and treats omission as no learned formulas', () => {
    const unlocked = allCharacters.map(character => character.id)

    for (const formula of SPELL_FORMULAS) {
      const visitor = generateCounterfeitInspection(
        5,
        unlocked,
        allCharacters,
        [formula.id],
      )
      expect(visitor?.mode, formula.id).toBe('scrambled-amulet')

      if (visitor?.mode === 'scrambled-amulet') {
        const template = SCRAMBLED_AMULET_TEMPLATES.find(item => visitor.id === `inspection-amulet-day-5-${item.id}`)
        expect(template?.formulaId, formula.id).toBe(formula.id)
      }
    }

    expect(generateCounterfeitInspection(5, unlocked, allCharacters)?.mode).toBe('lookalike')
  })

  it('filters lookalike inspections by unlocked authentic glyphs with four distinct choices', () => {
    const unlocked = ['R-ri', 'R-yue', 'R-shui', 'R-ni', 'R-mai']
    const unlockedGlyphs = new Set(allCharacters.filter(character => unlocked.includes(character.id)).map(character => character.char))
    let checked = 0

    for (let day = 4; day <= 30; day += 2) {
      const visitor = generateCounterfeitInspection(
        day,
        unlocked,
        allCharacters,
        [],
      )

      if (!visitor)
        continue

      expect(visitor.mode).toBe('lookalike')

      if (visitor.mode !== 'lookalike')
        continue

      checked += 1
      expect(unlockedGlyphs.has(visitor.authenticChar)).toBe(true)
      expect(visitor.presentedChars).toEqual([visitor.fakeChar])
      expect(visitor.correctionChoices).toHaveLength(4)
      expect(new Set(visitor.correctionChoices).size).toBe(4)
      expect(visitor.correctionChoices).toContain(visitor.authenticChar)
      expect(visitor.correctionChoices).toContain(visitor.fakeChar)
      expect(visitor.expectedMeaning.trim().length).toBeGreaterThan(0)
    }

    expect(checked).toBeGreaterThan(0)
  })

  it('builds diverse knowledge haggle challenges with reveal notes on every choice', () => {
    const unlocked = ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-cha', 'R-he']
    const mingKinds = new Set<string>()
    const yueKinds = new Set<string>()

    for (let seed = 1; seed <= 50; seed++) {
      const haggleMing = buildHaggleChallenge(
        ming,
        unlocked,
        seed * 29,
        allCharacters,
      )
      mingKinds.add(haggleMing.kind)
      expect(haggleMing.choices).toHaveLength(4)
      expect(haggleMing.choices.some(c => c.id === haggleMing.correctChoiceId)).toBe(true)
      expect(haggleMing.choices.every(c => c.revealNote.trim().length > 0)).toBe(true)

      const haggleYue = buildHaggleChallenge(
        yue,
        unlocked,
        seed * 41,
        allCharacters,
      )
      yueKinds.add(haggleYue.kind)
      expect(haggleYue.choices).toHaveLength(4)
      expect(haggleYue.choices.every(c => c.revealNote.trim().length > 0)).toBe(true)
    }

    expect(mingKinds.size).toBeGreaterThanOrEqual(4)
    expect(yueKinds.size).toBeGreaterThanOrEqual(3)

    const sample = buildHaggleChallenge(
      ming,
      unlocked,
      101,
      allCharacters,
    )
    const won = evaluateHaggleAnswer(sample, sample.correctChoiceId)
    expect(won.won).toBe(true)
    expect(won.multiplier).toBeGreaterThan(1)

    const wrongChoice = sample.choices.find(c => c.id !== sample.correctChoiceId)!
    const lost = evaluateHaggleAnswer(sample, wrongChoice.id)
    expect(lost.won).toBe(false)
    expect(lost.multiplier).toBeLessThan(1)
  })

  it('enriches daily queues with memory and special events without modifying tutorial queues', () => {
    const unlocked = ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-ni', 'R-mai']
    const baseTutorial = generateDailyVisitors(1, 0)
    const tutorialQueue = enrichDailyShopQueue(baseTutorial, {
      day: 1,
      isTutorial: true,
      unlockedCharacterIds: ['R-shui'],
      customerMemories: {},
    })
    expect(tutorialQueue).toHaveLength(baseTutorial.length)
    expect(tutorialQueue.every(v => v.type === 'customer' || v.type === 'merchant')).toBe(true)

    const memories = recordCustomerMemory({}, {
      customerName: 'Крестьянин Ли',
      day: 1,
      itemKind: 'tablet',
      itemText: '水',
      itemTranslation: 'вода',
    })
    const baseDay4 = generateDailyVisitors(
      4,
      20,
      customers,
      undefined,
      [],
      [],
      [],
      [],
      unlocked,
    )
    const day4Queue = enrichDailyShopQueue(baseDay4, {
      day: 4,
      isTutorial: false,
      unlockedCharacterIds: unlocked,
      customerMemories: memories,
    })

    // В 4-й день появляется экзамен каллиграфа
    expect(day4Queue.some(v => v.type === 'exam')).toBe(true)

    const baseDay3 = generateDailyVisitors(
      3,
      20,
      customers,
      undefined,
      [],
      [],
      [],
      [],
      unlocked,
    )
    const day3Queue = enrichDailyShopQueue(baseDay3, {
      day: 3,
      isTutorial: false,
      unlockedCharacterIds: unlocked,
      customerMemories: memories,
    })

    // В 3-й день появляется осмотр подделок
    expect(day3Queue.some(v => v.type === 'inspection')).toBe(true)
  })
})
