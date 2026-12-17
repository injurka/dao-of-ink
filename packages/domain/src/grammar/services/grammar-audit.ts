import type { ChapterRosterData, CharacterData, CustomerData, LexemeData, MerchantOfferData, MysteryScrollData, ScrambledAmuletTemplateData, SpellFormulaDefinition } from '@dao-of-ink/data'
import type { SpellFormulaId } from '../entities/amulet'
import { constructionLessons, curatedDictionaryNotes, dictionaryNotes } from '@dao-of-ink/data/book'
import { allCharacters } from '@dao-of-ink/data/characters'
import { chapterRosters, progressionPlan } from '@dao-of-ink/data/curriculum'
import { lexicon, practiceSentences } from '@dao-of-ink/data/grammar'
import { mysteryScrolls } from '@dao-of-ink/data/scrolls'
import { COLLOCATION_BANK, customers, merchantOffers, SCRAMBLED_AMULET_TEMPLATES } from '@dao-of-ink/data/shop'
import { getSpellFormulaById, MAX_AMULET_SLOTS, SPELL_FORMULAS, validateAmuletSentence } from './grammar-service'
import { evaluateFormula, slotMaxWidth, slotMinWidth } from './parser'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const byId = new Map(allCharacters.map(character => [character.id, character]))

export interface LessonAuditRow {
  id: string
  text: string
  formula: string
  valid: boolean
  freehand: boolean
  freehandFormula: string | null
}

export interface FormulaCoverageRow {
  formula: string
  slots: number
  roles: string[]
  fixedGlyphs: string[]
  minWidth: number
  maxWidth: number
  orders: number
  studies: number
  scrambled: number
  practice: number
  playableExamples: number
  referenceExamples: number
  rosterLessons: string[]
  progressionGrants: string[]
  unlock: {
    offerId: string | null
    chapter: number | null
    minReputation: number | null
    priceCopper: number | null
    reachable: boolean
  }
}

export interface GrammarAuditReport {
  formulas: number
  lexemes: number
  lessons: LessonAuditRow[]
  referenceExamples: number
  /** Лексемы, которые встречаются в уроках или примерах формул. */
  lessonLexemes: string[]
  /** Лексемы, которые не встретились в проверенных уроках и примерах. */
  practiceLexemes: string[]
  coverage: FormulaCoverageRow[]
  totals: {
    collocations: number
    customers: number
    thematicOrders: number
    scrambled: number
    practiceSentences: number
  }
  errors: string[]
}

function ids(text: string): string[] | null {
  const result: string[] = []

  for (const glyph of text) {
    const character = byGlyph.get(glyph)

    if (!character)
      return null

    result.push(character.id)
  }

  return result
}

const PLACEHOLDER = /\{([a-z0-9-]+):([a-zA-Z]+)(\?)?(?::agr\(([a-z0-9-]+)\))?\}/g

function templateRoles(gloss: string): string[] {
  return [...gloss.matchAll(PLACEHOLDER)].map(match => match[1]!).filter(Boolean)
}

