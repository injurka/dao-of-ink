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

interface CustomerRequestGroup {
  key: string
  variants: CustomerData[]
  currentVariants: CustomerData[]
  isAmulet: boolean
  formulaId: string | null
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

function hashOrder(value: string, seed: number): number {
  let hash = (2166136261 ^ seed) >>> 0

  for (let i = 0; i < value.length; i++)
    hash = Math.imul(hash ^ value.charCodeAt(i), 16777619) >>> 0

  return hash
}

function greatestCommonDivisor(a: number, b: number): number {
  let left = a
  let right = b

  while (right !== 0) {
    const next = left % right
    left = right
    right = next
  }

  return left
}

/**
 * Подбирает шаг обхода групп на день. Взаимная простота с числом групп
 * гарантирует, что ротация со временем обходит все заявки, а не застревает
 * на подмножестве (раньше шаг мог делить размер пула нацело).
 */
function rotationStep(length: number, desired: number): number {
  if (length <= 1)
    return 1

  let step = Math.min(length - 1, Math.max(1, Math.floor(desired)))

  while (step < length && greatestCommonDivisor(step, length) !== 1)
    step += 1

  return step < length ? step : 1
}

export function rotateRegularCustomers(
  candidates: readonly CustomerData[],
  reserved: readonly CustomerData[],
  knownIds: ReadonlySet<string>,
  day: number,
  chapter: number,
  limit: number,
): CustomerData[] {
  const safeLimit = Math.max(0, Math.floor(limit))

  if (safeLimit === 0)
    return []

  const selected: CustomerData[] = []
  const names = new Set(reserved.map(customer => customer.name))
  const requests = new Set(reserved.map(customer => customerRequestKey(customer, knownIds)))
  let hasAmulet = false

  const byRequest = new Map<string, CustomerData[]>()

  for (const customer of candidates) {
    const key = customerRequestKey(customer, knownIds)
    const variants = byRequest.get(key)

    if (variants)
      variants.push(customer)
    else
      byRequest.set(key, [customer])
  }

  const groups: CustomerRequestGroup[] = [...byRequest].map(([key, variants]) => ({
    key,
    variants,
    currentVariants: variants.filter(customer => customer.minChapter === chapter),
    isAmulet: key.startsWith('amulet:'),
    formulaId: variants.find(customer => customer.requiredFormulaId)?.requiredFormulaId ?? null,
  }))
  const nonAmuletGroups = groups.filter(group => !group.isAmulet)
  const amuletGroups = groups.filter(group => group.isAmulet)

  function pickVariant(group: CustomerRequestGroup, currentOnly: boolean): CustomerData | null {
    const variants = currentOnly ? group.currentVariants : group.variants

    if (variants.length === 0)
      return null

    const start = hashOrder(group.key, day + selected.length * 131) % variants.length

    for (let offset = 0; offset < variants.length; offset++) {
      const candidate = variants[(start + offset) % variants.length]!

      if (!names.has(candidate.name) && (!hasAmulet || candidate.requestKind !== 'amulet'))
        return candidate
    }

    return null
  }

  function take(group: CustomerRequestGroup, currentOnly: boolean): boolean {
    if (requests.has(group.key))
      return false

    const candidate = pickVariant(group, currentOnly)

    if (!candidate)
      return false

    selected.push(candidate)
    names.add(candidate.name)
    requests.add(group.key)
    hasAmulet ||= candidate.requestKind === 'amulet'

    return true
  }

  // Один амулетный заказ в смену, по кругу формул: новая формула главы
  // появляется регулярно, но не занимает все смены подряд.
  function pickAmuletGroup(): CustomerRequestGroup | null {
    if (amuletGroups.length === 0)
      return null

    const byFormula = new Map<string, CustomerRequestGroup[]>()

    for (const group of amuletGroups) {
      const formula = group.formulaId ?? ''
      const list = byFormula.get(formula)

      if (list)
        list.push(group)
      else
        byFormula.set(formula, [group])
    }

    const formulaIds = [...byFormula.keys()].sort()
    const currentFormula = amuletGroups.find(group => group.currentVariants.length > 0)?.formulaId ?? null
    let orderedFormulas = formulaIds

    if (currentFormula && formulaIds.includes(currentFormula) && formulaIds.length > 8) {
      const others = formulaIds.filter(formula => formula !== currentFormula)
      const split = Math.ceil(others.length / 2)

      orderedFormulas = [currentFormula, ...others.slice(0, split), currentFormula, ...others.slice(split)]
    }

    const formulaStart = positiveModulo(day - 1, orderedFormulas.length)

    for (let formulaOffset = 0; formulaOffset < orderedFormulas.length; formulaOffset++) {
      const formula = orderedFormulas[(formulaStart + formulaOffset) % orderedFormulas.length]!
      const formulaGroups = byFormula.get(formula)!
      const start = positiveModulo(Math.floor((day - 1) / orderedFormulas.length), formulaGroups.length)

      for (let offset = 0; offset < formulaGroups.length; offset++) {
        const group = formulaGroups[(start + offset) % formulaGroups.length]!
        const candidate = pickVariant(group, false)

        if (!candidate || requests.has(group.key))
          continue

        selected.push(candidate)
        names.add(candidate.name)
        requests.add(group.key)
        hasAmulet = true

        return group
      }
    }

    return null
  }

  if (safeLimit > 0 && !hasAmulet)
    pickAmuletGroup()

  // Часть мест оставляем жителям текущей главы. Небольшой пул текущей главы
  // чередуем, чтобы один и тот же гость не приходил каждый день.
  const currentGroups = nonAmuletGroups.filter(group => group.currentVariants.length > 0)

  if (currentGroups.length > 0 && selected.length < safeLimit) {
    const interval = currentGroups.length === 1 ? 4 : currentGroups.length <= 4 ? 2 : 1

    if (positiveModulo(day - 1, interval) === 0) {
      const offset = positiveModulo(Math.floor((day - 1) / interval), currentGroups.length)

      for (let index = 0; index < currentGroups.length && selected.length < safeLimit; index++) {
        const group = currentGroups[(offset + index) % currentGroups.length]!

        if (take(group, true))
          break
      }
    }
  }

  // Остальные места — знакомым и новым для игрока знакам из других глав.
  if (nonAmuletGroups.length > 0 && selected.length < safeLimit) {
    const remaining = safeLimit - selected.length
    const step = rotationStep(nonAmuletGroups.length, remaining)
    const offset = positiveModulo((day - 1) * step, nonAmuletGroups.length)

    for (let index = 0; index < nonAmuletGroups.length && selected.length < safeLimit; index++) {
      const group = nonAmuletGroups[(offset + index) % nonAmuletGroups.length]!

      take(group, false)
    }
  }

  return selected
}
