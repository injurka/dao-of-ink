import type { CustomerData } from '@dao-of-ink/data'
import { CUSTOMER_MEMORY_PERSONAS } from '@dao-of-ink/data/shop'

export interface CustomerMemoryEntry {
  personaKey: string
  customerName: string
  visitsServed: number
  lastDay: number
  lastItemKind: 'tablet' | 'amulet'
  lastItemText: string
  lastItemTranslation: string
}

export type CustomerMemoryMap = Record<string, CustomerMemoryEntry>

export interface CustomerMemoryContext {
  personaKey: string
  visitsServed: number
  lastDay: number
  lastItemKind: 'tablet' | 'amulet'
  lastItemText: string
  lastItemTranslation: string
  followUpLine: string
  loyaltyBonusMultiplier: number
  loyaltyLabel: string
}

export interface RecordCustomerMemoryInput {
  customerName: string
  day: number
  itemKind: 'tablet' | 'amulet'
  itemText: string
  itemTranslation: string
}

export function getCustomerPersonaKey(customerName: string): string {
  const normalized = customerName.trim().toLowerCase().replace(/\s+/g, ' ')

  for (const persona of CUSTOMER_MEMORY_PERSONAS) {
    if (persona.matchNames.some(name => name.toLowerCase() === normalized))
      return persona.personaKey
  }

  return normalized
}

export function recordCustomerMemory(existing: Readonly<CustomerMemoryMap>, input: RecordCustomerMemoryInput): CustomerMemoryMap {
  const personaKey = getCustomerPersonaKey(input.customerName)

  if (!personaKey)
    return { ...existing }

  const prev = existing[personaKey]

  return {
    ...existing,
    [personaKey]: {
      personaKey,
      customerName: input.customerName,
      visitsServed: (prev?.visitsServed ?? 0) + 1,
      lastDay: Math.max(1, Math.floor(input.day)),
      lastItemKind: input.itemKind,
      lastItemText: input.itemText,
      lastItemTranslation: input.itemTranslation,
    },
  }
}

function interpolateFollowUp(template: string, entry: CustomerMemoryEntry): string {
  return template
    .replaceAll('{item}', entry.lastItemText)
    .replaceAll('{translation}', entry.lastItemTranslation || entry.lastItemText)
}

/**
 * Возвращает контекст памяти для вернувшегося постоянного гостя,
 * если его уже обслуживали в прошлый игровой день.
 */
export function resolveCustomerMemoryContext(customer: Pick<CustomerData, 'name'>, memoryMap: Readonly<CustomerMemoryMap>, currentDay: number): CustomerMemoryContext | null {
  const personaKey = getCustomerPersonaKey(customer.name)
  const entry = memoryMap[personaKey]

  if (!entry || entry.visitsServed < 1 || currentDay <= entry.lastDay)
    return null

  const persona = CUSTOMER_MEMORY_PERSONAS.find(item => item.personaKey === personaKey)
  const defaultTemplate = entry.lastItemKind === 'amulet'
    ? 'Твой прошлый амулет «{item}» сработал на славу! Снова пришёл к твоему прилавку.'
    : 'Твоя прошлая табличка «{item}» ({translation}) очень выручила! Зашёл снова.'
  const template = persona
    ? (entry.lastItemKind === 'amulet' ? persona.amuletFollowUp : persona.tabletFollowUp)
    : defaultTemplate
  const loyaltyBonusMultiplier = entry.visitsServed >= 3 ? 1.15 : 1.1
  const loyaltyLabel = entry.visitsServed >= 3 ? 'Верный друг лавки +15%' : 'Постоянный гость +10%'

  return {
    personaKey,
    visitsServed: entry.visitsServed,
    lastDay: entry.lastDay,
    lastItemKind: entry.lastItemKind,
    lastItemText: entry.lastItemText,
    lastItemTranslation: entry.lastItemTranslation,
    followUpLine: interpolateFollowUp(template, entry),
    loyaltyBonusMultiplier,
    loyaltyLabel,
  }
}