const PINYIN_CLEAN = /[，。！？、,.!?;:；：…—\-\s'’·]/g
const AUDIT_PUNCTUATION = /[\s，。！？、,.!?;:；：…—\-'’·]/g
const AUDIT_KNOWN_POS = new Set([
  'adjective',
  'adverb',
  'conjunction',
  'interjection',
  'measure',
  'modal_verb',
  'noun',
  'numeral',
  'onomatopoeia',
  'particle',
  'preposition',
  'pronoun',
  'time_word',
  'verb',
])
const OFFER_KINDS = new Set(['bundle', 'character', 'character-lesson', 'formula', 'ink', 'ink-capacity', 'scroll'])

/** Разбирает пиньинь с тонами в слоги; при мусоре возвращает null. */
export function pinyinSyllables(pinyin: string): string[] | null {
  const compact = pinyin.toLowerCase().replace(/ü/g, 'v').replace(/u:/g, 'v').replace(PINYIN_CLEAN, '')

  if (!compact)
    return null

  const syllables = compact.match(/[a-z]+[1-5]/g) ?? []

  return syllables.join('') === compact ? syllables : null
}

/** Проверяет пиньинь строки против числа иероглифов. */
export function pinyinTextIssue(chinese: string, pinyin: string): string | null {
  const syllables = pinyinSyllables(pinyin)

  if (!syllables)
    return `неразобранный пиньинь: «${pinyin}»`

  const expected = chinese.match(/\p{Script=Han}/gu)?.length ?? 0

  return syllables.length === expected
    ? null
    : `пиньинь не совпадает со знаками: «${chinese}» — «${pinyin}»`
}

/** Проверяет пиньинь лексемы: латиница с тонами, по слогу на знак. */
export function lexemePinyinIssue(lexeme: Pick<LexemeData, 'id' | 'form' | 'pinyin'>): string | null {
  const syllables = pinyinSyllables(lexeme.pinyin)

  if (!syllables)
    return `${lexeme.id}: неразобранный пиньинь «${lexeme.pinyin}»`

  return syllables.length === [...lexeme.form].length
    ? null
    : `${lexeme.id}: пиньинь «${lexeme.pinyin}» не совпадает с формой «${lexeme.form}»`
}

/** Проверяет пиньинь знака: латиница, допустим нейтральный тон и вариант n̩. */
export function characterPinyinIssue(character: Pick<CharacterData, 'id' | 'char' | 'pinyin'>): string | null {
  const variants = character.pinyin.split('/').map(part => part.trim()).filter(Boolean)

  if (variants.length === 0)
    return `${character.id}: пустой пиньинь`

  for (const variant of variants) {
    if (variant === 'n̩' || variant === 'm̩')
      continue

    if (!/^[a-zü]+[1-5]?$/.test(variant.toLowerCase()))
      return `${character.id} (${character.char}): недопустимый пиньинь «${variant}»`
  }

  return null
}

/** Нормализует слово для сравнения дубликатов и чтений. */
export function normalizeAuditWord(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().replace(AUDIT_PUNCTUATION, '')
}

/** Нормализует чтение: регистр, ü/u:, пробелы и пунктуация. */
export function normalizeAuditReading(value: string): string {
  return value.toLowerCase().replace(/ü/g, 'v').replace(/u:/g, 'v').replace(AUDIT_PUNCTUATION, '')
}

export function auditReadingVariants(raw: string): string[] {
  return raw.split(/[/|]/).map(normalizeAuditReading).filter(Boolean)
}

export interface AuditReadingEntry {
  word: string
  source: string
  pinyin: string
}

/** Ищет конфликтующие чтения с учётом нормализации слова и пометок вариантов через / или |. */
export function findReadingConflicts(entries: readonly AuditReadingEntry[]): string[] {
  const groups = new Map<string, { source: string, raw: string, readings: string[] }[]>()

  for (const entry of entries) {
    const key = normalizeAuditWord(entry.word)

    if (!key)
      continue

    const list = groups.get(key) ?? []

    list.push({
      source: entry.source,
      raw: entry.pinyin,
      readings: auditReadingVariants(entry.pinyin),
    })
    groups.set(key, list)
  }

  const conflicts: string[] = []

  for (const [word, list] of groups) {
    const readings = new Set(list.flatMap(entry => entry.readings))

    if (readings.size <= 1)
      continue

    const marked = list.filter(entry => /[/|]/.test(entry.raw))
    const allowed = new Set(marked.flatMap(entry => entry.readings))
    const conflict = marked.length === 0
      || list.some(entry => !/[/|]/.test(entry.raw)
        && entry.readings.some(reading => !allowed.has(reading)))

    if (conflict)
      conflicts.push(`${word}: ${list.map(entry => `${entry.source}=${entry.raw}`).join('; ')}`)
  }

  return conflicts
}

export interface AuditValueEntry {
  label: string
  value: string
}

/** Возвращает группы значений, совпавших после нормализации. */
export function findDuplicateNormalizedValues(entries: readonly AuditValueEntry[]): string[] {
  const groups = new Map<string, string[]>()

  for (const entry of entries) {
    const key = normalizeAuditWord(entry.value)

    if (!key)
      continue

    groups.set(key, [...(groups.get(key) ?? []), entry.label])
  }

  return [...groups.entries()]
    .filter(([, labels]) => labels.length > 1)
    .map(([key, labels]) => `${key}: ${labels.join(', ')}`)
}

function codePointHex(value: string): string {
  return value.codePointAt(0)?.toString(16) ?? ''
}

function isHexSegment(value: string): boolean {
  return /^[0-9a-f]{4,5}$/.test(value) && /\d/.test(value)
}

/** Семантика ID знака: префикс семейства и hex-код знака там, где он заложен в ID. */
export function characterIdIssues(character: Pick<CharacterData, 'id' | 'char'>): string[] {
  const issues: string[] = []

  if (!/^[RCH]-/.test(character.id))
    issues.push(`${character.id}: неизвестное семейство ID знака`)

  if (/-u?[0-9a-f]{4,5}$/.test(character.id)) {
    const suffix = (character.id.split('-').at(-1) ?? '').replace(/^u/, '')

    if (suffix !== codePointHex(character.char))
      issues.push(`${character.id}: hex-суффикс не совпадает с кодом знака ${character.char}`)
  }

  return issues
}

/** Семантика ID лексемы: префикс L- и hex-коды знаков для сгенерированных ID. */
export function lexemeIdIssues(lexeme: Pick<LexemeData, 'id' | 'form'>): string[] {
  const issues: string[] = []

  if (!lexeme.id.startsWith('L-'))
    issues.push(`${lexeme.id}: ID лексемы должен начинаться с L-`)

  const parts = lexeme.id.split('-').slice(1)
  const firstHex = parts.findIndex(isHexSegment)

  if (firstHex >= 0) {
    const hexes = parts.slice(firstHex)

    if (!hexes.every(isHexSegment)) {
      issues.push(`${lexeme.id}: hex-коды должны идти в конце ID`)
    }
    else {
      const expected = [...lexeme.form].map(codePointHex)

      if (hexes.join('-') !== expected.join('-'))
        issues.push(`${lexeme.id}: hex-коды не совпадают с формой «${lexeme.form}»`)
    }
  }

  return issues
}

/** Семантика ID поддельного амулета: префикс и hex-коды знаков для сгенерированных ID. */
export function scrambledIdIssues(template: Pick<ScrambledAmuletTemplateData, 'id' | 'correctChars'>): string[] {
  const issues: string[] = []

  if (!template.id.startsWith('fake-amulet-'))
    issues.push(`${template.id}: ID амулета должен начинаться с fake-amulet-`)

  const parts = template.id.split('-').slice(2)

  if (parts.length > 0 && parts.every(isHexSegment)) {
    const expected = [...template.correctChars].map(codePointHex)

    if (parts.join('-') !== expected.join('-'))
      issues.push(`${template.id}: hex-коды не совпадают с correctChars «${template.correctChars.join('')}»`)
  }

  return issues
}

/** Семантика ID заказа жителя: NPC-resident-<ключ>-<hex знака>. */
export function residentCustomerIdIssues(customer: Pick<CustomerData, 'id' | 'studyLine'>): string[] {
  if (!customer.id.startsWith('NPC-resident-'))
    return []

  const suffix = customer.id.split('-').at(-1) ?? ''
  const target = customer.studyLine?.target ?? ''

  if (!isHexSegment(suffix))
    return [`${customer.id}: отсутствует hex-код знака`]

  if ([...target].length !== 1 || codePointHex(target) !== suffix)
    return [`${customer.id}: hex-суффикс не совпадает с целью «${target}»`]

  return []
}

/** Семантика ID свитка: scroll-, для свитков HSK — hex-код знака. */
export function scrollIdIssues(scroll: Pick<MysteryScrollData, 'id' | 'char'>): string[] {
  const issues: string[] = []

  if (!scroll.id.startsWith('scroll-'))
    issues.push(`${scroll.id}: ID свитка должен начинаться с scroll-`)

  if (scroll.id.startsWith('scroll-hsk-') && scroll.id.slice('scroll-hsk-'.length) !== codePointHex(scroll.char))
    issues.push(`${scroll.id}: hex-суффикс не совпадает со знаком ${scroll.char}`)

  return issues
}

export function lexemePosIssues(lexeme: Pick<LexemeData, 'id' | 'pos'>): string[] {
  if (!lexeme.pos || lexeme.pos.length === 0)
    return [`${lexeme.id}: пустой список частей речи`]

  return lexeme.pos
    .filter(pos => !AUDIT_KNOWN_POS.has(pos))
    .map(pos => `${lexeme.id}: неизвестная часть речи «${pos}»`)
}

export function characterPosIssues(character: Pick<CharacterData, 'id' | 'partOfSpeech'>): string[] {
  if (!character.partOfSpeech || character.partOfSpeech.length === 0)
    return [`${character.id}: пустой список частей речи знака`]

  return character.partOfSpeech
    .filter(pos => !AUDIT_KNOWN_POS.has(pos))
    .map(pos => `${character.id}: неизвестная часть речи знака «${pos}»`)
}

export interface AuditReferenceLookup {
  characterIds: ReadonlySet<string>
  characterByGlyph: ReadonlyMap<string, Pick<CharacterData, 'id' | 'char'>>
  characterById: ReadonlyMap<string, Pick<CharacterData, 'id' | 'char'>>
  formulaIds: ReadonlySet<string>
  scrollIds: ReadonlySet<string>
  offerIds: ReadonlySet<string>
  chapterNumbers: ReadonlySet<number>
  allowedMeaningTags?: ReadonlySet<string>
}

export function customerReferenceIssues(customer: CustomerData, lookup: AuditReferenceLookup): string[] {
  const issues: string[] = []
  const add = (message: string) => issues.push(`${customer.id}: ${message}`)

  if (customer.requiredFormulaId && !lookup.formulaIds.has(customer.requiredFormulaId))
    add(`неизвестная формула ${customer.requiredFormulaId}`)

  for (const id of customer.requiredCharacterIds ?? []) {
    if (!lookup.characterIds.has(id))
      add(`requiredCharacterIds содержит неизвестный знак ${id}`)
  }

  for (const id of customer.acceptedItemIds ?? []) {
    if (!lookup.characterIds.has(id))
      add(`acceptedItemIds содержит неизвестный знак ${id}`)
  }

  for (const id of customer.preferredItemIds ?? []) {
    if (!lookup.characterIds.has(id))
      add(`preferredItemIds содержит неизвестный знак ${id}`)
  }

  if (lookup.allowedMeaningTags) {
    for (const tag of customer.requiredMeaningTags ?? []) {
      if (!lookup.allowedMeaningTags.has(tag))
        add(`неизвестный смысловой тег ${tag}`)
    }
  }

  if (customer.campaign && !lookup.chapterNumbers.has(customer.campaign.chapter))
    add(`неизвестная глава кампании ${customer.campaign.chapter}`)

  const line = customer.studyLine

  if (line) {
    if (!line.target.trim() || !line.chinese.trim() || !line.pinyin.trim() || !line.translation.trim())
      add('studyLine содержит пустое поле')

    for (const glyph of line.target) {
      if (!lookup.characterByGlyph.has(glyph))
        add(`studyLine.target содержит неизвестный знак ${glyph}`)
    }

    const pinyinIssue = pinyinTextIssue(line.chinese, line.pinyin)

    if (pinyinIssue)
      add(`studyLine: ${pinyinIssue}`)

    const hanChinese = [...line.chinese].filter(glyph => /\p{Script=Han}/u.test(glyph)).join('')
    const hanTarget = [...line.target].filter(glyph => /\p{Script=Han}/u.test(glyph)).join('')

    if (hanTarget && !hanChinese.includes(hanTarget))
      add(`studyLine.target «${line.target}» не входит в studyLine.chinese «${line.chinese}»`)
  }

  return issues
}

export function merchantOfferReferenceIssues(offer: MerchantOfferData, lookup: AuditReferenceLookup): string[] {
  const issues: string[] = []
  const add = (message: string) => issues.push(`${offer.id}: ${message}`)

  if (!OFFER_KINDS.has(offer.kind))
    add(`неизвестный вид оффера ${offer.kind}`)

  if (!lookup.chapterNumbers.has(offer.chapter))
    add(`неизвестная глава оффера ${offer.chapter}`)

  if (offer.formulaId && !lookup.formulaIds.has(offer.formulaId))
    add(`неизвестная формула ${offer.formulaId}`)

  if (offer.scrollId && !lookup.scrollIds.has(offer.scrollId))
    add(`неизвестный свиток ${offer.scrollId}`)

  if (offer.kind === 'formula' && !offer.formulaId)
    add('оффер формулы без formulaId')

  if (offer.kind === 'scroll' && !offer.scrollId)
    add('оффер свитка без scrollId')

  for (const item of offer.items ?? []) {
    if (!lookup.characterIds.has(item.characterId))
      add(`items содержит неизвестный знак ${item.characterId}`)

    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1)
      add(`items содержит некорректное количество ${item.quantity} для ${item.characterId}`)
  }

  if (offer.kind === 'ink' && (typeof offer.inkAmount !== 'number' || !Number.isFinite(offer.inkAmount) || offer.inkAmount <= 0))
    add('чернильный оффер без положительного inkAmount')

  if (offer.kind === 'ink-capacity' && (typeof offer.inkCapacity !== 'number' || !Number.isFinite(offer.inkCapacity) || offer.inkCapacity <= 0))
    add('оффер вместимости без положительного inkCapacity')

  return issues
}

export function scrollReferenceIssues(scroll: MysteryScrollData, lookup: AuditReferenceLookup): string[] {
  const issues: string[] = [...scrollIdIssues(scroll)]
  const add = (message: string) => issues.push(`${scroll.id}: ${message}`)
  const character = lookup.characterById.get(scroll.targetCharacterId)

  if (!character) {
    add(`неизвестный targetCharacterId ${scroll.targetCharacterId}`)
  }
  else if (character.char !== scroll.char) {
    add(`char «${scroll.char}» не совпадает с каталогом «${character.char}»`)
  }

  if (!lookup.chapterNumbers.has(scroll.chapter))
    add(`неизвестная глава ${scroll.chapter}`)

  if (!scroll.title.trim() || !scroll.pinyin.trim() || !scroll.translation.trim() || !scroll.hintText.trim())
    add('пустое поле свитка')

  for (const anchor of scroll.anchors ?? []) {
    if (!lookup.characterByGlyph.has(anchor.char))
      add(`якорь содержит неизвестный знак ${anchor.char}`)
  }

  return issues
}

export function rosterReferenceIssues(roster: ChapterRosterData, lookup: AuditReferenceLookup): string[] {
  const issues: string[] = []
  const add = (message: string) => issues.push(`глава ${roster.chapter}: ${message}`)

  if (roster.fromDay > roster.toDay)
    add('fromDay больше toDay')

  for (const lesson of roster.lessons) {
    if (!Number.isSafeInteger(lesson.day) || lesson.day < roster.fromDay || lesson.day > roster.toDay)
      add(`день ${lesson.day} вне диапазона главы`)

    for (const id of lesson.characters) {
      if (!lookup.characterIds.has(id))
        add(`урок дня ${lesson.day} содержит неизвестный знак ${id}`)
    }

    if (lesson.formulaId && !lookup.formulaIds.has(lesson.formulaId))
      add(`урок дня ${lesson.day} содержит неизвестную формулу ${lesson.formulaId}`)

    if (lesson.scrollId && !lookup.scrollIds.has(lesson.scrollId))
      add(`урок дня ${lesson.day} содержит неизвестный свиток ${lesson.scrollId}`)
  }

  return issues
}

export interface FormulaReferenceLookup {
  lexemeIds: ReadonlySet<string>
  lexemeForms: ReadonlySet<string>
}

/** Проверяет ссылки слотов конструкции на роли, лексемы и формы. */
export function formulaReferenceIssues(formula: SpellFormulaDefinition, lookup: FormulaReferenceLookup): string[] {
  const issues: string[] = []
  const add = (message: string) => issues.push(`${formula.id}: ${message}`)
  const roles = new Set(formula.slots.map(slot => slot.role))

  for (const slot of formula.slots) {
    const binds = slot.bind ? (Array.isArray(slot.bind) ? slot.bind : [slot.bind]) : []

    for (const bind of binds) {
      const [targetRole, frameRole] = bind.split('.', 2)

      if (!targetRole || !roles.has(targetRole))
        add(`слот ${slot.role} ссылается на отсутствующую роль ${targetRole ?? '—'} в bind`)

      if (!frameRole)
        add(`слот ${slot.role} имеет bind без роли фрейма`)
    }

    const distinct = slot.distinctFrom
      ? (Array.isArray(slot.distinctFrom) ? slot.distinctFrom : [slot.distinctFrom])
      : []

    for (const role of distinct) {
      if (!roles.has(role))
        add(`слот ${slot.role} ссылается на отсутствующую роль ${role} в distinctFrom`)
    }

    for (const lexemeId of slot.query?.lexemeIds ?? []) {
      if (!lookup.lexemeIds.has(lexemeId))
        add(`слот ${slot.role} ссылается на неизвестную лексему ${lexemeId}`)
    }

    for (const form of slot.query?.forms ?? []) {
      if (!lookup.lexemeForms.has(form))
        add(`слот ${slot.role} ссылается на неизвестную форму ${form}`)
    }
  }

  return issues
}

export interface LessonTextValidation {
  text: string
  characterIds: string[] | null
  stencilValid: boolean
  stencilFormula: string | null
  freehandValid: boolean
  freehandFormula: string | null
  issues: string[]
}

/** Проверяет строку одновременно выбранной формулой и свободным разбором. */
export function validateLessonText(chinese: string, formulaId: string, catalog: readonly CharacterData[] = allCharacters): LessonTextValidation {
  const byGlyph = new Map(catalog.map(character => [character.char, character]))
  const text = chinese.replace(/[，。！？、,.!?\s]/g, '')
  const characterIds: string[] = []
  let unknown: string | null = null

  for (const glyph of text) {
    const character = byGlyph.get(glyph)

    if (!character) {
      unknown = glyph
      break
    }

    characterIds.push(character.id)
  }

  if (unknown) {
    return {
      text,
      characterIds: null,
      stencilValid: false,
      stencilFormula: null,
      freehandValid: false,
      freehandFormula: null,
      issues: [`неизвестный знак «${unknown}» в «${text}»`],
    }
  }

  const stencil = validateAmuletSentence(characterIds, formulaId as SpellFormulaId, catalog)
  const freehand = validateAmuletSentence(characterIds, null, catalog)
  const issues: string[] = []

  if (!stencil.valid)
    issues.push(`не проходит по выбранной формуле ${formulaId}`)
  else if (stencil.matchedFormula?.id !== formulaId)
    issues.push(`выбранная формула дала ${stencil.matchedFormula?.id ?? '—'}`)

  if (!freehand.valid)
    issues.push('не разбирается без трафарета')
  else if (freehand.matchedFormula?.id !== formulaId)
    issues.push(`без трафарета выбрана формула ${freehand.matchedFormula?.id ?? '—'}`)

  return {
    text,
    characterIds,
    stencilValid: stencil.valid,
    stencilFormula: stencil.matchedFormula?.id ?? null,
    freehandValid: freehand.valid,
    freehandFormula: freehand.matchedFormula?.id ?? null,
    issues,
  }
}

/** Проверяет данные грамматики и возвращает отчёт для CI/ручного просмотра. */
export function auditGrammar(): GrammarAuditReport {
  const errors: string[] = []
  const usedLexemes = new Set<string>()
  const lessons: LessonAuditRow[] = []
  let referenceExamples = 0
  const lookup: AuditReferenceLookup = {
    characterIds: new Set(allCharacters.map(character => character.id)),
    characterByGlyph: byGlyph,
    characterById: byId,
    formulaIds: new Set(SPELL_FORMULAS.map(formula => formula.id)),
    scrollIds: new Set(mysteryScrolls.map(scroll => scroll.id)),
    offerIds: new Set(merchantOffers.map(offer => offer.id)),
    chapterNumbers: new Set([0, ...chapterRosters.map(roster => roster.chapter)]),
  }

  for (const customer of customers)
    errors.push(...customerReferenceIssues(customer, lookup))

  for (const offer of merchantOffers)
    errors.push(...merchantOfferReferenceIssues(offer, lookup))

  for (const scroll of mysteryScrolls)
    errors.push(...scrollReferenceIssues(scroll, lookup))

  for (const roster of chapterRosters)
    errors.push(...rosterReferenceIssues(roster, lookup))

  const formulaLookup: FormulaReferenceLookup = {
    lexemeIds: new Set(lexicon.map(lexeme => lexeme.id)),
    lexemeForms: new Set(lexicon.map(lexeme => lexeme.form)),
  }

  for (const formula of SPELL_FORMULAS)
    errors.push(...formulaReferenceIssues(formula, formulaLookup))

  for (const formula of SPELL_FORMULAS) {
    for (const example of constructionLessons[formula.id].examples) {
      if (example.referenceOnly) {
        referenceExamples++
        const text = example.chinese.replace(/[，。！？、,.!?\s]/g, '')
        const pinyinIssue = pinyinTextIssue(example.chinese, example.pinyin)

        if (pinyinIssue)
          errors.push(`${formula.id}: справочный пример «${text}»: ${pinyinIssue}`)

        const characterIds = ids(text)

        if (!characterIds) {
          errors.push(`${formula.id}: неизвестный знак в справочном примере «${text}»`)
        }
        else {
          if (validateAmuletSentence(characterIds, formula.id).valid)
            errors.push(`${formula.id}: справочный пример «${text}» проходит как игровой`)

          const freehand = validateAmuletSentence(characterIds, null)

          if (freehand.valid)
            errors.push(`${formula.id}: справочный пример «${text}» разбирается без трафарета как ${freehand.matchedFormula?.id ?? '—'}`)
        }

        continue
      }

      const text = example.chinese.replace(/[，。！？、,.!?\s]/g, '')
      const pinyinIssue = pinyinTextIssue(example.chinese, example.pinyin)

      if (pinyinIssue)
        errors.push(`${formula.id}: игровой пример «${text}»: ${pinyinIssue}`)

      const characterIds = ids(text)

      if (!characterIds) {
        errors.push(`${formula.id}: неизвестный знак в учебном примере «${text}»`)
        continue
      }

      const stencil = validateAmuletSentence(characterIds, formula.id)
      const freehand = validateAmuletSentence(characterIds, null)

      if (!stencil.valid || !freehand.valid)
        errors.push(`${formula.id}: игровой пример «${text}» не проходит проверку`)

      if (stencil.valid && stencil.matchedFormula?.id !== formula.id)
        errors.push(`${formula.id}: игровой пример «${text}» выбранной формулой дал ${stencil.matchedFormula?.id ?? '—'}`)

      if (freehand.valid && freehand.matchedFormula?.id !== formula.id)
        errors.push(`${formula.id}: игровой пример «${text}» без трафарета разобран как ${freehand.matchedFormula?.id ?? '—'}`)

      const parse = evaluateFormula(characterIds.map(id => byId.get(id)!), formula)

      if (parse.valid) {
        for (const fill of parse.fills) {
          if (fill.valid && fill.lexeme)
            usedLexemes.add(fill.lexeme.id)
        }
      }

      lessons.push({
        id: `book:${formula.id}:${text}`,
        text,
        formula: formula.id,
        valid: stencil.valid,
        freehand: freehand.valid,
        freehandFormula: freehand.matchedFormula?.id ?? null,
      })
    }
  }

  for (const formula of SPELL_FORMULAS) {
    const roles = new Set(formula.slots.map(slot => slot.role))

    for (const role of templateRoles(formula.gloss)) {
      if (!roles.has(role))
        errors.push(`${formula.id}: в шаблоне глоссы роль «${role}» отсутствует в слотах`)
    }

    const pinyinIssue = pinyinTextIssue(formula.exampleChinese, formula.examplePinyin)

    if (pinyinIssue)
      errors.push(`${formula.id}: пример «${formula.exampleChinese}»: ${pinyinIssue}`)

    const characterIds = ids(formula.exampleChinese)

    if (!characterIds) {
      errors.push(`${formula.id}: в примере есть знак вне каталога`)
      continue
    }

    const result = validateAmuletSentence(characterIds, formula.id)

    if (!result.valid)
      errors.push(`${formula.id}: пример «${formula.exampleChinese}» не проходит проверку — ${result.sageFeedback}`)

    const freehand = validateAmuletSentence(characterIds, null)

    if (!freehand.valid || freehand.matchedFormula?.id !== formula.id)
      errors.push(`${formula.id}: пример «${formula.exampleChinese}» без трафарета разобран как ${freehand.matchedFormula?.id ?? '—'}`)

    const parse = evaluateFormula(characterIds.map(id => byId.get(id) ?? null), formula)

    if (parse.valid) {
      for (const fill of parse.fills) {
        if (fill.valid && fill.lexeme)
          usedLexemes.add(fill.lexeme.id)
      }
    }
  }

  for (const customer of customers) {
    if (!customer.studyLine || customer.requestKind !== 'amulet' || !customer.requiredFormulaId)
      continue

    const characterIds = ids(customer.studyLine.target)

    if (!characterIds) {
      errors.push(`${customer.id}: в строке урока есть знак вне каталога`)
      continue
    }

    const stencil = validateAmuletSentence(characterIds, customer.requiredFormulaId as SpellFormulaId)
    const freehand = validateAmuletSentence(characterIds, null)
    const formula = getSpellFormulaById(customer.requiredFormulaId)

    if (!stencil.valid)
      errors.push(`${customer.id}: «${customer.studyLine.target}» не проходит по формуле ${customer.requiredFormulaId}`)

    if (stencil.valid && stencil.matchedFormula?.id !== customer.requiredFormulaId)
      errors.push(`${customer.id}: выбранная формула дала ${stencil.matchedFormula?.id ?? '—'}`)

    if (!freehand.valid)
      errors.push(`${customer.id}: «${customer.studyLine.target}» не разбирается без трафарета`)

    if (freehand.valid && freehand.matchedFormula?.id !== customer.requiredFormulaId)
      errors.push(`${customer.id}: без трафарета разобран как ${freehand.matchedFormula?.id ?? '—'}`)

    if (!formula)
      errors.push(`${customer.id}: неизвестная формула ${customer.requiredFormulaId}`)

    const parse = formula
      ? evaluateFormula(characterIds.map(id => byId.get(id) ?? null), formula)
      : null

    if (parse?.valid) {
      for (const fill of parse.fills) {
        if (fill.valid && fill.lexeme)
          usedLexemes.add(fill.lexeme.id)
      }
    }

    lessons.push({
      id: customer.id,
      text: customer.studyLine.target,
      formula: customer.requiredFormulaId,
      valid: stencil.valid,
      freehand: freehand.valid,
      freehandFormula: freehand.matchedFormula?.id ?? null,
    })
  }

  for (const sentence of practiceSentences) {
    if (!getSpellFormulaById(sentence.formulaId))
      errors.push(`Практика: неизвестная формула ${sentence.formulaId} у «${sentence.chinese}»`)

    const pinyinIssue = pinyinTextIssue(sentence.chinese, sentence.pinyin)

    if (pinyinIssue)
      errors.push(`Практика: «${sentence.chinese}»: ${pinyinIssue}`)
  }

  for (const issue of findDuplicateNormalizedValues(practiceSentences.map(sentence => ({
    label: `практика:${sentence.formulaId}:${sentence.chinese}`,
    value: `${sentence.formulaId}:${sentence.chinese}`,
  }))))
    errors.push(`Практика: дубликат после нормализации ${issue}`)

  for (const lexeme of lexicon) {
    if (!lexeme.gloss.lemma)
      errors.push(`${lexeme.id}: пустая лемма`)

    const pinyinIssue = lexemePinyinIssue(lexeme)

    if (pinyinIssue)
      errors.push(pinyinIssue)

    errors.push(...lexemeIdIssues(lexeme))
    errors.push(...lexemePosIssues(lexeme))
  }

  for (const issue of findDuplicateNormalizedValues(lexicon.map(lexeme => ({
    label: lexeme.id,
    value: lexeme.form,
  }))))
    errors.push(`Лексикон: дубликат формы после нормализации ${issue}`)

  for (const character of allCharacters) {
    if (!character.etymology.trim())
      errors.push(`${character.id} (${character.char}): отсутствует этимология`)

    const pinyinIssue = characterPinyinIssue(character)

    if (pinyinIssue)
      errors.push(pinyinIssue)

    errors.push(...characterIdIssues(character))
    errors.push(...characterPosIssues(character))
  }

  const readingEntries = [
    ...lexicon.map(lexeme => ({ word: lexeme.form, source: `lexicon:${lexeme.id}`, pinyin: lexeme.pinyin })),
    ...COLLOCATION_BANK.map(entry => ({ word: entry.word, source: 'collocations', pinyin: entry.pinyin })),
    ...Object.entries(curatedDictionaryNotes).flatMap(([glyph, note]) => (note?.examples ?? []).map(example => ({
      word: example.chinese,
      source: `dictionary-note:${glyph}`,
      pinyin: example.pinyin,
    }))),
    ...Object.entries(dictionaryNotes).flatMap(([glyph, note]) => (note?.examples ?? []).map(example => ({
      word: example.chinese,
      source: `generated-note:${glyph}`,
      pinyin: example.pinyin,
    }))),
    ...SPELL_FORMULAS.map(formula => ({
      word: formula.exampleChinese,
      source: `formula:${formula.id}`,
      pinyin: formula.examplePinyin,
    })),
    ...Object.entries(constructionLessons).flatMap(([formulaId, lesson]) => lesson.examples.map(example => ({
      word: example.chinese,
      source: `lesson:${formulaId}`,
      pinyin: example.pinyin,
    }))),
    ...practiceSentences.map(sentence => ({
      word: sentence.chinese,
      source: `practice:${sentence.formulaId}`,
      pinyin: sentence.pinyin,
    })),
    ...customers.flatMap(customer => customer.studyLine
      ? [{ word: customer.studyLine.chinese, source: `study:${customer.id}`, pinyin: customer.studyLine.pinyin }]
      : []),
  ]

  for (const conflict of findReadingConflicts(readingEntries))
    errors.push(`Конфликт чтений: ${conflict}`)

  const MIN_ORDERS = 5
  const MIN_SCRAMBLED = 6
  const MIN_PRACTICE = 8
  const MIN_PLAYABLE = 8
  const coverage = SPELL_FORMULAS.map((formula): FormulaCoverageRow => {
    const roles = formula.slots.map(slot => slot.role)
    const fixedGlyphs = formula.slots.flatMap(slot => slot.fixedForm ? [slot.fixedForm] : [])
    const maxWidth = formula.slots.reduce((sum, slot) => sum + slotMaxWidth(slot), 0)
    const minWidth = formula.slots.reduce((sum, slot) => sum + (slot.optional ? 0 : slotMinWidth(slot)), 0)
    const orders = customers.filter(customer => customer.phraseRequest && customer.requiredFormulaId === formula.id).length
    const studies = customers.filter(customer => customer.studyLine && customer.requiredFormulaId === formula.id).length
    const scrambled = SCRAMBLED_AMULET_TEMPLATES.filter(template => template.formulaId === formula.id).length
    const practice = practiceSentences.filter(sentence => sentence.formulaId === formula.id).length
    const playableExamples = constructionLessons[formula.id].examples.filter(example => !example.referenceOnly).length
    const referenceExamples = constructionLessons[formula.id].examples.filter(example => example.referenceOnly).length
    const rosterLessons = chapterRosters.flatMap(roster => roster.lessons
      .filter(lesson => lesson.formulaId === formula.id)
      .map(lesson => `глава ${roster.chapter}, день ${lesson.day}`))
    const progressionGrants = progressionPlan
      .filter(step => step.grants?.formula === formula.id)
      .map(step => step.id)
    const offers = merchantOffers.filter(offer => offer.kind === 'formula' && offer.formulaId === formula.id)
    const offer = offers.length === 1 ? offers[0]! : null
    const unlockReachable = Boolean(offer)
      && offer!.chapter >= 1
      && lookup.chapterNumbers.has(offer!.chapter)
      && offer!.minReputation === formula.minReputation
      && offer!.priceCopper === formula.priceCopper
    const unlock = {
      offerId: offer?.id ?? null,
      chapter: offer?.chapter ?? null,
      minReputation: offer?.minReputation ?? null,
      priceCopper: offer?.priceCopper ?? null,
      reachable: unlockReachable,
    }

    if (formula.slots.length === 0)
      errors.push(`${formula.id}: в формуле нет слотов`)

    if (new Set(roles).size !== roles.length)
      errors.push(`${formula.id}: роли слотов повторяются`)

    if (maxWidth > MAX_AMULET_SLOTS)
      errors.push(`${formula.id}: ширина формулы ${maxWidth} больше MAX_AMULET_SLOTS=${MAX_AMULET_SLOTS}`)

    for (const glyph of fixedGlyphs) {
      if (!byGlyph.has(glyph))
        errors.push(`${formula.id}: фиксированный знак «${glyph}» отсутствует в каталоге`)
    }

    if (formula.chapter !== null && !lookup.chapterNumbers.has(formula.chapter))
      errors.push(`${formula.id}: глава формулы ${formula.chapter} отсутствует в ростерах`)

    if (offers.length === 0)
      errors.push(`${formula.id}: нет предложения торговца для разблокировки`)

    if (offers.length > 1)
      errors.push(`${formula.id}: несколько предложений торговца (${offers.map(item => item.id).join(', ')})`)

    if (offer) {
      if (offer.chapter < 1 || !lookup.chapterNumbers.has(offer.chapter))
        errors.push(`${formula.id}: предложение ${offer.id} ссылается на недостижимую главу ${offer.chapter}`)

      if (offer.minReputation !== formula.minReputation)
        errors.push(`${formula.id}: репутация оффера ${offer.minReputation} не совпадает с формулой ${formula.minReputation}`)

      if (offer.priceCopper !== formula.priceCopper)
        errors.push(`${formula.id}: цена оффера ${offer.priceCopper} не совпадает с формулой ${formula.priceCopper}`)
    }

    if (orders < MIN_ORDERS)
      errors.push(`${formula.id}: смысловых заказов ${orders}, минимум ${MIN_ORDERS}`)

    if (scrambled < MIN_SCRAMBLED)
      errors.push(`${formula.id}: перепутанных амулетов ${scrambled}, минимум ${MIN_SCRAMBLED}`)

    if (practice < MIN_PRACTICE)
      errors.push(`${formula.id}: практических предложений ${practice}, минимум ${MIN_PRACTICE}`)

    if (playableExamples < MIN_PLAYABLE)
      errors.push(`${formula.id}: игровых примеров ${playableExamples}, минимум ${MIN_PLAYABLE}`)

    return {
      formula: formula.id,
      slots: formula.slots.length,
      roles,
      fixedGlyphs,
      minWidth,
      maxWidth,
      orders,
      studies,
      scrambled,
      practice,
      playableExamples,
      referenceExamples,
      rosterLessons,
      progressionGrants,
      unlock,
    }
  })
  const thematicOrders = customers.filter(customer => customer.phraseRequest).length
  const totals = {
    collocations: COLLOCATION_BANK.length,
    customers: customers.length,
    thematicOrders,
    scrambled: SCRAMBLED_AMULET_TEMPLATES.length,
    practiceSentences: practiceSentences.length,
  }

  if (lexicon.length < 1850)
    errors.push(`Лексикон: ${lexicon.length} записей, минимум 1850`)

  if (COLLOCATION_BANK.length < 1800)
    errors.push(`Словосочетания: ${COLLOCATION_BANK.length}, минимум 1800`)

  if (customers.length < 700)
    errors.push(`Покупатели и заказы: ${customers.length}, минимум 700`)

  if (thematicOrders < 280)
    errors.push(`Смысловые заказы: ${thematicOrders}, минимум 280`)

  return {
    formulas: SPELL_FORMULAS.length,
    lexemes: lexicon.length,
    lessons,
    referenceExamples,
    lessonLexemes: lexicon.filter(lexeme => usedLexemes.has(lexeme.id)).map(lexeme => lexeme.id),
    practiceLexemes: lexicon.filter(lexeme => !usedLexemes.has(lexeme.id)).map(lexeme => lexeme.id),
    coverage,
    totals,
    errors,
  }
}
