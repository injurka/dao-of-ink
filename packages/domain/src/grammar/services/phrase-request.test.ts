import type { SpellFormulaId } from '../entities/amulet'
import { allCharacters, customers } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { canCustomerSpawn } from '../../book/services/chapter-pacing'
import { evaluateCustomerAmuletOffer } from '../../economy/services/trade-service'
import { createCraftedAmulet, getSpellFormulaById, validateAmuletSentence } from './grammar-service'
import { evaluateFormula } from './parser'
import { canBuildRequestedPhrase, matchesPhraseRequest } from './phrase-request'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const allIds = allCharacters.map(character => character.id)

function cells(text: string) {
  return [...text].map((glyph) => {
    const character = byGlyph.get(glyph)

    if (!character)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return character
  })
}

function ids(text: string): string[] {
  return cells(text).map(character => character.id)
}

function parse(text: string, formulaId: SpellFormulaId) {
  return evaluateFormula(cells(text), getSpellFormulaById(formulaId)!)
}

function craft(text: string, formulaId: SpellFormulaId) {
  const characterIds = ids(text)
  const validation = validateAmuletSentence(characterIds, formulaId, allCharacters)

  expect(validation.valid, `${formulaId}: ${text}`).toBe(true)

  return createCraftedAmulet(
    validation,
    characterIds,
    1,
    `AMU-${text}`,
  )!
}

