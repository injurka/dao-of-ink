import type { CharacterData } from '@dao-of-ink/data'
import type {
  AmuletSlotDiagnostic,
  AmuletValidationResult,
  CraftedAmulet,
  SpellFormulaDefinition,
  SpellFormulaId,
  SpellFormulaSlot,
} from '../entities/amulet'
import { allCharacters, customers } from '@dao-of-ink/data'
import { CAMPAIGN_FORMULAS } from '../value-objects/campaign-formulas'

export const SPELL_FORMULAS: readonly SpellFormulaDefinition[] = [
  {
    id: 'F-svo',
    title: 'Базовое действие (SVO)',
    shortTitle: 'SVO',
    chineseTitle: '主谓宾',
    description: 'Классический порядок китайского предложения: Сущность → Действие → Объект.',
    note: 'Глагол всегда стоит посередине между субъектом и объектом.',
    minReputation: 0,
    priceCopper: 15,
    baseValueCopper: 22,
    exampleChinese: '我爱茶',
    examplePinyin: 'wo3 ai4 cha2',
    exampleTranslation: 'Я люблю чай',
    slots: [
      {
        index: 0,
        label: 'Сущность (Кто/Что)',
        roleHint: 'Местоимение или существительное (我, 你, 他, 人…)',
        icon: 'i-mdi-account-outline',
        allowedPartsOfSpeech: ['pronoun', 'noun'],
      },
      {
        index: 1,
        label: 'Действие (Глагол)',
        roleHint: 'Глагол или модальный глагол (爱, 喝, 看, 买, 想…)',
        icon: 'i-mdi-lightning-bolt-outline',
        allowedPartsOfSpeech: ['verb', 'modal_verb'],
      },
      {
        index: 2,
        label: 'Объект (С чем)',
        roleHint: 'Существительное или местоимение (茶, 水, 书, 山…)',
        icon: 'i-mdi-cube-outline',
        allowedPartsOfSpeech: ['noun', 'pronoun'],
      },
    ],
  },
  {
    id: 'F-negation',
    title: 'Формула Отрицания',
    shortTitle: 'Отрицание',
    chineseTitle: '否定式',
    description: 'Отрицание действия или качества: Сущность → 不 / 没 → Действие (→ Объект).',
    note: 'Частица отрицания 不 или 没 ставится строго перед глаголом.',
    minReputation: 0,
    priceCopper: 24,
    baseValueCopper: 28,
    exampleChinese: '我不喝水',
    examplePinyin: 'wo3 bu4 he1 shui3',
    exampleTranslation: 'Я не пью воду',
    slots: [
      {
        index: 0,
        label: 'Сущность (Кто/Что)',
        roleHint: 'Местоимение или существительное (我, 你, 他…)',
        icon: 'i-mdi-account-outline',
        allowedPartsOfSpeech: ['pronoun', 'noun'],
      },
      {
        index: 1,
        label: 'Отрицание (不 / 没)',
        roleHint: 'Отрицательная частица 不 (не) или 没 (не/нет)',
        icon: 'i-mdi-cancel',
        allowedPartsOfSpeech: ['adverb'],
        requiredCharacterIds: ['R-bu', 'R-mei'],
      },
      {
        index: 2,
        label: 'Действие / Состояние',
        roleHint: 'Глагол, модальный глагол или прилагательное (喝, 爱, 去, 好…)',
        icon: 'i-mdi-lightning-bolt-outline',
        allowedPartsOfSpeech: ['verb', 'modal_verb', 'adjective'],
      },
      {
        index: 3,
        label: 'Объект (опц.)',
        roleHint: 'Необязательный объект действия (茶, 水, 鱼, 书…)',
        icon: 'i-mdi-cube-outline',
        allowedPartsOfSpeech: ['noun', 'pronoun'],
        optional: true,
      },
    ],
  },
  {
    id: 'F-time',
    title: 'Формула Времени',
    shortTitle: 'Время',
    chineseTitle: '时间状语',
    description: 'Вынесение времени в начало строки: Когда → Сущность → Действие (→ Объект).',
    note: 'В китайском языке слово времени открывает фразу до или сразу после подлежащего.',
    minReputation: 5,
    priceCopper: 30,
    baseValueCopper: 32,
    exampleChinese: '今我看书',
    examplePinyin: 'jin1 wo3 kan4 shu1',
    exampleTranslation: 'Сегодня я читаю книгу',
    slots: [
      {
        index: 0,
        label: 'Время (Когда)',
        roleHint: 'Слово времени (今, 明, 日, 月, 天)',
        icon: 'i-mdi-clock-outline',
        allowedPartsOfSpeech: ['time_word'],
      },
      {
        index: 1,
        label: 'Сущность (Кто/Что)',
        roleHint: 'Местоимение или существительное (我, 你, 他, 人…)',
        icon: 'i-mdi-account-outline',
        allowedPartsOfSpeech: ['pronoun', 'noun'],
      },
      {
        index: 2,
        label: 'Действие (Глагол)',
        roleHint: 'Глагол или модальный глагол (看, 喝, 去, 来, 休…)',
        icon: 'i-mdi-lightning-bolt-outline',
        allowedPartsOfSpeech: ['verb', 'modal_verb'],
      },
      {
        index: 3,
        label: 'Объект (опц.)',
        roleHint: 'Необязательный объект действия (书, 茶, 山, 家…)',
        icon: 'i-mdi-cube-outline',
        allowedPartsOfSpeech: ['noun', 'pronoun'],
        optional: true,
      },
    ],
  },
  ...CAMPAIGN_FORMULAS,
]

