import type { CustomerData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data/characters'

const glyphById = new Map(allCharacters.map(character => [character.id, character.char]))

export function customerRequestKey(customer: CustomerData, knownIds: ReadonlySet<string>): string {
  const target = customer.studyLine?.target

  if (customer.requestKind === 'amulet') {
    const fallback = customer.requiredCharacterIds?.map(id => glyphById.get(id) ?? id).sort().join('/')
    const request = target ?? customer.phraseRequest?.label ?? fallback ?? customer.id

    return `amulet:${request}`
  }

  const knownGlyphs = customer.acceptedItemIds
    .filter(id => knownIds.has(id))
    .map(id => glyphById.get(id) ?? id)

  return `tablet:${target ?? [...new Set(knownGlyphs)].sort().join('/')}`
}

export function rotateRegularCustomers(
  candidates: readonly CustomerData[],
  reserved: readonly CustomerData[],
  knownIds: ReadonlySet<string>,
  day: number,
  chapter: number,
  limit: number,
): CustomerData[] {
  const selected: CustomerData[] = []
  const names = new Set(reserved.map(customer => customer.name))
  const requests = new Set(reserved.map(customer => customerRequestKey(customer, knownIds)))
  let hasAmulet = false

  function fill(customers: readonly CustomerData[], target: number) {
    const byRequest = new Map<string, CustomerData[]>()

    for (const customer of customers) {
      const key = customerRequestKey(customer, knownIds)
      const variants = byRequest.get(key)

      if (variants)
        variants.push(customer)
      else
        byRequest.set(key, [customer])
    }

    const groups = [...byRequest]
    const offset = (day - 1) * Math.max(1, limit - selected.length)

    for (let index = 0; index < groups.length && selected.length < target; index++) {
      const position = offset + index
      const [key, variants] = groups[position % groups.length]!

      if (requests.has(key))
        continue

      const variantStart = Math.floor(position / groups.length) % variants.length
      const ordered = [...variants.slice(variantStart), ...variants.slice(0, variantStart)]
      const candidate = ordered.find(customer => !names.has(customer.name) && (!hasAmulet || customer.requestKind !== 'amulet'))

      if (!candidate)
        continue

      selected.push(candidate)
      names.add(candidate.name)
      requests.add(key)
      hasAmulet ||= candidate.requestKind === 'amulet'
    }
  }

  // Часть мест оставляем знакомым и новым для игрока знакам из других глав.
  fill(candidates.filter(customer => customer.minChapter === chapter), Math.min(2, limit))

  if (!hasAmulet && day % 2 === 0)
    fill(candidates.filter(customer => customer.requestKind === 'amulet'), Math.min(selected.length + 1, limit))

  fill(candidates, limit)

  return selected
}
