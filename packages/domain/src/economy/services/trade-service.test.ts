import type { CustomerData } from '@dao-of-ink/data'
import { allCharacters, customers, getChapterSteps, merchantOffers } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { createCraftedAmulet, getSpellFormulaById, validateAmuletSentence } from '../../grammar/services/grammar-service'
import { AMULET_MARGIN_MULTIPLIER } from '../../grammar/value-objects/amulet-values'
import { consumeCharacters, creditCharacters } from '../../inventory/inventory-service'
import { campaignCompletionId } from './campaign-service'
import { customerRequestKey } from './customer-rotation'
import {
  evaluateCustomerAmuletOffer,
  evaluateCustomerDismissal,
  evaluateCustomerOffer,
  generateDailyVisitors,
  getShopRank,
  getWalkInCustomerBlockers,
  initialShopTraffic,
  isCharacterMerchantDay,
  listMerchantOffers,
  updateShopTraffic,
} from './trade-service'

describe('Shop TradeService', () => {
  it('shows the current F-modal example in the merchant offer', () => {
    const formula = getSpellFormulaById('F-modal')!
    const offer = listMerchantOffers(100, 100, {}).find(item => item.offer.id === 'M-formula-modal')?.offer

    expect(offer?.formulaId).toBe(formula.id)
    expect(offer?.title).toBe(formula.title)
    expect(offer?.subtitle).toContain(formula.exampleChinese)
  })

  it('schedules one reproducible calligrapher visit per pair of days', () => {
    const days = Array.from({ length: 60 }, (_, index) => index + 1)
    const visits = days.filter(isCharacterMerchantDay)

    expect(days.filter(isCharacterMerchantDay)).toEqual(visits)
    expect(visits).toHaveLength(30)
    expect(new Set(visits.map(day => day % 2)).size).toBe(2)

    for (const [index, day] of visits.entries())
      expect([index * 2 + 1, index * 2 + 2]).toContain(day)
  })

  it('accepts only the Sun tablet from the second tutorial encounter', () => {
    const farmer = customers.find(customer => customer.id === 'NPC-farmer-day2-sun')!
    const water = allCharacters.find(character => character.id === 'R-shui')!
    const sun = allCharacters.find(character => character.id === 'R-ri')!

    expect(evaluateCustomerOffer(farmer, water).accepted).toBe(false)
    expect(evaluateCustomerOffer(farmer, sun).accepted).toBe(true)
  })

  it('funds the required tutorial purchases from the two farmer sales', () => {
    const waterSale = customers.find(customer => customer.id === 'NPC-farmer-day1')!
    const sunSale = customers.find(customer => customer.id === 'NPC-farmer-day2-sun')!
    const water = allCharacters.find(character => character.id === 'R-shui')!
    const sun = allCharacters.find(character => character.id === 'R-ri')!
    const lessonPrice = 2
    const scrollPrice = merchantOffers.find(offer => offer.id === 'M-scroll-ming')!.priceCopper
    const stencilPrice = merchantOffers.find(offer => offer.id === 'M-formula-svo')!.priceCopper
    const dayOneCopper = evaluateCustomerOffer(waterSale, water).copperReward
    const dayTwoCopper = evaluateCustomerOffer(sunSale, sun).copperReward

    expect(dayOneCopper).toBeGreaterThanOrEqual(lessonPrice)
    expect(dayOneCopper + dayTwoCopper).toBeGreaterThanOrEqual(3 * lessonPrice + scrollPrice + stencilPrice)
  })

  it('charges a reputation penalty for a wrong sign on the first day', () => {
    const farmer = customers.find(c => c.id === 'NPC-farmer-day1')!
    const fire = allCharacters.find(c => c.id === 'R-huo')!

    expect(evaluateCustomerOffer(farmer, fire)).toMatchObject({
      verdict: 'rejected',
      accepted: false,
      copperReward: 0,
      reputationReward: -1,
    })
  })

  it('evaluates exact, preferred bonus, creative semantic, and rejected customer offers', () => {
    const blacksmith = customers.find(c => c.id === 'NPC-blacksmith-01')!
    const huo = allCharacters.find(c => c.id === 'R-huo')!
    const fen = allCharacters.find(c => c.id === 'C-fen')!
    const shui = allCharacters.find(c => c.id === 'R-shui')!

    const exact = evaluateCustomerOffer(blacksmith, huo)
    expect(exact.accepted).toBe(true)
    expect(exact.verdict).toBe('accepted')
    expect(exact.copperReward).toBe(blacksmith.reward.copper)

    const preferred = evaluateCustomerOffer(blacksmith, fen)
    expect(preferred.accepted).toBe(true)
    expect(preferred.verdict).toBe('perfect')
    expect(preferred.copperReward).toBeGreaterThan(blacksmith.reward.copper)
    expect(preferred.reputationReward).toBeGreaterThan(blacksmith.reward.reputation)

    const rejected = evaluateCustomerOffer(blacksmith, shui)
    expect(rejected.accepted).toBe(false)
    expect(rejected.verdict).toBe('rejected')
    expect(rejected.copperReward).toBe(0)
    expect(rejected.reputationReward).toBe(-1)

    // Semantic match: Крестьянин Ли (water/protection) получает 士 (protection) как творческое решение
    const farmer = customers.find(c => c.id === 'NPC-farmer-01')!
    const shi = allCharacters.find(c => c.id === 'R-shi')!
    const creative = evaluateCustomerOffer(farmer, shi)
    expect(creative.accepted).toBe(true)
    expect(creative.verdict).toBe('creative')
    expect(creative.copperReward).toBeLessThan(farmer.reward.copper)
    expect(creative.copperReward).toBeGreaterThan(0)
  })

  it('starts the shop with a single water request and keeps the second day calm', () => {
    expect(generateDailyVisitors(0, 0)).toEqual([])

    const day1 = generateDailyVisitors(1, 0)
    expect(day1.map(v => v.type === 'customer' ? v.customer.id : v.merchant.id)).toEqual(['NPC-farmer-day1'])

    const first = day1[0]!
    const day1Customer = first.type === 'customer' ? first.customer : null
    expect(day1Customer).not.toBeNull()

    const shui = allCharacters.find(c => c.id === 'R-shui')!
    const mu = allCharacters.find(c => c.id === 'R-mu')!
    expect(evaluateCustomerOffer(day1Customer!, shui).accepted).toBe(true)
    expect(evaluateCustomerOffer(day1Customer!, mu).accepted).toBe(false)

    const day2 = generateDailyVisitors(2, 6)
    expect(day2.filter(v => v.type === 'customer').map(v => v.customer.id)).toEqual(['NPC-farmer-01'])
    expect(day2.some(v => v.type === 'merchant')).toBe(false)
  })

  it('rotates the first chapter across the signs from the tutorial while Li is still waiting', () => {
    const unlocked = ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-ni', 'R-mai']
    const knownIds = new Set(unlocked)
    const queueForDay = (day: number) => generateDailyVisitors(
      day,
      10,
      customers,
      merchantOffers,
      [],
      ['scroll-ming'],
      ['F-svo'],
      ['story:NPC-farmer-day2-sun:2'],
      unlocked,
      { chapter: 1 },
    ).flatMap(visit => visit.type === 'customer' ? [visit.customer] : [])

    const shifts = Array.from({ length: 8 }, (_, i) => queueForDay(i + 3))

    for (const [index, shift] of shifts.entries()) {
      expect(shift).toHaveLength(5)
      expect(shift[0]?.kind).toBe('regular')
      expect(shift[1]?.id).toBe('NPC-road-01-1')
      expect(new Set(shift.map(customer => customerRequestKey(customer, knownIds))).size).toBe(shift.length)
      expect(queueForDay(index + 3)).toEqual(shift)
    }

    const regulars = shifts.flat().filter(customer => customer.kind === 'regular')
    const requested = new Set(regulars.flatMap(customer => customer.acceptedItemIds))

    expect([...knownIds].filter(id => id !== 'R-shui').every(id => requested.has(id))).toBeTrue()
    expect(new Set(regulars.map(customer => customer.name)).size).toBeGreaterThan(10)
  })

  it('brings new tablet and amulet requests into the rotation across the campaign', () => {
    for (let chapter = 1; chapter <= 9; chapter++) {
      const steps = Array.from({ length: chapter + 1 }, (_, i) => getChapterSteps(i)).flat()
      const knownIds = steps.flatMap(step => step.newCharacters)
      const formulas = ['F-svo', ...steps.flatMap(step => step.grants?.formula ?? [])]
      const availability = { unlockedCharacterIds: knownIds, ownedFormulaIds: formulas }
      const sampled: CustomerData[] = []

      for (let day = 12; day < 20; day++) {
        const queue = generateDailyVisitors(
          day,
          0,
          customers,
          merchantOffers,
          [],
          [],
          formulas,
          [],
          knownIds,
          { chapter },
          3,
          true,
        )

        sampled.push(...queue.flatMap(visit => visit.type === 'customer' && !visit.customer.campaign ? [visit.customer] : []))
      }

      expect(sampled.some(customer => customer.minChapter === chapter && customer.requestKind === 'character'), `chapter ${chapter}`).toBeTrue()
      expect(sampled.some(customer => customer.minChapter === chapter && customer.requestKind === 'amulet'), `chapter ${chapter}`).toBeTrue()

      for (const customer of sampled) {
        expect(getWalkInCustomerBlockers(
          customer,
          0,
          availability,
          chapter,
        )).toEqual({ reputation: false, request: false })
      }
    }
  })

  it('keeps the daily queue within the chapter budget and brings the monk on the lesson day', () => {
    const unlocked = ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-wo', 'R-ni']
    const day3 = generateDailyVisitors(
      3,
      40,
      customers,
      merchantOffers,
      [],
      [],
      [],
      [],
      unlocked,
    )

    expect(day3.some(v => v.type === 'merchant')).toBe(false)
    expect(day3.filter(v => v.type === 'customer')).toHaveLength(2)
    expect(day3.some(v => v.type === 'customer' && v.customer.kind === 'special')).toBe(false)

    const visitorId = (v: typeof day3[number]) => v.type === 'customer' ? v.customer.id : v.merchant.id
    const day6 = generateDailyVisitors(
      6,
      40,
      customers,
      merchantOffers,
      [],
      [],
      [],
      [],
      unlocked,
    )

    expect(day6.map(visitorId)).toEqual(generateDailyVisitors(
      6,
      40,
      customers,
      merchantOffers,
      [],
      [],
      [],
      [],
      unlocked,
    ).map(visitorId))
    expect(day6.some(v => v.type === 'merchant')).toBe(true)
    expect(new Set(day6.map(visitorId)).size).toBe(day6.length)
  })

  it('changes shop traffic one guest at a time after two shifts with matching majorities', () => {
    let traffic = initialShopTraffic

    for (const target of [3, 4, 5, 6]) {
      expect(traffic.customerTarget).toBe(target)
      traffic = updateShopTraffic(
        traffic,
        target,
        target,
        0,
      )
      expect(traffic.customerTarget).toBe(target)
      traffic = updateShopTraffic(
        traffic,
        target,
        target,
        0,
      )
    }

    expect(traffic.customerTarget).toBe(6)

    for (const target of [6, 5, 4, 3]) {
      expect(traffic.customerTarget).toBe(target)
      traffic = updateShopTraffic(
        traffic,
        target,
        0,
        target,
      )
      expect(traffic.customerTarget).toBe(target)
      traffic = updateShopTraffic(
        traffic,
        target,
        0,
        target,
      )
    }

    expect(traffic).toEqual(initialShopTraffic)
  })

  it('treats a shift closed before most guests were served or dismissed as neutral', () => {
    const strongShift = updateShopTraffic(
      initialShopTraffic,
      3,
      2,
      0,
    )
    expect(strongShift.trend).toBe(1)
    expect(updateShopTraffic(
      strongShift,
      3,
      1,
      0,
    )).toEqual(initialShopTraffic)
    expect(updateShopTraffic(
      strongShift,
      3,
      0,
      0,
    )).toEqual(initialShopTraffic)
    expect(updateShopTraffic(
      strongShift,
      3,
      0,
      2,
    )).toEqual({ customerTarget: 3, trend: -1 })
  })

  it('fills busier shifts with regulars while keeping story and merchant visits', () => {
    const queueAt = (target: number) => generateDailyVisitors(
      6,
      100,
      customers,
      merchantOffers,
      [],
      [],
      [],
      [],
      allCharacters.map(character => character.id),
      { chapter: 1 },
      target,
    )
    const quiet = queueAt(3)
    const busy = queueAt(6)
    const fixedVisits = (queue: typeof quiet) => queue.filter(visit => visit.type === 'merchant' || visit.customer.kind !== 'regular')

    expect(quiet.filter(visit => visit.type === 'customer')).toHaveLength(5)
    expect(busy.filter(visit => visit.type === 'customer')).toHaveLength(7)
    expect(fixedVisits(quiet).some(visit => visit.type === 'merchant')).toBeTrue()
    expect(fixedVisits(quiet).some(visit => visit.type === 'customer' && visit.customer.campaign)).toBeTrue()
    expect(fixedVisits(busy)).toEqual(fixedVisits(quiet))
  })

  it('computes shop reputation rank progression accurately', () => {
    const novice = getShopRank(0)
    expect(novice.level).toBe(1)
    expect(novice.nextThreshold).toBe(20)
    expect(novice.progress).toBe(0)

    const apprentice = getShopRank(35)
    expect(apprentice.level).toBe(2)
    expect(apprentice.progress).toBeCloseTo(0.5, 2)

    const grandmaster = getShopRank(140)
    expect(grandmaster.level).toBe(4)
    expect(grandmaster.nextThreshold).toBeNull()
    expect(grandmaster.progress).toBe(1)
  })

  it('evaluates merchant stock limits', () => {
    const offers = listMerchantOffers(
      25,
      0,
      { 'M-ink-small': 4 },
      merchantOffers,
    )
    const smallInk = offers.find(o => o.offer.id === 'M-ink-small')!
    const bundle = offers.find(o => o.offer.id === 'M-bundle-elements')!

    expect(smallInk.remainingStock).toBe(0)
    expect(smallInk.canBuy).toBe(false)
    expect(bundle.canBuy).toBe(true)

    const withOwnedScroll = listMerchantOffers(
      50,
      0,
      {},
      merchantOffers,
      ['scroll-lin'],
      [],
    )
    const linScroll = withOwnedScroll.find(o => o.offer.id === 'M-scroll-lin')!
    const jiScroll = withOwnedScroll.find(o => o.offer.id === 'M-scroll-ji')!

    expect(linScroll.isOwned).toBe(true)
    expect(linScroll.remainingStock).toBe(0)
    expect(linScroll.canBuy).toBe(false)
    expect(jiScroll.isOwned).toBe(false)
    expect(jiScroll.canBuy).toBe(true)
  })

  it('opens the merchant selection by chapter and does not sell early mystery scrolls', () => {
    const visitors = generateDailyVisitors(
      6,
      0,
      customers,
      merchantOffers,
    )
    const merchant = visitors.find(v => v.type === 'merchant')

    expect(merchant).toBeDefined()

    if (merchant?.type === 'merchant') {
      expect(merchant.merchant.offerIds).toContain('M-formula-question')
      const scrollOffers = merchantOffers.filter(offer => merchant.merchant.offerIds.includes(offer.id) && offer.kind === 'scroll')
      expect(scrollOffers).toHaveLength(0)
    }

    // Витрина первой главы не содержит наборов с новыми знаками вне ростера.
    const chapterOneOffers = merchantOffers.filter(offer => offer.chapter <= 1)
    expect(chapterOneOffers.every(offer => offer.kind === 'ink'
      || offer.kind === 'ink-capacity'
      || offer.kind === 'formula'
      || (offer.items ?? []).every(item => ['R-shui', 'R-cha'].includes(item.characterId)))).toBe(true)
  })

  it('offers post-campaign formulas only after the final progression chapter', () => {
    const knownFormulas = merchantOffers.filter(offer => offer.kind === 'formula' && offer.chapter < 10).map(offer => offer.formulaId!)
    const postCampaignOffers = merchantOffers.filter(offer => offer.kind === 'formula' && offer.chapter === 10)
    const completions = customers.flatMap(customer => customer.campaign
      ? [campaignCompletionId(customer.id, customer.campaign.minDay)]
      : [])
    const offeredInChapter = (chapter: number) => new Set(Array.from({ length: 60 }, (_, offset) =>
      generateDailyVisitors(
        100 + offset,
        999,
        customers,
        merchantOffers,
        [],
        [],
        knownFormulas,
        completions,
        [],
        { chapter },
      )).flatMap(queue => queue.flatMap(visitor => visitor.type === 'merchant' ? visitor.merchant.offerIds : [])))

    expect(postCampaignOffers.length).toBeGreaterThanOrEqual(16)

    const before = offeredInChapter(9)
    const after = offeredInChapter(10)

    for (const offer of postCampaignOffers) {
      expect(before.has(offer.id), offer.id).toBe(false)
      expect(after.has(offer.id), offer.id).toBe(true)
    }
  })

  it('sells larger bottles and blocks refills when the bottle is full', () => {
    const full = listMerchantOffers(
      100,
      10,
      {},
      merchantOffers,
      [],
      [],
      [],
      60,
      60,
    )
    const upgraded = listMerchantOffers(
      100,
      10,
      {},
      merchantOffers,
      [],
      [],
      [],
      120,
      60,
    )

    expect(full.find(item => item.offer.id === 'M-ink-small')?.canBuy).toBe(false)
    expect(full.find(item => item.offer.id === 'M-ink-bottle')?.canBuy).toBe(true)
    expect(upgraded.find(item => item.offer.id === 'M-ink-small')?.canBuy).toBe(true)
    expect(upgraded.find(item => item.offer.id === 'M-ink-bottle')?.isOwned).toBe(true)
    expect(upgraded.find(item => item.offer.id === 'M-ink-bottle-large')?.canBuy).toBe(true)
  })

  it('atomically consumes and credits inventory stocks', () => {
    const base = { 'R-mu': 2, 'R-huo': 1 }
    const consumed = consumeCharacters(base, ['R-mu', 'R-mu', 'R-huo'])
    expect(consumed).toEqual({ 'R-mu': 0, 'R-huo': 0 })
    expect(consumeCharacters(base, ['R-mu', 'R-mu', 'R-mu'])).toBeNull()

    const credited = creditCharacters(base, [{ characterId: 'R-tu', quantity: 2 }, { characterId: 'R-mu', quantity: 1 }])
    expect(credited).toEqual({ 'R-mu': 3, 'R-huo': 1, 'R-tu': 2 })
  })

  it('evaluates amulet orders with ×2 reward bonus when crafted without a stencil and tracks owned formulas', () => {
    const teaMaster = customers.find(c => c.id === 'NPC-amulet-tea')!
    const withStencilValidation = validateAmuletSentence(['R-wo', 'R-ai', 'R-cha'], 'F-svo', allCharacters)
    const freehandValidation = validateAmuletSentence(['R-wo', 'R-ai', 'R-cha'], null, allCharacters)

    const stencilAmulet = createCraftedAmulet(
      withStencilValidation,
      ['R-wo', 'R-ai', 'R-cha'],
      1,
      'AMU-1',
    )!
    const freehandAmulet = createCraftedAmulet(
      freehandValidation,
      ['R-wo', 'R-ai', 'R-cha'],
      1,
      'AMU-2',
    )!

    const normalEval = evaluateCustomerAmuletOffer(teaMaster, stencilAmulet)
    expect(normalEval.accepted).toBe(true)
    expect(normalEval.copperReward).toBe(Math.round(teaMaster.reward.copper * AMULET_MARGIN_MULTIPLIER))

    const masteryEval = evaluateCustomerAmuletOffer(teaMaster, freehandAmulet)
    expect(masteryEval.accepted).toBe(true)
    expect(masteryEval.verdict).toBe('perfect')
    expect(masteryEval.copperReward).toBe(Math.round(teaMaster.reward.copper * AMULET_MARGIN_MULTIPLIER * 2))

    const offers = listMerchantOffers(
      100,
      10,
      {},
      merchantOffers,
      [],
      [],
      ['F-svo'],
    )
    expect(offers.find(o => o.offer.id === 'M-formula-svo')?.isOwned).toBe(true)
    expect(offers.find(o => o.offer.id === 'M-formula-negation')?.canBuy).toBe(true)
  })

  it('accepts semantic phrase orders only with the requested topic', () => {
    const home = customers.find(c => c.id === 'NPC-phrase-home')!
    const road = customers.find(c => c.id === 'NPC-phrase-road')!

    const homePhrase = createCraftedAmulet(
      validateAmuletSentence(['R-wo', 'R-ai', 'R-jia'], 'F-svo', allCharacters),
      ['R-wo', 'R-ai', 'R-jia'],
      2,
      'AMU-home',
    )!
    const bookPhrase = createCraftedAmulet(
      validateAmuletSentence(['R-wo', 'R-ai', 'R-shu'], 'F-svo', allCharacters),
      ['R-wo', 'R-ai', 'R-shu'],
      2,
      'AMU-book',
    )!
    const roadPhrase = createCraftedAmulet(
      validateAmuletSentence(['R-shan', 'C-hn-4', 'C-go-5'], 'F-degree', allCharacters),
      ['R-shan', 'C-hn-4', 'C-go-5'],
      2,
      'AMU-road',
    )!
    const bookDegree = createCraftedAmulet(
      validateAmuletSentence(['R-shu', 'C-hn-4', 'C-gu-9'], 'F-degree', allCharacters),
      ['R-shu', 'C-hn-4', 'C-gu-9'],
      2,
      'AMU-book-degree',
    )!

    expect(home.phraseRequest?.label).toBe('о доме')
    expect(evaluateCustomerAmuletOffer(home, homePhrase).accepted).toBe(true)
    expect(evaluateCustomerAmuletOffer(home, bookPhrase).accepted).toBe(false)
    expect(evaluateCustomerAmuletOffer(road, roadPhrase).accepted).toBe(true)
    expect(evaluateCustomerAmuletOffer(road, bookDegree).accepted).toBe(false)
  })

  it('shows a semantic order for alternative valid words and rejects an invalid saved amulet', () => {
    const home = customers.find(c => c.id === 'NPC-phrase-home')!
    const tea = customers.find(c => c.phraseRequest?.label === 'о чае')!
    const ownedFormulaIds = ['F-svo']
    const place = ['R-wo', 'R-ai', 'R-shan']
    const invalidTea = ['R-shui', 'R-he', 'R-cha']
    const invalid = {
      ...createCraftedAmulet(
        validateAmuletSentence(place, 'F-svo'),
        place,
        2,
        'AMU-home',
      )!,
      text: '水喝茶',
      characterIds: invalidTea,
    }

    expect(getWalkInCustomerBlockers(home, 100, { ownedFormulaIds, unlockedCharacterIds: place }).request).toBe(false)
    expect(getWalkInCustomerBlockers(home, 100, { ownedFormulaIds, unlockedCharacterIds: ['R-jia'] }).request).toBe(true)
    expect(getWalkInCustomerBlockers(tea, 100, { ownedFormulaIds, unlockedCharacterIds: invalidTea }).request).toBe(true)
    expect(evaluateCustomerAmuletOffer(tea, invalid).accepted).toBe(false)
  })

  it('pays more for a tea amulet than selling its three tablets to regular customers', () => {
    const ids = ['R-wo', 'R-ai', 'R-cha']
    const amulet = createCraftedAmulet(
      validateAmuletSentence(ids, 'F-svo'),
      ids,
      2,
      'AMU-tea',
    )!
    const tea = customers.find(customer => customer.phraseRequest?.label === 'о чае')!
    const poet = customers.find(customer => customer.id === 'NPC-poet-01')!
    const forester = customers.find(customer => customer.id === 'NPC-forester-01')!
    const rawRewards = ids.map((id, index) => {
      const character = allCharacters.find(character => character.id === id)!

      return evaluateCustomerOffer(index < 2 ? poet : forester, character).copperReward
    })

    const amuletReward = evaluateCustomerAmuletOffer(tea, amulet).copperReward

    expect(rawRewards).toEqual([7, 7, 11])
    expect(amuletReward).toBe(33)
    expect(amuletReward).toBeGreaterThan(rawRewards.reduce((sum, reward) => sum + reward, 0))
  })

  it('appraises an amulet from an older save at the current copper value', () => {
    const ids = ['R-wo', 'R-ai', 'R-cha']
    const amulet = createCraftedAmulet(
      validateAmuletSentence(ids, 'F-svo'),
      ids,
      2,
      'AMU-tea',
    )!
    const forester = customers.find(customer => customer.id === 'NPC-forester-01')!
    const legacyAmulet = { ...amulet, baseValueCopper: 55 }

    const appraisal = evaluateCustomerAmuletOffer(forester, legacyAmulet)

    expect(appraisal.accepted).toBe(true)
    expect(appraisal.copperReward).toBe(amulet.baseValueCopper)
  })

  it('requires every legacy amulet request constraint before accepting an offer', () => {
    const byGlyph = new Map(allCharacters.map(character => [character.char, character.id]))
    const craft = (text: string, formulaId: string) => {
      const ids = [...text].map(glyph => byGlyph.get(glyph)!)
      const validation = validateAmuletSentence(ids, formulaId as never, allCharacters)

      expect(validation.valid, `${text} / ${formulaId}`).toBe(true)

      return createCraftedAmulet(
        validation,
        ids,
        1,
        'AMU-legacy',
      )!
    }
    const negation = customers.find(c => c.id === 'NPC-amulet-neg')!
    const time = customers.find(c => c.id === 'NPC-amulet-time')!
    const vip = customers.find(c => c.id === 'NPC-amulet-vip')!
    const wrongFormula = craft('我喝茶', 'F-svo')
    const plainAmulet = craft('我喝水', 'F-svo')
    const rightNegation = craft('我不喝茶', 'F-negation')
    const rightTime = craft('明天我喝茶', 'F-time')
    const bookAmulet = craft('我买书', 'F-svo')

    expect(evaluateCustomerAmuletOffer(negation, wrongFormula).accepted).toBe(false)
    expect(evaluateCustomerAmuletOffer(negation, wrongFormula).verdict).toBe('rejected')
    expect(evaluateCustomerAmuletOffer(negation, rightNegation).accepted).toBe(true)
    expect(evaluateCustomerAmuletOffer(time, wrongFormula).accepted).toBe(false)
    expect(evaluateCustomerAmuletOffer(time, rightTime).accepted).toBe(true)
    expect(evaluateCustomerAmuletOffer(vip, plainAmulet).accepted).toBe(false)
    expect(evaluateCustomerAmuletOffer(vip, plainAmulet).verdict).toBe('rejected')
    expect(evaluateCustomerAmuletOffer(vip, bookAmulet).accepted).toBe(true)
  })

  it('never spawns amulet requests before a matching formula is unlocked', () => {
    for (let day = 1; day <= 30; day++) {
      const visitors = generateDailyVisitors(
        day,
        250,
        customers,
        merchantOffers,
        [],
        [],
        [],
      )
      const amuletVisitors = visitors.filter(v => v.type === 'customer' && v.customer.requestKind === 'amulet')
      expect(amuletVisitors).toHaveLength(0)
    }

    const withSvo = generateDailyVisitors(
      5,
      250,
      customers,
      merchantOffers,
      [],
      [],
      ['F-svo'],
    )
    const amuletGuests = withSvo.filter(v => v.type === 'customer' && v.customer.requestKind === 'amulet')
    expect(amuletGuests.every(v => v.type === 'customer' && (!v.customer.requiredFormulaId || v.customer.requiredFormulaId === 'F-svo'))).toBeTrue()
  })

  it('penalizes customer dismissal and escalates within the same day', () => {
    const regular = customers.find(c => c.kind === 'regular')!
    const special = customers.find(c => c.kind === 'special')!

    expect(evaluateCustomerDismissal(regular, 0).reputationDelta).toBe(-2)
    expect(evaluateCustomerDismissal(regular, 1).reputationDelta).toBe(-3)
    expect(evaluateCustomerDismissal(regular, 5).reputationDelta).toBe(-5)
    expect(evaluateCustomerDismissal(special, 0).reputationDelta).toBe(-3)
    expect(evaluateCustomerDismissal(special, 2).reputationDelta).toBe(-5)
  })
})