export const MAX_AMULET_SLOTS = Math.max(...SPELL_FORMULAS.map(formula => formula.slots.length))

const defaultCharactersById = new Map(allCharacters.map(character => [character.id, character]))
const studyReadings = new Map(customers.flatMap(({ studyLine, requestKind }) =>
  studyLine && requestKind === 'amulet' ? [[studyLine.target, studyLine] as const] : []))
const formulaReadings = new Map(SPELL_FORMULAS.map(formula => [formula.exampleChinese, formula]))

export function getSpellFormulaById(id: string): SpellFormulaDefinition | undefined {
  return SPELL_FORMULAS.find(formula => formula.id === id)
}

function matchesSlot(character: CharacterData, slot: SpellFormulaSlot, characters: readonly (CharacterData | null)[]): boolean {
  if (slot.agreesWith) {
    const previous = characters[slot.agreesWith.slotIndex]?.char
    const allowed = previous && slot.agreesWith.allowedByGlyph[previous]

    return !!allowed?.includes(character.char)
  }

  if (slot.allowedGlyphs)
    return slot.allowedGlyphs.includes(character.char)

  if (slot.requiredCharacterIds && slot.requiredCharacterIds.length > 0)
    return slot.requiredCharacterIds.includes(character.id)

  return character.partOfSpeech.some(pos => slot.allowedPartsOfSpeech.includes(pos))
}

function evaluateAgainstFormula(characters: readonly (CharacterData | null)[], formula: SpellFormulaDefinition): { valid: boolean, diagnostics: AmuletSlotDiagnostic[], firstError: string | null } {
  const requiredCount = formula.slots.filter(slot => !slot.optional).length
  const maxCount = formula.slots.length
  const diagnostics: AmuletSlotDiagnostic[] = []
  let firstError: string | null = null

  if (characters.length > maxCount) {
    return {
      valid: false,
      diagnostics: [],
      firstError: `Для формулы «${formula.title}» нужно не больше ${maxCount} знаков (сейчас ${characters.length}).`,
    }
  }

  for (const slot of formula.slots) {
    const char = characters[slot.index]

    if (!char) {
      const missingRequired = !slot.optional
      const message = missingRequired ? `Слот ${slot.index + 1} пуст: требуется «${slot.label}».` : null

      if (missingRequired && !firstError)
        firstError = message

      diagnostics.push({
        slotIndex: slot.index,
        expectedLabel: slot.label,
        characterId: null,
        valid: !missingRequired,
        message,
      })
      continue
    }

    const ok = matchesSlot(char, slot, characters)
    const message = ok
      ? null
      : `Поток в слоте ${slot.index + 1} нарушен: знак «${char.char}» (${char.translation}) не подходит для роли «${slot.label}».`

    if (!ok && !firstError)
      firstError = message

    diagnostics.push({
      slotIndex: slot.index,
      expectedLabel: slot.label,
      characterId: char.id,
      valid: ok,
      message,
    })
  }

  const valid = characters.length >= requiredCount && diagnostics.every(item => item.valid)

  return {
    valid,
    diagnostics,
    firstError,
  }
}

/** Проверяет раскладку и применяет бонус ×2 для сборки по памяти. */
export function validateAmuletSentence(
  characterIds: readonly string[],
  selectedFormulaId: SpellFormulaId | null,
  catalog: readonly CharacterData[] = allCharacters,
  knownFormulaIds?: readonly string[],
): AmuletValidationResult {
  return validateAmuletLayout(
    characterIds,
    selectedFormulaId,
    catalog,
    knownFormulaIds,
  )
}

