import type { DaoDatabaseType, GameState } from './dao-database'
import { allCharacters, customers, merchantOffers, mysteryScrolls } from '@dao-of-ink/data'
import { progressionActions } from '@dao-of-ink/data/curriculum'
import { constructions } from '@dao-of-ink/data/grammar'
import { isChapterComplete, PROGRESSION_VERSION } from '@dao-of-ink/domain'
import { describe, expect, it } from 'bun:test'
import { migrateLegacyGameStateToProgression } from './dao-database'
import { createInventoryRepository } from './inventory-repository'

interface LegacyFixture {
  baselineIds: {
    characters: string[]
    formulas: string[]
    customers: string[]
    scrolls: string[]
    merchant: string[]
    story: string[]
  }
  gameState: Omit<GameState, 'id' | 'progression'>
}

const fixture = await Bun.file(new URL('./fixtures/legacy-baseline-save.json', import.meta.url)).json() as LegacyFixture

function mockDb(initial: GameState | undefined) {
  let row = initial ? structuredClone(initial) : undefined

  const db = {
    gameState: {
      get: async (id: number) => (id === 1 && row ? structuredClone(row) : undefined),
      add: async (value: GameState) => {
        row = structuredClone(value)

        return value.id ?? 1
      },
      put: async (value: GameState) => {
        row = structuredClone(value)

        return value.id ?? 1
      },
    },
  } as unknown as DaoDatabaseType

  return { db, read: () => row }
}

describe('legacy baseline save compatibility', () => {
  it('keeps every baseline ID present in the current catalogs', () => {
    const characterIds = new Set(allCharacters.map(character => character.id))
    const formulaIds = new Set<string>(constructions.map(formula => formula.id))
    const customerIds = new Set(customers.map(customer => customer.id))
    const scrollIds = new Set(mysteryScrolls.map(scroll => scroll.id))
    const merchantIds = new Set(merchantOffers.map(offer => offer.id))
    const storyIds = new Set(customers.flatMap(customer => customer.campaign ? [customer.id] : []))

    expect(fixture.baselineIds.characters.filter(id => !characterIds.has(id))).toEqual([])
    expect(fixture.baselineIds.formulas.filter(id => !formulaIds.has(id))).toEqual([])
    expect(fixture.baselineIds.customers.filter(id => !customerIds.has(id))).toEqual([])
    expect(fixture.baselineIds.scrolls.filter(id => !scrollIds.has(id))).toEqual([])
    expect(fixture.baselineIds.merchant.filter(id => !merchantIds.has(id))).toEqual([])
    expect(fixture.baselineIds.story.filter(id => !storyIds.has(id))).toEqual([])
  })

  it('migrates a legacy calendar save with its day and story facts intact', () => {
    const state: GameState = { id: 1, ...structuredClone(fixture.gameState) }

    migrateLegacyGameStateToProgression(state)

    expect(state.day).toBe(18)
    expect(state.progression?.version).toBe(PROGRESSION_VERSION)
    expect(state.progression?.completedActionIds).toContain(progressionActions.guide('book-water').id)
    expect(state.progression?.completedActionIds).toContain(progressionActions.sell('R-shui').id)
    expect(isChapterComplete(0, state.progression!)).toBe(true)
    expect(state.ownedScrollIds).toEqual(fixture.gameState.ownedScrollIds)
    expect(state.ownedFormulaIds).toEqual(fixture.gameState.ownedFormulaIds)
    expect(state.completedOrderIds).toEqual(fixture.gameState.completedOrderIds)
  })

  it('loads a legacy baseline fixture without dropping scrolls, formulas, inventory or customers', async () => {
    const { db } = mockDb({ id: 1, ...structuredClone(fixture.gameState) })
    const repository = createInventoryRepository(db)
    const loaded = await repository.loadState()

    expect(loaded.unlockedCharacters).toEqual(fixture.gameState.unlockedCharacters)
    expect(loaded.quantities).toEqual(fixture.gameState.quantities)
    expect(loaded.srsProgress).toEqual(fixture.gameState.srsProgress)
    expect(loaded.ownedScrollIds).toEqual(fixture.gameState.ownedScrollIds)
    expect(loaded.completedScrollIds).toEqual(fixture.gameState.completedScrollIds)
    expect(loaded.ownedFormulaIds).toEqual(fixture.gameState.ownedFormulaIds)
    expect(loaded.completedOrderIds).toEqual(fixture.gameState.completedOrderIds)
    expect(loaded.craftedAmulets).toEqual(fixture.gameState.craftedAmulets)
    expect(loaded.customerMemories).toEqual(fixture.gameState.customerMemories)
    expect(loaded.ink).toBe(fixture.gameState.ink)
    expect(loaded.inkCapacity).toBe(fixture.gameState.inkCapacity)
    expect(loaded.coins).toBe(fixture.gameState.coins)
    expect(loaded.reputation).toBe(fixture.gameState.reputation)
    expect(loaded.day).toBe(fixture.gameState.day)
    expect(loaded.tutorialStep).toBe('done')
    expect(loaded.completedScrollSolutions).toEqual({})
    expect(loaded.revealedScrollMapIds).toEqual(fixture.gameState.completedScrollIds)
  })

  it('keeps migrated progression when an old client saves a snapshot without it', async () => {
    const state: GameState = { id: 1, ...structuredClone(fixture.gameState) }
    migrateLegacyGameStateToProgression(state)
    const { db } = mockDb(state)
    const repository = createInventoryRepository(db)

    await repository.saveState({ ...fixture.gameState })
    const loaded = await repository.loadState()

    expect(loaded.progression).toEqual(state.progression)
  })

  it('keeps the legacy fixture as readable lint-clean JSON', async () => {
    const text = await Bun.file(new URL('./fixtures/legacy-baseline-save.json', import.meta.url)).text()

    expect(JSON.parse(text)).toEqual(fixture)
    expect(text).toBe(`${JSON.stringify(fixture, null, 2)}\n`)
  })
})
