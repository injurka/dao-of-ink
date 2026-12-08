export type CharacterStock = Record<string, number>

export function countCharacters(ids: readonly string[]): CharacterStock {
  const counts: CharacterStock = {}

  for (const id of ids)
    counts[id] = (counts[id] ?? 0) + 1

  return counts
}

/** Validate every required character before deducting from stock. */
export function consumeCharacters(stock: CharacterStock, items: readonly string[]): CharacterStock | null {
  const required = countCharacters(items)

  if (Object.entries(required).some(([id, count]) => (stock[id] ?? 0) < count))
    return null

  const next = { ...stock }

  for (const [id, count] of Object.entries(required))
    next[id] -= count

  return next
}

/** Validate integer safety before crediting purchased or earned characters. */
export function creditCharacters(stock: CharacterStock, items: readonly { characterId: string, quantity: number }[]): CharacterStock | null {
  const next = { ...stock }

  for (const item of items) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0)
      return null

    const updated = (next[item.characterId] ?? 0) + item.quantity

    if (!Number.isSafeInteger(updated))
      return null

    next[item.characterId] = updated
  }

  return next
}

/** Validate every ingredient before changing any quantity. */
export function exchangeCharacters(stock: CharacterStock, ingredients: readonly string[], resultId: string): CharacterStock | null {
  const afterConsume = consumeCharacters(stock, ingredients)

  if (!afterConsume)
    return null

  const output = (afterConsume[resultId] ?? 0) + 1

  if (!Number.isSafeInteger(output))
    return null

  afterConsume[resultId] = output

  return afterConsume
}
