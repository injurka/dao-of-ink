import type { CharacterData, CustomerData, CustomerRewardData } from '@dao-of-ink/data'

const GUEST_PROFILES = [
  { name: 'Горожанин Линь', role: 'Житель уезда', icon: 'i-mdi-account-outline' },
  { name: 'Травница Сун', role: 'Собирательница кореньев', icon: 'i-mdi-leaf' },
  { name: 'Купец Чжан', role: 'Торговец шёлком', icon: 'i-mdi-storefront-outline' },
  { name: 'Школяр Вэнь', role: 'Книгочей', icon: 'i-mdi-book-open-page-variant-outline' },
  { name: 'Столяр Хэ', role: 'Мастер лавки', icon: 'i-mdi-hammer-wrench' },
  { name: 'Путница Мэй', role: 'Странница с тракта', icon: 'i-mdi-compass-outline' },
  { name: 'Писарь Жу', role: 'Переписывает объявления', icon: 'i-mdi-text-box-outline' },
  { name: 'Посыльный Ляо', role: 'Разносит поручения у переправы', icon: 'i-mdi-email-outline' },
  { name: 'Хозяйка Жун', role: 'Держит постоялый двор', icon: 'i-mdi-home-outline' },
  { name: 'Чтец Пан', role: 'Ведёт занятия для путников', icon: 'i-mdi-book-open-outline' },
  { name: 'Возница Ду', role: 'Возит вещи на рынок', icon: 'i-mdi-package-variant-closed' },
  { name: 'Смотрительница Ню', role: 'Сверяет метки на развилках', icon: 'i-mdi-sign-direction' },
  { name: 'Собирательница Лин', role: 'Собирает знаки для собственного словаря', icon: 'i-mdi-notebook-outline' },
  { name: 'Ученик Бянь', role: 'Отрабатывает письмо после уроков', icon: 'i-mdi-school-outline' },
] as const

const REQUEST_TEMPLATES = [
  (char: CharacterData) => `Для записки на рынок нужна табличка «${char.translation}» (${char.char}).`,
  (char: CharacterData) => `Учу новые знаки и ищу «${char.char}» — выпишете табличку со значением «${char.translation}»?`,
  (char: CharacterData) => `Нужна аккуратная табличка со знаком «${char.char}» (${char.pinyin}) для памятки.`,
  (char: CharacterData) => `Хочу сверить свою запись с образцом. Напишешь «${char.char}» (${char.pinyin}) на отдельной табличке?`,
  (char: CharacterData) => `На полке с учебными знаками осталось пустое место. Туда нужен «${char.char}» — «${char.translation}».`,
  (char: CharacterData) => `Можно взять «${char.char}» с собой? У знакомого не получается вспомнить, как его писать.`,
  (char: CharacterData) => `В моей тетради осталось только чтение «${char.pinyin}». Ищу табличку со знаком «${char.char}», чтобы восстановить запись.`,
] as const

function hashString(value: string, seed = 0): number {
  let h = (2166136261 ^ seed) >>> 0

  for (let i = 0; i < value.length; i++)
    h = Math.imul(h ^ value.charCodeAt(i), 16777619) >>> 0

  return h
}

export function getDynamicHskCustomerReward(level: number): CustomerRewardData {
  return {
    copper: 9 + Math.min(level, 3) * 2,
    reputation: level >= 3 ? 3 : 2,
  }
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
 * Генерирует обычных посетителей для открытых знаков HSK, которые
 * не запрашиваются доступными в этой смене гостями из каталога.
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
      reward: getDynamicHskCustomerReward(level),
      studyLine: {
        target: char.char,
        chinese: char.char,
        pinyin: char.pinyin,
        translation: char.translation,
      },
    }
  })
}