export function validateAmuletLayout(
  characterIds: readonly (string | null)[],
  selectedFormulaId: SpellFormulaId | null,
  catalog: readonly CharacterData[] = allCharacters,
  knownFormulaIds?: readonly string[],
): AmuletValidationResult {
  const catalogById = catalog === allCharacters
    ? defaultCharactersById
    : new Map(catalog.map(character => [character.id, character]))
  const last = characterIds.findLastIndex(id => id !== null)
  const positions = characterIds.slice(0, last + 1).map(id => id === null ? null : catalogById.get(id) ?? null)
  const resolved = positions.filter((item): item is CharacterData => item !== null)

  const text = resolved.map(c => c.char).join('')
  const studyReading = studyReadings.get(text)
  const formulaReading = formulaReadings.get(text)
  const pinyin = studyReading?.pinyin ?? formulaReading?.examplePinyin ?? resolved.map(c => c.pinyin).join(' ')
  const translation = studyReading?.translation ?? formulaReading?.exampleTranslation ?? resolved.map(c => c.translation).join(' · ')
  const withoutStencil = selectedFormulaId === null
  const allowedFormulas = knownFormulaIds === undefined
    ? SPELL_FORMULAS
    : SPELL_FORMULAS.filter(formula => knownFormulaIds.includes(formula.id))
  const selectedFormula = allowedFormulas.find(formula => formula.id === selectedFormulaId)

  if (characterIds.some((id, index) => id !== null && !positions[index])) {
    return {
      valid: false,
      matchedFormula: null,
      withoutStencil,
      slotDiagnostics: [],
      sageFeedback: 'На свитке есть неизвестная табличка.',
      estimatedCopperValue: 0,
      text,
      pinyin,
      translation,
    }
  }

  if (resolved.length === 0) {
    const formula = selectedFormula ?? null

    return {
      valid: false,
      matchedFormula: formula,
      withoutStencil,
      slotDiagnostics: formula
        ? formula.slots.map(slot => ({
            slotIndex: slot.index,
            expectedLabel: slot.label,
            characterId: null,
            valid: Boolean(slot.optional),
            message: null,
          }))
        : [],
      sageFeedback: withoutStencil
        ? `Выложите от 3 до ${MAX_AMULET_SLOTS} табличек по памяти. Верная формула удвоит цену амулета (×2).`
        : formula
          ? `Выложите таблички в гнёзда трафарета «${formula.title}».`
          : 'Этот трафарет ещё не изучен.',
      estimatedCopperValue: 0,
      text,
      pinyin,
      translation,
    }
  }

  if (selectedFormulaId) {
    const formula = selectedFormula

    if (!formula) {
      return {
        valid: false,
        matchedFormula: null,
        withoutStencil: false,
        slotDiagnostics: [],
        sageFeedback: 'Неизвестный чертёж формулы.',
        estimatedCopperValue: 0,
        text,
        pinyin,
        translation,
      }
    }

    const check = evaluateAgainstFormula(positions, formula)
    const tierBonus = resolved.reduce((sum, c) => sum + c.tier * 4, 0)
    const estimatedCopperValue = check.valid ? formula.baseValueCopper + tierBonus : 0

    return {
      valid: check.valid,
      matchedFormula: formula,
      withoutStencil: false,
      slotDiagnostics: check.diagnostics,
      sageFeedback: check.valid
        ? `Гармония достигнута! Свиток «${text}» соответствует формуле «${formula.title}» и готов к печати.`
        : check.firstError ?? 'Порядок иероглифов противоречит формуле.',
      estimatedCopperValue,
      text,
      pinyin,
      translation,
    }
  }

  // Режим «Без трафарета» (по памяти → бонус ×2!)
  for (const formula of allowedFormulas) {
    const check = evaluateAgainstFormula(positions, formula)

    if (check.valid) {
      const tierBonus = resolved.reduce((sum, c) => sum + c.tier * 4, 0)
      const estimatedCopperValue = (formula.baseValueCopper + tierBonus) * 2

      return {
        valid: true,
        matchedFormula: formula,
        withoutStencil: true,
        slotDiagnostics: check.diagnostics,
        sageFeedback: `Мастерство без трафарета! Фраза «${text}» верно воплощает «${formula.title}» — стоимость удвоена (×2)!`,
        estimatedCopperValue,
        text,
        pinyin,
        translation,
      }
    }
  }

  let bestFeedback = 'Фраза не соответствует ни одной из изученных формул.'

  if (allowedFormulas.length === 0) {
    bestFeedback = 'Изучите хотя бы одну формулу для сборки по памяти.'
  }
  else if (resolved.length < 3) {
    bestFeedback = 'Для амулета нужно минимум 3 знака.'
  }
  else {
    const fallback = evaluateAgainstFormula(positions, allowedFormulas[0]!)

    bestFeedback = fallback.firstError ?? bestFeedback
  }

  return {
    valid: false,
    matchedFormula: null,
    withoutStencil: true,
    slotDiagnostics: positions.map((char, index) => ({
      slotIndex: index,
      expectedLabel: `Слот ${index + 1}`,
      characterId: char?.id ?? null,
      valid: false,
      message: null,
    })),
    sageFeedback: bestFeedback,
    estimatedCopperValue: 0,
    text,
    pinyin,
    translation,
  }
}

export function createCraftedAmulet(
  validation: AmuletValidationResult,
  characterIds: readonly string[],
  currentDay: number,
  uniqueId: string,
): CraftedAmulet | null {
  if (!validation.valid || !validation.matchedFormula)
    return null

  return {
    id: uniqueId,
    formulaId: validation.matchedFormula.id,
    formulaTitle: validation.matchedFormula.title,
    characterIds: [...characterIds],
    text: validation.text,
    pinyin: validation.pinyin,
    translation: validation.translation,
    withoutStencil: validation.withoutStencil,
    baseValueCopper: validation.estimatedCopperValue,
    createdAtDay: Math.max(1, Math.floor(currentDay)),
  }
}
