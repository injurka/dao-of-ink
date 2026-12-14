import type { CharacterData, CustomerData, LexemeData, ShopOrderData } from '@dao-of-ink/data'

const GUEST_PROFILES = [
  { name: 'Горожанин Линь', role: 'Житель уезда', icon: 'i-mdi-account-outline' },
  { name: 'Травница Сун', role: 'Собирательница кореньев', icon: 'i-mdi-leaf' },
  { name: 'Купец Чжан', role: 'Торговец шёлком', icon: 'i-mdi-storefront-outline' },
  { name: 'Школяр Вэнь', role: 'Книгочей', icon: 'i-mdi-book-open-page-variant-outline' },
  { name: 'Столяр Хэ', role: 'Мастер лавки', icon: 'i-mdi-hammer-wrench' },
  { name: 'Путница Мэй', role: 'Странница с тракта', icon: 'i-mdi-compass-outline' },
] as const

const REQUEST_TEMPLATES = [
  (char: CharacterData) => `Для записки на рынок нужна табличка «${char.translation}» (${char.char}).`,
  (char: CharacterData) => `Учу новые знаки и ищу «${char.char}» — выпишете табличку со значением «${char.translation}»?`,
  (char: CharacterData) => `Нужна аккуратная табличка со знаком «${char.char}» (${char.pinyin}) для памятки.`,
] as const

function hashString(value: string, seed = 0): number {
  let h = (2166136261 ^ seed) >>> 0

  for (let i = 0; i < value.length; i++)
    h = Math.imul(h ^ value.charCodeAt(i), 16777619) >>> 0

  return h
}

/** Собирает множество characterId, которые уже запрашиваются статическими гостями. */
export function collectStaticallyCoveredCharacterIds(staticCustomers: readonly CustomerData[], catalogByGlyph: ReadonlyMap<string, CharacterData>): Set<string> {
  const covered = new Set<string>()

  for (const customer of staticCustomers) {
    for (const id of customer.requiredCharacterIds ?? [])
      covered.add(id)

    for (const id of customer.acceptedItemIds)
      covered.add(id)

    if (customer.studyLine) {
      for (const glyph of customer.studyLine.target) {
        const ch = catalogByGlyph.get(glyph)

        if (ch)
          covered.add(ch.id)
      }
    }
  }

  return covered
}

/**
 * Генерирует обычных посетителей для открытых игроком знаков HSK 1–3,
 * которые ещё не охвачены статическим списком гостей в customers.json.
 */
export function generateDynamicHskCustomers(
  unlockedCharacterIds: readonly string[],
  staticCustomers: readonly CustomerData[],
  catalog: readonly CharacterData[],
  day: number,
  maxCount = 2,
): CustomerData[] {
  const safeLimit = Math.max(0, Math.floor(maxCount))

  if (safeLimit === 0)
    return []

  const catalogById = new Map(catalog.map(c => [c.id, c] as const))
  const catalogByGlyph = new Map(catalog.map(c => [c.char, c] as const))
  const staticallyCovered = collectStaticallyCoveredCharacterIds(staticCustomers, catalogByGlyph)

  const candidates = [...new Set(unlockedCharacterIds)]
    .map(id => catalogById.get(id))
    .filter((char): char is CharacterData => Boolean(char
      && char.hskLevel !== null
      && char.hskLevel >= 1
      && char.hskLevel <= 3
      && !staticallyCovered.has(char.id)))
    .sort((a, b) => hashString(a.id, day * 37) - hashString(b.id, day * 37))
    .slice(0, safeLimit)

  return candidates.map((char, index) => {
    const profile = GUEST_PROFILES[(hashString(char.id, day) + index) % GUEST_PROFILES.length]!
    const dialogue = REQUEST_TEMPLATES[(hashString(char.char, day + index)) % REQUEST_TEMPLATES.length]!(char)
    const level = char.hskLevel ?? 1

    return {
      id: `NPC-hsk-${char.id}`,
      name: profile.name,
      role: `${profile.role} · HSK ${level}`,
      kind: 'regular',
      requestKind: 'character',
      icon: profile.icon,
      minReputation: 0,
      dialogue,
      successDialogue: `Отлично, знак «${char.char}» (${char.translation}) написан чисто и понятно!`,
      bonusDialogue: `Великолепное чтение! Знак «${char.char}» сразу пойдёт в дело.`,
      rejectDialogue: `Мне нужна именно табличка со знаком «${char.char}».`,
      requiredCharacterIds: [char.id],
      requiredMeaningTags: [],
      acceptedItemIds: [char.id],
      preferredItemIds: [char.id],
      reward: {
        copper: 18 + level * 4,
        reputation: 4 + level,
      },
      studyLine: {
        target: char.char,
        chinese: char.char,
        pinyin: char.pinyin,
        translation: char.translation,
      },
    }
  })
}

/**
 * Генерирует контракты Доски заказов для открытых двусложных слов (лексикон HSK 1–3).
 */
export function generateDynamicWordOrders(
  unlockedCharacterIds: readonly string[],
  lexiconEntries: readonly LexemeData[],
  catalog: readonly CharacterData[],
  completedOrderIds: readonly string[],
  maxCount = 4,
): ShopOrderData[] {
  const safeLimit = Math.max(0, Math.floor(maxCount))

  if (safeLimit === 0)
    return []

  const unlockedSet = new Set(unlockedCharacterIds)
  const completedSet = new Set(completedOrderIds)
  const catalogById = new Map(catalog.map(c => [c.id, c] as const))

  const eligible = lexiconEntries
    .filter((entry) => {
      const charIds = entry.characters ?? []

      if ([...entry.form].length < 2 || charIds.length < 2)
        return false

      if (completedSet.has(`ORD-word-${entry.id}`))
        return false

      return charIds.every(id => unlockedSet.has(id) && catalogById.has(id))
    })
    .map((entry) => {
      const charIds = entry.characters ?? []
      const maxHsk = Math.max(...charIds.map(id => catalogById.get(id)?.hskLevel ?? 1))

      return { entry, maxHsk, charIds }
    })
    .sort((a, b) => a.maxHsk - b.maxHsk || hashString(a.entry.id, 17) - hashString(b.entry.id, 17))
    .slice(0, safeLimit)

  return eligible.map(({ entry, maxHsk, charIds }) => {
    const counts = new Map<string, number>()

    for (const id of charIds)
      counts.set(id, (counts.get(id) ?? 0) + 1)

    const requirements = Array.from(counts.entries(), ([characterId, quantity]) => ({ characterId, quantity }))

    return {
      id: `ORD-word-${entry.id}`,
      title: `${entry.form} · ${entry.gloss.lemma}`,
      patron: 'Лексикон лавки',
      minReputation: 0,
      description: `Соберите парные таблички для слова «${entry.form}» (${entry.pinyin} — ${entry.gloss.lemma}).`,
      requirements,
      reward: {
        copper: 28 + charIds.length * 8 + maxHsk * 2,
        reputation: 6 + charIds.length * 2,
      },
    }
  })
}
