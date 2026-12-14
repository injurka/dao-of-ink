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
      customerName: 'Чайный мастер Чжоу',
      day: 2,
      itemKind: 'amulet',
      itemText: '你喝茶吗',
      itemTranslation: 'Ты пьёшь чай?',
    })

    // В тот же день память ещё не всплывает как «прошлый визит»
    expect(resolveCustomerMemoryContext({ name: 'Чайный мастер Чжоу' }, map, 2)).toBeNull()

    const returning = resolveCustomerMemoryContext({ name: 'Чайный мастер Чжоу' }, map, 4)
    expect(returning).not.toBeNull()
    expect(returning!.followUpLine).toContain('你喝茶吗')
    expect(returning!.loyaltyBonusMultiplier).toBe(1.1)

    // После 3 визитов бонус растёт до +15%
    map = recordCustomerMemory(map, {
      customerName: 'Чайный мастер Чжоу',
      day: 4,
      itemKind: 'tablet',
      itemText: '茶',
      itemTranslation: 'чай',
    })
    map = recordCustomerMemory(map, {
      customerName: 'Чайный мастер Чжоу',
      day: 5,
      itemKind: 'tablet',
      itemText: '水',
      itemTranslation: 'вода',
    })

    const loyal = resolveCustomerMemoryContext({ name: 'Чайный мастер Чжоу' }, map, 6)
    expect(loyal?.loyaltyBonusMultiplier).toBe(1.15)
    expect(loyal?.visitsServed).toBe(3)
  })
})
