import { CUSTOMER_MEMORY_PERSONAS, customers } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import {
  getCustomerPersonaKey,
  recordCustomerMemory,
  resolveCustomerMemoryContext,
} from './customer-memory-service'

describe('CustomerMemoryService', () => {
  it('normalizes persona keys and records repeat visits', () => {
    expect(getCustomerPersonaKey('  Крестьянин Ли ')).toBe('крестьянин ли')

    let map = recordCustomerMemory({}, {
      customerName: 'Крестьянин Ли',
      day: 1,
      itemKind: 'tablet',
      itemText: '水',
      itemTranslation: 'вода',
    })
    expect(map['крестьянин ли']?.visitsServed).toBe(1)

    map = recordCustomerMemory(map, {
      customerName: 'Крестьянин Ли',
      day: 3,
      itemKind: 'amulet',
      itemText: '你喝茶吗',
      itemTranslation: 'Ты пьёшь чай?',
    })
    expect(map['крестьянин ли']?.visitsServed).toBe(2)
    expect(map['крестьянин ли']?.lastItemText).toBe('你喝茶吗')
  })

  it('only greets returning guests on a subsequent day and scales loyalty bonus', () => {
    let map = recordCustomerMemory({}, {
      customerName: 'Чайный мастер Лю',
      day: 2,
      itemKind: 'amulet',
      itemText: '你喝茶吗',
      itemTranslation: 'Ты пьёшь чай?',
    })

    // В тот же день память ещё не всплывает как «прошлый визит»
    expect(resolveCustomerMemoryContext({ name: 'Чайный мастер Лю' }, map, 2)).toBeNull()

    const returning = resolveCustomerMemoryContext({ name: 'Чайный мастер Лю' }, map, 4)
    expect(returning).not.toBeNull()
    expect(returning!.followUpLine).toContain('你喝茶吗')
    expect(returning!.followUpLine).toContain('гостья улыбнулась')
    expect(returning!.loyaltyBonusMultiplier).toBe(1.1)

    // После 3 визитов бонус растёт до +15%
    map = recordCustomerMemory(map, {
      customerName: 'Чайный мастер Лю',
      day: 4,
      itemKind: 'tablet',
      itemText: '茶',
      itemTranslation: 'чай',
    })
    map = recordCustomerMemory(map, {
      customerName: 'Чайный мастер Лю',
      day: 5,
      itemKind: 'tablet',
      itemText: '水',
      itemTranslation: 'вода',
    })

    const loyal = resolveCustomerMemoryContext({ name: 'Чайный мастер Лю' }, map, 6)
    expect(loyal?.followUpLine).toContain('Гости чайной сразу заметили твой знак')
    expect(loyal?.loyaltyBonusMultiplier).toBe(1.15)
    expect(loyal?.visitsServed).toBe(3)
  })

  it('links every memory persona to existing customers with unique keys and placeholders', () => {
    expect(CUSTOMER_MEMORY_PERSONAS).toHaveLength(35)

    const keys = new Set<string>()
    const matchNames = new Set<string>()
    const knownNames = new Set(customers.map(customer => customer.name))

    for (const persona of CUSTOMER_MEMORY_PERSONAS) {
      expect(keys.has(persona.personaKey), `${persona.personaKey}: duplicate key`).toBe(false)
      keys.add(persona.personaKey)
      expect(persona.matchNames.length, persona.personaKey).toBeGreaterThan(0)

      for (const name of persona.matchNames) {
        const normalized = name.trim().toLowerCase().replace(/\s+/g, ' ')
        expect(matchNames.has(normalized), `${name}: duplicate match name`).toBe(false)
        matchNames.add(normalized)
        expect(knownNames.has(name), `${persona.personaKey}: unknown customer ${name}`).toBe(true)
        expect(getCustomerPersonaKey(name), `${name}: wrong persona`).toBe(persona.personaKey)
      }

      expect(persona.tabletFollowUp, persona.personaKey).toContain('{item}')
      expect(persona.amuletFollowUp, persona.personaKey).toContain('{item}')
    }
  })
})