describe('Semantic phrase requests (S02)', () => {
  it('builds at least one phrase for every semantic order from real catalog signs', () => {
    const orders = customers.filter(customer => customer.phraseRequest)

    expect(orders.length).toBeGreaterThanOrEqual(315)

    for (const customer of orders) {
      const formula = getSpellFormulaById(customer.requiredFormulaId ?? '')

      expect(formula, customer.id).toBeDefined()
      expect(canBuildRequestedPhrase(customer.phraseRequest!, formula!, allIds), customer.id).toBe(true)

      // Тематические заказы несут знаки проверенного примера, а не точную строку.
      if (customer.id.startsWith('NPC-theme-'))
        expect(canBuildRequestedPhrase(customer.phraseRequest!, formula!, customer.requiredCharacterIds!), customer.id).toBe(true)
    }
  })

  it('evaluates roles and topics instead of length or formula alone', () => {
    const tea = customers.find(customer => customer.id === 'NPC-theme-tea-svo-tea')!
    const water = customers.find(customer => customer.id === 'NPC-theme-ferryman-svo-water')!
    const teaPhrase = parse('我喝茶', 'F-svo')
    const waterPhrase = parse('我喝水', 'F-svo')

    expect(teaPhrase.valid).toBe(true)
    expect(waterPhrase.valid).toBe(true)
    expect(matchesPhraseRequest(tea.phraseRequest!, teaPhrase)).toBe(true)
    expect(matchesPhraseRequest(water.phraseRequest!, waterPhrase)).toBe(true)

    // Та же длина и та же формула, но другой смысл — отказ.
    expect(matchesPhraseRequest(tea.phraseRequest!, waterPhrase)).toBe(false)
    expect(matchesPhraseRequest(water.phraseRequest!, teaPhrase)).toBe(false)

    // Тот же смысловой класс, но не в той роли — отказ.
    expect(matchesPhraseRequest({ label: 'tea as agent', sem: ['tea'], roles: ['agent'] }, teaPhrase)).toBe(false)
    expect(matchesPhraseRequest({ label: 'person as patient', sem: ['person'], roles: ['patient'] }, teaPhrase)).toBe(false)
  })

  it('uses word semantics for compound words, synonyms and unusual fillers', () => {
    const longTea = customers.find(customer => customer.id === 'NPC-theme-tea-svo-long-object-tea')!
    const longLiquid = customers.find(customer => customer.id === 'NPC-theme-tea-svo-long-object-liquid-practice-patient')!
    const redTea = parse('我喝红茶', 'F-svo-long-object')
    const teaWater = parse('我喝茶水', 'F-svo-long-object')
    const coffee = parse('我喝咖啡', 'F-svo-long-object')

    expect(redTea.valid && teaWater.valid && coffee.valid).toBe(true)

    // Синонимичные напитки с классом tea проходят заказ о чае.
    expect(matchesPhraseRequest(longTea.phraseRequest!, redTea)).toBe(true)
    expect(matchesPhraseRequest(longTea.phraseRequest!, teaWater)).toBe(true)

    // 茶水 — это слово с классом tea, а не «вода» из-за иероглифа 水.
    expect(matchesPhraseRequest({ label: 'water', sem: ['water'], roles: ['patient'] }, teaWater)).toBe(false)

    // Необычное слово 咖啡 — жидкость, но не чай: подходит заказу о напитке и не подходит о чае.
    expect(matchesPhraseRequest(longTea.phraseRequest!, coffee)).toBe(false)
    expect(matchesPhraseRequest(longLiquid.phraseRequest!, coffee)).toBe(true)
    expect(canBuildRequestedPhrase(longTea.phraseRequest!, getSpellFormulaById('F-svo-long-object')!, ids('我喝咖啡'))).toBe(false)
    expect(canBuildRequestedPhrase(longLiquid.phraseRequest!, getSpellFormulaById('F-svo-long-object')!, ids('我喝咖啡'))).toBe(true)
  })

  it('does not count fixed grammatical markers as requested semantic words', () => {
    const conditional = parse('如果下雨我就不去', 'F-conditional')
    const cause = parse('因为下雨所以我不去', 'F-cause')

    expect(conditional.valid).toBe(true)
    expect(cause.valid).toBe(true)

    // 果 в 如果 — не фрукт, 所 в 所以 — не место.
    expect(matchesPhraseRequest({ label: 'fruit', sem: ['fruit'] }, conditional)).toBe(false)
    expect(matchesPhraseRequest({ label: 'fruit', sem: ['fruit'], roles: [] }, conditional)).toBe(false)
    expect(matchesPhraseRequest({ label: 'place', sem: ['place'] }, cause)).toBe(false)
    expect(canBuildRequestedPhrase({ label: 'fruit', sem: ['fruit'] }, getSpellFormulaById('F-conditional')!, allIds)).toBe(false)
    expect(canBuildRequestedPhrase({ label: 'place', sem: ['place'] }, getSpellFormulaById('F-cause')!, allIds)).toBe(false)
  })

  it('does not widen history, cinema and music topics to all things, visuals or art', () => {
    const history = customers.find(customer => customer.id === 'NPC-theme-teacher-interest-thing-practice-object')!
    const cinema = customers.find(customer => customer.id === 'NPC-theme-painter-interest-visual-practice-object')!
    const music = customers.find(customer => customer.id === 'NPC-theme-musician-interest-art-practice-object')!

    expect(history.phraseRequest?.sem).toEqual(['history'])
    expect(cinema.phraseRequest?.sem).toEqual(['cinema'])
    expect(music.phraseRequest?.sem).toEqual(['music'])

    const historyPhrase = parse('我对历史感兴趣', 'F-interest')
    const bookPhrase = parse('我对书感兴趣', 'F-interest')
    const cinemaPhrase = parse('我对电影感兴趣', 'F-interest')
    const flowerPhrase = parse('我对花感兴趣', 'F-interest')
    const musicPhrase = parse('我对音乐感兴趣', 'F-interest')
    const songPhrase = parse('我对歌感兴趣', 'F-interest')
    const paintingPhrase = parse('我对画感兴趣', 'F-interest')

    expect(historyPhrase.valid && bookPhrase.valid && cinemaPhrase.valid && flowerPhrase.valid && musicPhrase.valid && songPhrase.valid && paintingPhrase.valid).toBe(true)

    expect(matchesPhraseRequest(history.phraseRequest!, historyPhrase)).toBe(true)
    expect(matchesPhraseRequest(history.phraseRequest!, bookPhrase)).toBe(false)
    expect(matchesPhraseRequest(cinema.phraseRequest!, cinemaPhrase)).toBe(true)
    expect(matchesPhraseRequest(cinema.phraseRequest!, flowerPhrase)).toBe(false)
    expect(matchesPhraseRequest(music.phraseRequest!, musicPhrase)).toBe(true)
    expect(matchesPhraseRequest(music.phraseRequest!, songPhrase)).toBe(true)
    expect(matchesPhraseRequest(music.phraseRequest!, paintingPhrase)).toBe(false)
  })

  it('treats an empty role list as any phrase role and honours minWords', () => {
    const teaPhrase = parse('我喝茶', 'F-svo')
    const twoPeople = parse('我爱你', 'F-svo')

    expect(matchesPhraseRequest({ label: 'tea any role', sem: ['tea'], roles: [] }, teaPhrase)).toBe(true)
    expect(canBuildRequestedPhrase({ label: 'tea any role', sem: ['tea'], roles: [] }, getSpellFormulaById('F-svo')!, allIds)).toBe(true)

    const twoPersons = { label: 'two persons', sem: ['person'], roles: ['agent', 'patient'], minWords: 2 }

    expect(twoPeople.valid).toBe(true)
    expect(matchesPhraseRequest(twoPersons, twoPeople)).toBe(true)
    expect(matchesPhraseRequest(twoPersons, teaPhrase)).toBe(false)
    expect(canBuildRequestedPhrase(twoPersons, getSpellFormulaById('F-svo')!, allIds)).toBe(true)
    expect(canBuildRequestedPhrase({ ...twoPersons, minWords: 3 }, getSpellFormulaById('F-svo')!, allIds)).toBe(false)
  })

  it('hides semantic orders while their formula is unlearned or their signs are unavailable', () => {
    const tea = customers.find(customer => customer.id === 'NPC-theme-tea-svo-tea')!

    expect(canCustomerSpawn(tea, { ownedFormulaIds: [], unlockedCharacterIds: allIds })).toBe(false)
    expect(canCustomerSpawn(tea, { ownedFormulaIds: ['F-question'], unlockedCharacterIds: allIds })).toBe(false)
    expect(canCustomerSpawn(tea, { ownedFormulaIds: ['F-svo'], unlockedCharacterIds: [] })).toBe(false)
    expect(canCustomerSpawn(tea, { ownedFormulaIds: ['F-svo'], unlockedCharacterIds: ids('我喝') })).toBe(false)
    expect(canCustomerSpawn(tea, { ownedFormulaIds: ['F-svo'], unlockedCharacterIds: ids('我喝茶') })).toBe(true)

    for (const customer of customers.filter(item => item.phraseRequest)) {
      expect(canCustomerSpawn(customer, {
        ownedFormulaIds: [customer.requiredFormulaId!],
        unlockedCharacterIds: customer.id.startsWith('NPC-theme-') ? customer.requiredCharacterIds! : allIds,
      }), customer.id).toBe(true)
    }
  })

  it('accepts a synonym through the full trade offer but rejects a wrong-topic filler', () => {
    const longTea = customers.find(customer => customer.id === 'NPC-theme-tea-svo-long-object-tea')!

    expect(evaluateCustomerAmuletOffer(longTea, craft('我喝茶水', 'F-svo-long-object')).accepted).toBe(true)
    expect(evaluateCustomerAmuletOffer(longTea, craft('我喝咖啡', 'F-svo-long-object')).accepted).toBe(false)
  })
})
