import type { SpellFormulaId } from '../entities/amulet'
import type { AuditReferenceLookup } from './grammar-audit'
import { allCharacters, chapterRosters, COLLOCATION_BANK, constructionLessons, curatedDictionaryNotes, customers, dictionaryNotes, lexicon, meaningTags, merchantOffers, mysteryScrolls, practiceSentences, SCRAMBLED_AMULET_TEMPLATES, VISUAL_LOOKALIKE_PAIRS } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import tier0Additions from '../../../../data/src/characters/tiers/scroll-study/tier0-additions.json'
import tier3Additions from '../../../../data/src/characters/tiers/scroll-study/tier3-additions.json'
import { getCharacterMeaningTags } from '../../economy/services/trade-service'
import {
  auditGrammar,
  characterIdIssues,
  characterPinyinIssue,
  characterPosIssues,
  customerReferenceIssues,
  findDuplicateNormalizedValues,
  findReadingConflicts,
  formulaReferenceIssues,
  lexemeIdIssues,
  lexemePinyinIssue,
  lexemePosIssues,
  merchantOfferReferenceIssues,
  pinyinTextIssue,
  residentCustomerIdIssues,
  rosterReferenceIssues,
  scrambledIdIssues,
  scrollIdIssues,
  scrollReferenceIssues,
  validateLessonText,
} from './grammar-audit'
import { getSpellFormulaById, MAX_AMULET_SLOTS, SPELL_FORMULAS, validateAmuletSentence } from './grammar-service'
import { canBuildRequestedPhrase } from './phrase-request'

const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const byId = new Map(allCharacters.map(character => [character.id, character]))

const KNOWN_POS = new Set([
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

const KNOWN_SEM = new Set([
  'ageable',
  'food',
  'liquid',
  'water',
  'tea',
  'motion',
  'stative',
  'negation',
  'stationery',
  'craft',
  'utensil',
  'clothing',
  'animal',
  'plant',
  'transport',
  'family',
  'education',
  'market',
  'home',
  'landscape',
  'travel',
  'fruit',
  'drinkware',
  'meal',
  'profession',
  'weather-view',
  'health',
  'art',
  'history',
  'cinema',
  'music',
  'person',
  'place',
  'precipitation',
  'readable',
  'sized',
  'tall',
  'temperature',
  'thing',
  'time',
  'visual',
  'weather',
])

function ids(text: string): string[] {
  return [...text].map((glyph) => {
    const character = byGlyph.get(glyph)

    if (!character)
      throw new Error(`В каталоге нет знака ${glyph}`)

    return character.id
  })
}

function amuletCustomers() {
  return customers.filter(customer =>
    customer.studyLine
    && customer.requestKind === 'amulet'
    && customer.requiredFormulaId)
}

const HAN_CHARACTERS = /\p{Script=Han}/gu
const PINYIN_PUNCTUATION = /[，。！？、,.!?;:；：…—\-\s'’·]/g
const REQUIRED_GLOSS_FORMS: Record<string, readonly string[]> = {
  adjective: ['predM', 'predF', 'predN', 'predPl', 'comp'],
  adverb: ['adv'],
  measure: ['nom'],
  modal_verb: ['pres1', 'pres2', 'pres3'],
  noun: ['nom', 'gen', 'dat', 'acc'],
  pronoun: ['nom', 'acc'],
  time_word: ['adv'],
  verb: ['inf', 'infModal', 'pres1', 'pres2', 'pres3', 'pastM', 'pastF'],
}
const META_GLOSS_FORMS = new Set(['numberGroup', 'tense'])
const INDECLINABLE_NOUNS = new Set(['бюро', 'кафе', 'кофе', 'купе', 'метро', 'меню', 'му', 'такси', 'тофу', 'цзинь', 'цзунцзы'])

function hanCount(text: string): number {
  return text.match(HAN_CHARACTERS)?.length ?? 0
}

function pinyinSyllables(pinyin: string): string[] {
  const compact = pinyin.toLowerCase().replace(/ü/g, 'v').replace(/u:/g, 'v').replace(PINYIN_PUNCTUATION, '')
  const syllables = compact.match(/[a-z]+[1-5]/g) ?? []

  expect(syllables.join(''), `неразобранный пиньинь: ${pinyin}`).toBe(compact)

  return syllables
}

function normalizeReading(pinyin: string): string {
  return pinyin.toLowerCase().replace(/ü/g, 'v').replace(/u:/g, 'v').replace(PINYIN_PUNCTUATION, '')
}

function readingVariants(pinyin: string): string[] {
  return pinyin.split(/[/|]/).map(part => normalizeReading(part)).filter(Boolean)
}

function normalizedCyrillic(value: string): string {
  return value.trim().toLowerCase().replace(/ё/g, 'е')
}

function checkPinyinText(label: string, chinese: string, pinyin: string): void {
  const expected = hanCount(chinese)
  const syllables = pinyinSyllables(pinyin)

  expect({
    label,
    chinese,
    pinyin,
    syllables: syllables.length,
    characters: expected,
  }).toEqual({
    label,
    chinese,
    pinyin,
    syllables: expected,
    characters: expected,
  })
}

function referenceLookup(): AuditReferenceLookup {
  return {
    characterIds: new Set(allCharacters.map(character => character.id)),
    characterByGlyph: new Map(allCharacters.map(character => [character.char, character])),
    characterById: new Map(allCharacters.map(character => [character.id, character])),
    formulaIds: new Set(SPELL_FORMULAS.map(formula => formula.id)),
    scrollIds: new Set(mysteryScrolls.map(scroll => scroll.id)),
    offerIds: new Set(merchantOffers.map(offer => offer.id)),
    chapterNumbers: new Set([0, ...chapterRosters.map(roster => roster.chapter)]),
    allowedMeaningTags: new Set([
      ...meaningTags.map(tag => tag.id),
      ...allCharacters.flatMap(character => getCharacterMeaningTags(character)),
    ]),
  }
}

describe('Grammar data audit', () => {
  it('describes semantic phrase orders with real formulas and roles', () => {
    const orders = customers.filter(customer => customer.phraseRequest)

    expect(orders.length).toBeGreaterThanOrEqual(3)

    for (const order of orders) {
      const formula = getSpellFormulaById(order.requiredFormulaId as SpellFormulaId)

      expect(formula, order.id).toBeDefined()
      expect(order.requiredCharacterIds?.length ?? 0, order.id).toBeGreaterThan(0)

      for (const sem of order.phraseRequest?.sem ?? [])
        expect(KNOWN_SEM.has(sem), `${order.id}: ${sem}`).toBe(true)

      for (const role of order.phraseRequest?.roles ?? [])
        expect(formula!.slots.some(slot => slot.role === role), `${order.id}: ${role}`).toBe(true)
    }
  })

  it('keeps all customer IDs unique and thematic requests solvable', () => {
    expect(new Set(customers.map(customer => customer.id)).size).toBe(customers.length)

    const knownIds = allCharacters.map(character => character.id)
    const thematicOrders = customers.filter(customer => customer.phraseRequest)

    expect(thematicOrders.length).toBeGreaterThanOrEqual(200)
    expect(new Set(thematicOrders.map(order => order.requiredFormulaId)).size).toBe(SPELL_FORMULAS.length)

    for (const customer of thematicOrders) {
      const formula = getSpellFormulaById(customer.requiredFormulaId!)!

      expect(canBuildRequestedPhrase(customer.phraseRequest!, formula, knownIds), customer.id).toBe(true)

      // Resident orders carry the signs of one valid example, not an exact required sentence.
      if (customer.id.startsWith('NPC-theme-'))
        expect(canBuildRequestedPhrase(customer.phraseRequest!, formula, customer.requiredCharacterIds!), customer.id).toBe(true)
    }
  })

  it('links each formula to one merchant offer and a lesson', () => {
    expect(new Set(merchantOffers.map(offer => offer.id)).size).toBe(merchantOffers.length)

    for (const formula of SPELL_FORMULAS) {
      const offers = merchantOffers.filter(offer => offer.formulaId === formula.id)

      expect(offers, formula.id).toHaveLength(1)
      expect(offers[0]?.priceCopper, formula.id).toBe(formula.priceCopper)
      expect(offers[0]?.minReputation, formula.id).toBe(formula.minReputation)
      expect(constructionLessons[formula.id].examples.length, formula.id).toBeGreaterThan(0)
    }
  })

  it('keeps collocations and lookalike pairs unique and addressable', () => {
    expect(lexicon.length).toBeGreaterThanOrEqual(1850)
    expect(COLLOCATION_BANK.length).toBeGreaterThanOrEqual(1800)
    expect(VISUAL_LOOKALIKE_PAIRS.length).toBeGreaterThanOrEqual(900)
    expect(new Set(COLLOCATION_BANK.map(entry => entry.word)).size).toBe(COLLOCATION_BANK.length)
    expect(new Set(VISUAL_LOOKALIKE_PAIRS.map(pair => `${pair.authenticChar}:${pair.fakeChar}`)).size).toBe(VISUAL_LOOKALIKE_PAIRS.length)
    expect(new Set(VISUAL_LOOKALIKE_PAIRS.map(pair => pair.hint)).size).toBe(VISUAL_LOOKALIKE_PAIRS.length)

    for (const entry of COLLOCATION_BANK) {
      expect([...entry.word]).toHaveLength(2)
      expect([...entry.word].every(glyph => byGlyph.has(glyph)), entry.word).toBe(true)
      expect(entry.pinyin.length).toBeGreaterThan(0)
      expect(entry.pinyin.match(/[1-5]/g)?.length, entry.word).toBe(2)
      expect(entry.translation.length).toBeGreaterThan(0)
    }

    for (const pair of VISUAL_LOOKALIKE_PAIRS) {
      expect(pair.authenticChar).not.toBe(pair.fakeChar)
      expect(byGlyph.has(pair.authenticChar) && byGlyph.has(pair.fakeChar), pair.hint).toBe(true)
      expect(pair.hint.length).toBeGreaterThan(0)
    }
  })

  it('checks individual dictionary examples against the catalog and their pinyin', () => {
    expect(Object.keys(curatedDictionaryNotes).length).toBeGreaterThanOrEqual(650)

    const earlyGlyphs = new Set(allCharacters
      .filter(character => character.hskLevel && character.hskLevel <= 3)
      .map(character => character.char))

    for (const glyph of earlyGlyphs)
      expect(curatedDictionaryNotes[glyph], glyph).toBeDefined()

    for (const [glyph, note] of Object.entries(dictionaryNotes)) {
      expect(byGlyph.has(glyph), glyph).toBe(true)

      for (const example of note?.examples ?? []) {
        const characters: string[] = example.chinese.match(/\p{Script=Han}/gu) ?? []
        expect(characters.includes(glyph), example.chinese).toBe(true)
        expect(characters.every(character => byGlyph.has(character)), example.chinese).toBe(true)
        expect(example.pinyin.match(/[1-5]/g)?.length, example.chinese).toBe(characters.length)
      }
    }
  })

  it('keeps readings consistent between dictionary notes and phrase catalogs', () => {
    const normalize = (value: string) => value.replace(/\s+/g, '')
    const knownReadings = new Map<string, Set<string>>()

    for (const lexeme of lexicon) {
      const readings = knownReadings.get(lexeme.form) ?? new Set<string>()
      readings.add(normalize(lexeme.pinyin))
      knownReadings.set(lexeme.form, readings)
    }

    for (const entry of COLLOCATION_BANK) {
      const readings = knownReadings.get(entry.word) ?? new Set<string>()
      readings.add(normalize(entry.pinyin))
      knownReadings.set(entry.word, readings)
    }

    let checked = 0

    for (const [glyph, note] of Object.entries(curatedDictionaryNotes)) {
      for (const example of note?.examples ?? []) {
        const readings = knownReadings.get(example.chinese)

        if (!readings)
          continue

        checked += 1
        expect(readings.has(normalize(example.pinyin)), `${glyph}: ${example.chinese} — ${example.pinyin}`).toBe(true)
      }
    }

    expect(checked).toBeGreaterThan(100)
  })

  it('matches Han character and pinyin syllable counts in every example', () => {
    let checked = 0

    for (const [glyph, note] of Object.entries(curatedDictionaryNotes)) {
      for (const example of note?.examples ?? []) {
        checkPinyinText(`curated:${glyph}`, example.chinese, example.pinyin)
        checked += 1
      }
    }

    for (const [glyph, note] of Object.entries(dictionaryNotes)) {
      for (const example of note?.examples ?? []) {
        checkPinyinText(`dictionary:${glyph}`, example.chinese, example.pinyin)
        checked += 1
      }
    }

    for (const entry of COLLOCATION_BANK) {
      checkPinyinText('collocation', entry.word, entry.pinyin)
      checked += 1
    }

    for (const sentence of practiceSentences) {
      checkPinyinText(`practice:${sentence.formulaId}`, sentence.chinese, sentence.pinyin)
      checked += 1
    }

    for (const formula of SPELL_FORMULAS) {
      checkPinyinText(`formula:${formula.id}`, formula.exampleChinese, formula.examplePinyin)
      checked += 1
    }

    for (const [formulaId, lesson] of Object.entries(constructionLessons)) {
      for (const example of lesson.examples) {
        checkPinyinText(`lesson:${formulaId}`, example.chinese, example.pinyin)
        checked += 1
      }
    }

    expect(checked).toBeGreaterThan(5000)
  })

  it('rejects unmarked reading conflicts across lexicon, collocations and authored notes', () => {
    interface ReadingEntry { source: string, raw: string, readings: string[] }
    const groups = new Map<string, ReadingEntry[]>()

    function add(word: string, source: string, raw: string): void {
      const list = groups.get(word) ?? []
      list.push({ source, raw, readings: readingVariants(raw) })
      groups.set(word, list)
    }

    for (const lexeme of lexicon)
      add(lexeme.form, `lexicon:${lexeme.id}`, lexeme.pinyin)

    for (const entry of COLLOCATION_BANK)
      add(entry.word, 'collocations', entry.pinyin)

    for (const [glyph, note] of Object.entries(curatedDictionaryNotes)) {
      for (const example of note?.examples ?? [])
        add(example.chinese, `dictionary-note:${glyph}`, example.pinyin)
    }

    for (const [glyph, note] of Object.entries(dictionaryNotes)) {
      for (const example of note?.examples ?? [])
        add(example.chinese, `generated-note:${glyph}`, example.pinyin)
    }

    expect(groups.size).toBeGreaterThan(1000)

    for (const [word, entries] of groups) {
      const readings = new Set(entries.flatMap(entry => entry.readings))

      if (readings.size <= 1)
        continue

      const marked = entries.filter(entry => /[/|]/.test(entry.raw))
      const allowed = new Set(marked.flatMap(entry => entry.readings))
      const description = entries.map(entry => `${entry.source}=${entry.raw}`).join('; ')

      expect(marked.length, `unmarked reading conflict for ${word}: ${description}`).toBeGreaterThan(0)

      for (const reading of readings)
        expect(allowed.has(reading), `unmarked reading ${reading} for ${word}: ${description}`).toBe(true)
    }
  })

  it('covers HSK 1–3 with complete, non-duplicated dictionary notes and no stub fields', () => {
    const entries = Object.entries(curatedDictionaryNotes)
    const earlyGlyphs = new Set(allCharacters
      .filter(character => character.hskLevel && character.hskLevel <= 3)
      .map(character => character.char))
    const grammarOwners = new Map<string, string[]>()
    const placeholder = /(?:^|\s)(?:TODO|TBD|placeholder|заглушка|undefined|null)(?:\s|$)|^(?:Изучай чтение|Самостоятельное употребление:)/i
    const structureKinds = new Set(['compound-ideograph', 'ideograph', 'phonosemantic', 'pictograph'])

    expect(entries).toHaveLength(660)
    expect(earlyGlyphs.size).toBeGreaterThan(600)

    for (const glyph of earlyGlyphs)
      expect(curatedDictionaryNotes[glyph], `missing HSK 1–3 note for ${glyph}`).toBeDefined()

    for (const [glyph, note] of entries) {
      expect(byGlyph.has(glyph), `unknown note glyph ${glyph}`).toBe(true)
      expect(note, `empty note ${glyph}`).toBeDefined()

      const grammar = note!.grammar?.trim() ?? ''
      expect(grammar.length, `empty/short grammar for ${glyph}`).toBeGreaterThanOrEqual(15)
      expect(grammar, `stub grammar for ${glyph}`).not.toMatch(placeholder)

      const owners = grammarOwners.get(grammar) ?? []
      owners.push(glyph)
      grammarOwners.set(grammar, owners)

      for (const role of note!.grammarRoles ?? [])
        expect(role.trim().length, `empty grammar role for ${glyph}`).toBeGreaterThan(0)

      const examples = note!.examples ?? []
      expect(examples.length, `missing examples for ${glyph}`).toBeGreaterThan(0)
      const exampleTexts = new Set<string>()

      for (const example of examples) {
        expect(example.chinese.trim().length, `empty example chinese for ${glyph}`).toBeGreaterThan(0)
        expect(example.pinyin.trim().length, `empty example pinyin for ${glyph}:${example.chinese}`).toBeGreaterThan(0)
        expect(example.translation.trim().length, `empty example translation for ${glyph}:${example.chinese}`).toBeGreaterThan(0)
        expect(example.translation, `stub translation for ${glyph}:${example.chinese}`).not.toMatch(placeholder)
        expect([...example.chinese].includes(glyph), `example for ${glyph} lacks the glyph: ${example.chinese}`).toBe(true)
        expect(exampleTexts.has(example.chinese), `duplicate example ${glyph}:${example.chinese}`).toBe(false)
        exampleTexts.add(example.chinese)
      }

      if (note!.structure) {
        const structure = note!.structure

        expect(structure.note.trim().length, `empty structure note for ${glyph}`).toBeGreaterThanOrEqual(10)

        if (structure.kind)
          expect(structureKinds.has(structure.kind), `unknown structure kind for ${glyph}`).toBe(true)

        for (const part of structure.parts ?? [])
          expect(part.trim().length, `empty structure part for ${glyph}`).toBeGreaterThan(0)

        if (structure.semantic) {
          expect(structure.semantic.glyph.trim().length, `empty semantic glyph for ${glyph}`).toBeGreaterThan(0)
          expect(structure.semantic.meaning.trim().length, `empty semantic meaning for ${glyph}`).toBeGreaterThan(0)
        }

        if (structure.phonetic) {
          expect(structure.phonetic.glyph.trim().length, `empty phonetic glyph for ${glyph}`).toBeGreaterThan(0)
          expect(structure.phonetic.pinyin.trim().length, `empty phonetic pinyin for ${glyph}`).toBeGreaterThan(0)
        }
      }
    }

    for (const [grammar, owners] of grammarOwners)
      expect(owners.length, `duplicate grammar text shared by ${owners.join(', ')}: ${grammar}`).toBe(1)
  })

  it('validates Russian declension forms for every lexeme', () => {
    const idsSeen = new Set<string>()
    const formsSeen = new Set<string>()

    expect(lexicon.length).toBeGreaterThanOrEqual(1850)

    for (const lexeme of lexicon) {
      expect(idsSeen.has(lexeme.id), `duplicate lexeme id ${lexeme.id}`).toBe(false)
      idsSeen.add(lexeme.id)
      expect(formsSeen.has(lexeme.form), `duplicate lexeme form ${lexeme.form}`).toBe(false)
      formsSeen.add(lexeme.form)

      const lemma = lexeme.gloss.lemma?.trim() ?? ''
      expect(lemma.length, `empty lemma for ${lexeme.id}`).toBeGreaterThan(0)
      expect(lexeme.gloss.forms && Object.keys(lexeme.gloss.forms).length > 0, `no gloss forms for ${lexeme.id}`).toBe(true)

      for (const [key, value] of Object.entries(lexeme.gloss.forms)) {
        expect(typeof value, `non-string form ${lexeme.id}.${key}`).toBe('string')
        expect(value.trim().length, `empty form ${lexeme.id}.${key}`).toBeGreaterThan(0)
        expect(value, `padded form ${lexeme.id}.${key}`).toBe(value.trim())
        expect(value, `double spaces in ${lexeme.id}.${key}`).not.toMatch(/\s{2,}/)

        if (!META_GLOSS_FORMS.has(key)) {
          expect(value, `non-Cyrillic form ${lexeme.id}.${key}=${value}`).toMatch(/\p{Script=Cyrillic}/u)
          expect(value, `latin/digits in Russian form ${lexeme.id}.${key}=${value}`).not.toMatch(/[A-Z0-9\u4E00-\u9FFF]/i)
          expect(value, `punctuation in Russian form ${lexeme.id}.${key}=${value}`).not.toMatch(/[;,]/)
        }
      }

      for (const pos of lexeme.pos) {
        const required = pos === 'adverb' && lexeme.sem.includes('negation')
          ? ['neg']
          : REQUIRED_GLOSS_FORMS[pos] ?? []

        for (const key of required)
          expect(lexeme.gloss.forms[key]?.trim().length, `missing form ${lexeme.id}.${key} for ${pos}`).toBeGreaterThan(0)
      }

      if (lexeme.pos.includes('noun')) {
        const forms = lexeme.gloss.forms
        const nom = forms.nom?.trim() ?? ''
        const gen = forms.gen?.trim() ?? ''
        const dat = forms.dat?.trim() ?? ''
        const acc = forms.acc?.trim() ?? ''

        expect(normalizedCyrillic(lemma), `noun lemma/nom mismatch ${lexeme.id}: ${lemma} / ${nom}`).toBe(normalizedCyrillic(nom))
        expect(lemma, `punctuation in noun lemma ${lexeme.id}`).not.toMatch(/[;,()]/)

        for (const value of [nom, gen, dat, acc])
          expect(value, `punctuation in noun form ${lexeme.id}`).not.toMatch(/[;,()]/)

        const unique = new Set([nom, gen, dat, acc].map(normalizedCyrillic))

        if (unique.size === 1)
          expect(INDECLINABLE_NOUNS.has(normalizedCyrillic(lemma)), `repeated undeclined forms for ${lexeme.id}: ${lemma}`).toBe(true)
      }
    }
  })

  it('provides a meaningful etymology for every catalog character', () => {
    const placeholder = /(?:^|\s)(?:TODO|TBD|placeholder|заглушка|undefined|null)(?:\s|$)/i

    expect(allCharacters.length).toBeGreaterThanOrEqual(3400)

    for (const character of allCharacters) {
      const etymology = character.etymology.trim()

      expect(etymology.length, `missing/short etymology for ${character.char} (${character.id})`).toBeGreaterThanOrEqual(12)
      expect(etymology, `stub etymology for ${character.char}`).not.toMatch(placeholder)
      expect(etymology, `etymology repeats translation for ${character.char}`).not.toBe(character.translation.trim())
    }
  })

  it('keeps minimum playable coverage for every construction', () => {
    expect(customers.length).toBeGreaterThanOrEqual(700)
    expect(COLLOCATION_BANK.length).toBeGreaterThanOrEqual(1800)
    expect(lexicon.length).toBeGreaterThanOrEqual(1850)

    const thematicOrders = customers.filter(customer => customer.phraseRequest)
    expect(thematicOrders.length).toBeGreaterThanOrEqual(280)

    for (const formula of SPELL_FORMULAS) {
      const orders = thematicOrders.filter(order => order.requiredFormulaId === formula.id)
      const scrambled = SCRAMBLED_AMULET_TEMPLATES.filter(template => template.formulaId === formula.id)
      const practice = practiceSentences.filter(sentence => sentence.formulaId === formula.id)
      const playable = constructionLessons[formula.id].examples.filter(example => !example.referenceOnly)

      expect(orders.length, `${formula.id}: semantic orders`).toBeGreaterThanOrEqual(5)
      expect(scrambled.length, `${formula.id}: scrambled amulets`).toBeGreaterThanOrEqual(6)
      expect(practice.length, `${formula.id}: practice sentences`).toBeGreaterThanOrEqual(8)
      expect(playable.length, `${formula.id}: playable lessons`).toBeGreaterThanOrEqual(8)
    }

    const report = auditGrammar()
    expect(report.coverage).toHaveLength(SPELL_FORMULAS.length)
    expect(report.errors).toEqual([])

    for (const row of report.coverage) {
      expect(row.slots, row.formula).toBeGreaterThan(0)
      expect(row.roles, row.formula).toHaveLength(row.slots)
      expect(row.maxWidth, row.formula).toBeLessThanOrEqual(MAX_AMULET_SLOTS)
      expect(row.maxWidth, row.formula).toBeGreaterThanOrEqual(row.minWidth)
      expect(row.studies, row.formula).toBeGreaterThan(0)
      expect(row.unlock.offerId, row.formula).toBeTruthy()
      expect(row.unlock.reachable, row.formula).toBe(true)
      expect(row.unlock.chapter, row.formula).toBeGreaterThanOrEqual(1)
    }
  })

  it('keeps every playable example valid and distinct within its construction', () => {
    expect(practiceSentences.length).toBeGreaterThanOrEqual(250)
    const keys = new Set<string>()

    for (const sentence of practiceSentences) {
      const key = `${sentence.formulaId}:${sentence.chinese}`
      expect(keys.has(key), key).toBe(false)
      keys.add(key)
      expect(sentence.pinyin.match(/[1-5]/g)?.length, key).toBe([...sentence.chinese].length)
      expect(validateAmuletSentence(ids(sentence.chinese), sentence.formulaId).valid, key).toBe(true)
    }

    for (const formula of SPELL_FORMULAS) {
      const lesson = constructionLessons[formula.id]
      const playable = lesson.examples.filter(example => !example.referenceOnly)
      expect(playable.length, formula.id).toBeGreaterThanOrEqual(6)

      for (const example of lesson.examples) {
        const characters: string[] = example.chinese.match(/\p{Script=Han}/gu) ?? []
        expect(example.pinyin.match(/[1-5]/g)?.length, `${formula.id}: ${example.chinese}`).toBe(characters.length)

        const stencil = validateAmuletSentence(ids(characters.join('')), formula.id)
        expect(stencil.valid, `${formula.id}: ${example.chinese}`).toBe(!example.referenceOnly)

        if (example.referenceOnly) {
          expect(validateAmuletSentence(ids(characters.join('')), null).valid, `${formula.id}: справочный пример «${example.chinese}» не должен быть игровым`).toBe(false)
        }
      }
    }
  })

  it('checks the original and swapped order of every counterfeit amulet', () => {
    expect(SCRAMBLED_AMULET_TEMPLATES.length).toBeGreaterThanOrEqual(335)
    expect(new Set(SCRAMBLED_AMULET_TEMPLATES.map(template => template.id)).size).toBe(SCRAMBLED_AMULET_TEMPLATES.length)
    expect(new Set(SCRAMBLED_AMULET_TEMPLATES.map(template => template.correctChars.join(''))).size).toBe(SCRAMBLED_AMULET_TEMPLATES.length)

    for (const template of SCRAMBLED_AMULET_TEMPLATES) {
      expect(template.formulaId, template.id).toBeDefined()
      expect(getSpellFormulaById(template.formulaId!), template.id).toBeDefined()
      expect(template.correctChars.every(glyph => byGlyph.has(glyph)), template.id).toBe(true)
      expect(template.scrambledChars, template.id).toHaveLength(template.correctChars.length)
      expect([...template.scrambledChars].sort(), template.id).toEqual([...template.correctChars].sort())
      expect(template.translation.trim().length, template.id).toBeGreaterThan(0)
      expect(template.explanation.trim().length, template.id).toBeGreaterThan(0)

      const [a, b] = template.swapIndices
      expect(a).toBeLessThan(b)
      expect(a).toBeGreaterThanOrEqual(0)
      expect(b).toBeLessThan(template.correctChars.length)
      expect(template.correctChars[a], template.id).not.toBe(template.correctChars[b])

      const repaired = [...template.scrambledChars]
      const previous = repaired[a]!
      repaired[a] = repaired[b]!
      repaired[b] = previous
      expect(repaired, template.id).toEqual([...template.correctChars])

      expect(validateAmuletSentence(ids(repaired.join('')), template.formulaId ?? null).valid, template.id).toBe(true)
      expect(validateAmuletSentence(ids(repaired.join('')), null).valid, template.id).toBe(true)
      expect(validateAmuletSentence(ids(repaired.join('')), null).matchedFormula?.id, template.id).toBe(template.formulaId)
      expect(validateAmuletSentence(ids(template.scrambledChars.join('')), null).valid, template.id).toBe(false)
      expect(validateAmuletSentence(ids(template.scrambledChars.join('')), template.formulaId ?? null).valid, template.id).toBe(false)
    }
  })

  it('keeps every construction self-consistent', () => {
    const idsSeen = new Set<string>()

    expect(SPELL_FORMULAS.length).toBeGreaterThanOrEqual(45)
    expect(SPELL_FORMULAS.filter(formula => formula.kind === 'base').length).toBeGreaterThanOrEqual(21)
    expect(SPELL_FORMULAS.filter(formula => formula.kind === 'campaign')).toHaveLength(9)
    expect(MAX_AMULET_SLOTS).toBe(9)

    for (const formula of SPELL_FORMULAS) {
      expect(idsSeen.has(formula.id)).toBe(false)
      idsSeen.add(formula.id)

      expect(formula.gloss.length).toBeGreaterThan(0)
      expect(formula.exampleChinese.length).toBeGreaterThan(0)
      expect(formula.chapter === null || Number.isInteger(formula.chapter)).toBe(true)
      expect(['base', 'campaign']).toContain(formula.kind)

      const roles = new Set<string>()
      const allRoles = new Set(formula.slots.map(slot => slot.role))

      formula.slots.forEach((slot, index) => {
        expect(slot.index).toBe(index)
        expect(slot.role.length).toBeGreaterThan(0)
        expect(roles.has(slot.role)).toBe(false)
        roles.add(slot.role)

        if (slot.fixedForm) {
          expect(slot.query).toBeUndefined()
          expect(byGlyph.has(slot.fixedForm)).toBe(true)
        }
        else {
          expect(Boolean(slot.query)).toBe(true)
        }

        for (const pos of slot.query?.pos ?? [])
          expect(KNOWN_POS.has(pos)).toBe(true)

        for (const sem of slot.query?.sem ?? [])
          expect(KNOWN_SEM.has(sem)).toBe(true)

        for (const bind of slot.bind ? (Array.isArray(slot.bind) ? slot.bind : [slot.bind]) : []) {
          const [targetRole, frameRole] = bind.split('.', 2)
          expect(allRoles.has(targetRole!)).toBe(true)
          expect(frameRole?.length).toBeGreaterThan(0)
        }
      })
    }
  })

  it('validates every formula example with its own formula', () => {
    for (const formula of SPELL_FORMULAS) {
      const result = validateAmuletSentence(ids(formula.exampleChinese), formula.id)

      expect({ formula: formula.id, valid: result.valid }).toEqual({ formula: formula.id, valid: true })
      expect(result.text).toBe(formula.exampleChinese)
      expect(result.translation.replace(/[.!?]+$/, '')).toBe(formula.exampleTranslation.replace(/[.!?]+$/, ''))
    }
  })

  it('validates every curated lesson sentence and its freehand parse', () => {
    const rows = amuletCustomers()

    expect(rows.length).toBeGreaterThan(30)

    for (const customer of rows) {
      const text = customer.studyLine!.target
      const formulaId = customer.requiredFormulaId as SpellFormulaId
      const withStencil = validateAmuletSentence(ids(text), formulaId)
      const freehand = validateAmuletSentence(ids(text), null)

      expect({ id: customer.id, valid: withStencil.valid }).toEqual({ id: customer.id, valid: true })
      expect(withStencil.matchedFormula?.id).toBe(formulaId)
      expect(withStencil.translation).toBe(customer.studyLine!.translation)
      expect(withStencil.translationSource).toBe('study')

      expect({ id: customer.id, valid: freehand.valid }).toEqual({ id: customer.id, valid: true })
      expect({ id: customer.id, formula: freehand.matchedFormula?.id }).toEqual({ id: customer.id, formula: formulaId })
    }
  })

  it('keeps every lexeme addressable by its characters', () => {
    const lexemeIds = new Set<string>()
    const forms = new Set<string>()

    for (const lexeme of lexicon) {
      expect(lexemeIds.has(lexeme.id)).toBe(false)
      lexemeIds.add(lexeme.id)
      expect(forms.has(lexeme.form)).toBe(false)
      forms.add(lexeme.form)

      expect(lexeme.gloss.lemma.length).toBeGreaterThan(0)

      if (lexeme.characters) {
        expect(lexeme.characters.length).toBeGreaterThan(1)
        expect([...lexeme.form]).toHaveLength(lexeme.characters.length)

        lexeme.characters.forEach((id, index) => {
          const character = byId.get(id)
          expect(Boolean(character)).toBe(true)
          expect(character!.char).toBe([...lexeme.form][index])
        })
      }
      else {
        expect([...lexeme.form]).toHaveLength(1)
        expect(byGlyph.has(lexeme.form)).toBe(true)
      }

      for (const pos of lexeme.pos)
        expect(KNOWN_POS.has(pos)).toBe(true)

      for (const sem of lexeme.sem)
        expect(KNOWN_SEM.has(sem)).toBe(true)

      for (const [role, query] of Object.entries(lexeme.frame?.roles ?? {})) {
        expect(role.length).toBeGreaterThan(0)

        for (const sem of query.sem ?? [])
          expect(KNOWN_SEM.has(sem)).toBe(true)

        for (const sem of query.excludeSem ?? [])
          expect(KNOWN_SEM.has(sem)).toBe(true)
      }

      for (const sense of lexeme.senses ?? []) {
        for (const sem of sense.when.sem ?? [])
          expect(KNOWN_SEM.has(sem)).toBe(true)
      }
    }
  })

  it('splits the lexicon into lesson and practice words', () => {
    const report = auditGrammar()

    expect(report.lessonLexemes.length + report.practiceLexemes.length).toBe(report.lexemes)
    expect(report.practiceLexemes.length).toBeGreaterThan(0)
  })

  it('runs the audit without errors', () => {
    const report = auditGrammar()

    expect(report.errors).toEqual([])
    expect(report.lessons.length).toBeGreaterThan(30)
  })

  it('has a gloss template for every construction and no missing formula', () => {
    for (const formula of SPELL_FORMULAS) {
      expect(getSpellFormulaById(formula.id)).toBe(formula)
      expect(formula.gloss).not.toContain('undefined')
    }
  })

  it('validates semantic IDs instead of only uniqueness', () => {
    const issues = [
      ...allCharacters.flatMap(characterIdIssues),
      ...lexicon.flatMap(lexemeIdIssues),
      ...SCRAMBLED_AMULET_TEMPLATES.flatMap(scrambledIdIssues),
      ...customers.flatMap(residentCustomerIdIssues),
      ...mysteryScrolls.flatMap(scrollIdIssues),
    ]

    expect(issues).toEqual([])

    // Негативные фикстуры: старые проверки смотрели только на уникальность ID.
    expect(characterIdIssues({ id: 'H-725b', char: '餐' })).not.toEqual([])
    expect(lexemeIdIssues({ id: 'L-c-0000', form: '死' })).not.toEqual([])
    expect(scrambledIdIssues({ id: 'fake-amulet-4f60', correctChars: ['你', '好'] })).not.toEqual([])
    expect(residentCustomerIdIssues({
      id: 'NPC-resident-paper-0000',
      studyLine: { target: '干', chinese: '干', pinyin: 'gan4', translation: 'сухой' },
    })).not.toEqual([])
    expect(scrollIdIssues({ id: 'scroll-hsk-0000', char: '水' })).not.toEqual([])
  })

  it('requires non-empty known POS on lexemes and character cards', () => {
    expect(lexicon.flatMap(lexemePosIssues)).toEqual([])
    expect(allCharacters.flatMap(characterPosIssues)).toEqual([])

    // Негативные фикстуры: пустой массив POS проходил старые циклы for (const pos of ...).
    expect(lexemePosIssues({ id: 'L-fixture', pos: [] })).toEqual(['L-fixture: пустой список частей речи'])
    expect(characterPosIssues({ id: 'C-fixture', partOfSpeech: [] })).toEqual(['C-fixture: пустой список частей речи знака'])
    expect(lexemePosIssues({ id: 'L-fixture', pos: ['unknown'] })).toHaveLength(1)
    expect(characterPosIssues({ id: 'C-fixture', partOfSpeech: ['unknown'] })).toHaveLength(1)
  })

  it('resolves every customer, offer, scroll and roster reference', () => {
    const lookup = referenceLookup()

    expect(customers.flatMap(customer => customerReferenceIssues(customer, lookup))).toEqual([])
    expect(merchantOffers.flatMap(offer => merchantOfferReferenceIssues(offer, lookup))).toEqual([])
    expect(mysteryScrolls.flatMap(scroll => scrollReferenceIssues(scroll, lookup))).toEqual([])
    expect(chapterRosters.flatMap(roster => rosterReferenceIssues(roster, lookup))).toEqual([])

    const formulaLookup = {
      lexemeIds: new Set(lexicon.map(lexeme => lexeme.id)),
      lexemeForms: new Set(lexicon.map(lexeme => lexeme.form)),
    }

    expect(SPELL_FORMULAS.flatMap(formula => formulaReferenceIssues(formula, formulaLookup))).toEqual([])

    const baseFormula = SPELL_FORMULAS[0]!
    const brokenFormula = {
      ...baseFormula,
      slots: baseFormula.slots.map((slot, index) => index === 0
        ? { ...slot, distinctFrom: 'missing-role', query: { ...slot.query, lexemeIds: ['L-missing'], forms: ['нет'] } }
        : slot),
    }

    expect(formulaReferenceIssues(brokenFormula, formulaLookup)).toEqual(expect.arrayContaining([
      `${baseFormula.id}: слот ${baseFormula.slots[0]!.role} ссылается на отсутствующую роль missing-role в distinctFrom`,
      `${baseFormula.id}: слот ${baseFormula.slots[0]!.role} ссылается на неизвестную лексему L-missing`,
      `${baseFormula.id}: слот ${baseFormula.slots[0]!.role} ссылается на неизвестную форму нет`,
    ]))

    // Негативная фикстура: старые проверки не видели чужие ссылки заказчика.
    const brokenCustomer = {
      ...customers[0]!,
      id: 'NPC-audit-fixture',
      requiredFormulaId: 'F-missing',
      acceptedItemIds: ['C-missing'],
      requiredMeaningTags: ['missing-tag'],
      campaign: undefined,
      studyLine: { target: '死', chinese: '死', pinyin: 'сі4', translation: 'смерть' },
    }

    expect(customerReferenceIssues(brokenCustomer, lookup)).toEqual(expect.arrayContaining([
      'NPC-audit-fixture: неизвестная формула F-missing',
      'NPC-audit-fixture: acceptedItemIds содержит неизвестный знак C-missing',
      'NPC-audit-fixture: неизвестный смысловой тег missing-tag',
      'NPC-audit-fixture: studyLine: неразобранный пиньинь: «сі4»',
    ]))

    const scrollOffer = merchantOffers.find(offer => offer.kind === 'scroll')!
    const brokenOffer = { ...scrollOffer, scrollId: 'scroll-missing' }

    expect(merchantOfferReferenceIssues(brokenOffer, lookup)).toEqual([`${scrollOffer.id}: неизвестный свиток scroll-missing`])

    const scroll = mysteryScrolls[0]!
    const brokenScroll = { ...scroll, targetCharacterId: 'C-missing' }

    expect(scrollReferenceIssues(brokenScroll, lookup)).toContain(`${scroll.id}: неизвестный targetCharacterId C-missing`)

    const roster = chapterRosters[0]!
    const brokenRoster = {
      ...roster,
      lessons: roster.lessons.map((lesson, index) => index === 0 ? { ...lesson, scrollId: 'scroll-missing' } : lesson),
    }

    expect(rosterReferenceIssues(brokenRoster, lookup)).toEqual([
      `глава ${roster.chapter}: урок дня ${roster.lessons[0]!.day} содержит неизвестный свиток scroll-missing`,
    ])
  })

  it('validates pinyin of authored phrases and rejects malformed pinyin fixtures', () => {
    const studyIssues = customers.flatMap((customer) => {
      if (!customer.studyLine)
        return []

      const issue = pinyinTextIssue(customer.studyLine.chinese, customer.studyLine.pinyin)

      return issue ? [`${customer.id}: ${issue}`] : []
    })

    expect(studyIssues).toEqual([])

    for (const formula of SPELL_FORMULAS) {
      expect(pinyinTextIssue(formula.exampleChinese, formula.examplePinyin), formula.id).toBeNull()

      for (const example of constructionLessons[formula.id].examples)
        expect(pinyinTextIssue(example.chinese, example.pinyin), `${formula.id}: ${example.chinese}`).toBeNull()
    }

    for (const sentence of practiceSentences)
      expect(pinyinTextIssue(sentence.chinese, sentence.pinyin), sentence.chinese).toBeNull()

    // Негативные фикстуры: старые тесты не смотрели пиньинь лексем/знаков и не ловили кириллицу.
    expect(pinyinTextIssue('喝茶', 'he1')).toContain('не совпадает')
    expect(lexemePinyinIssue({ id: 'L-fixture', form: '死', pinyin: 'сі4' })).toContain('неразобранный пиньинь')
    expect(lexemePinyinIssue({ id: 'L-fixture', form: '喝茶', pinyin: 'he1' })).toContain('не совпадает')
    expect(characterPinyinIssue({ id: 'C-fixture', char: '死', pinyin: 'сі4' })).toContain('недопустимый пиньинь')
    expect(characterPinyinIssue({ id: 'C-fixture', char: '嗯', pinyin: 'n̩' })).toBeNull()

    // Регрессия A-FIX1: после исправления 死 известных исключений для пиньиня больше нет.
    const unexpected = [
      ...lexicon.map(lexeme => lexemePinyinIssue(lexeme)).filter((issue): issue is string => Boolean(issue)),
      ...allCharacters.map(character => characterPinyinIssue(character)).filter((issue): issue is string => Boolean(issue)),
    ]

    expect(unexpected).toEqual([])
  })

  it('checks selected and freehand formula identity on every playable formula example', () => {
    for (const formula of SPELL_FORMULAS) {
      expect(validateLessonText(formula.exampleChinese, formula.id).issues, formula.id).toEqual([])

      for (const example of constructionLessons[formula.id].examples) {
        if (example.referenceOnly)
          continue

        expect(validateLessonText(example.chinese, formula.id).issues, `${formula.id}: ${example.chinese}`).toEqual([])
      }
    }
  })

  it('checks selected and freehand formula identity on every amulet customer target', () => {
    for (const customer of amuletCustomers())
      expect(validateLessonText(customer.studyLine!.target, customer.requiredFormulaId!).issues, customer.id).toEqual([])
  })

  it('checks selected and freehand formula identity across the complete grammar audit', () => {
    const report = auditGrammar()

    expect(report.lessons.every(row => row.valid && row.freehand && row.freehandFormula === row.formula)).toBe(true)
  })

  it('detects a freehand formula that differs from a valid selected stencil', () => {
    // Негативная фикстура: 我喝茶 проходит и по F-intransitive, но свободный разбор выбирает F-svo.
    const mismatch = validateLessonText('我喝茶', 'F-intransitive')

    expect(mismatch.stencilValid).toBe(true)
    expect(mismatch.stencilFormula).toBe('F-intransitive')
    expect(mismatch.freehandValid).toBe(true)
    expect(mismatch.freehandFormula).toBe('F-svo')
    expect(mismatch.issues).toContain('без трафарета выбрана формула F-svo')
  })

  it('rejects normalized duplicates and normalized reading conflicts', () => {
    expect(findDuplicateNormalizedValues(lexicon.map(lexeme => ({ label: lexeme.id, value: lexeme.form })))).toEqual([])
    expect(findDuplicateNormalizedValues(COLLOCATION_BANK.map(entry => ({ label: entry.word, value: entry.word })))).toEqual([])
    expect(findDuplicateNormalizedValues(VISUAL_LOOKALIKE_PAIRS.map(pair => ({
      label: `${pair.authenticChar}:${pair.fakeChar}`,
      value: `${pair.authenticChar}:${pair.fakeChar}`,
    })))).toEqual([])

    for (const formula of SPELL_FORMULAS) {
      expect(findDuplicateNormalizedValues(practiceSentences
        .filter(sentence => sentence.formulaId === formula.id)
        .map(sentence => ({ label: sentence.chinese, value: sentence.chinese }))), formula.id).toEqual([])
      expect(findDuplicateNormalizedValues(constructionLessons[formula.id].examples
        .map(example => ({ label: example.chinese, value: example.chinese }))), formula.id).toEqual([])
    }

    for (const [glyph, note] of Object.entries(curatedDictionaryNotes)) {
      const entries = (note?.examples ?? []).map(example => ({ label: example.chinese, value: example.chinese }))

      expect(findDuplicateNormalizedValues(entries), glyph).toEqual([])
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
    ]

    expect(findReadingConflicts(readingEntries)).toEqual([])

    // Регрессия A-FIX1: сгенерированная studyLine не расходится с чтениями лексикона.
    const studyEntries = customers.flatMap(customer => customer.studyLine
      ? [{ word: customer.studyLine.chinese, source: `study:${customer.id}`, pinyin: customer.studyLine.pinyin }]
      : [])

    expect(findReadingConflicts([...readingEntries, ...studyEntries])).toEqual([])

    // Негативные фикстуры: пунктуация и пробелы не должны маскировать дубликат или конфликт чтений.
    const duplicateExamples = [
      { chinese: '喝茶', pinyin: 'he1 cha2', translation: 'пить чай' },
      { chinese: '喝茶。', pinyin: 'he1cha2', translation: 'пить чай' },
    ]

    expect(new Set(duplicateExamples.map(example => example.chinese)).size).toBe(2)
    expect(findDuplicateNormalizedValues(duplicateExamples.map((example, index) => ({
      label: `example-${index}`,
      value: example.chinese,
    })))).toHaveLength(1)
    expect(findReadingConflicts([
      { word: '喝茶', source: 'fixture-a', pinyin: 'he1cha2' },
      { word: '喝茶。', source: 'fixture-b', pinyin: 'he1cha4' },
    ])).toHaveLength(1)
  })

  it('reads 死 as si3 in the catalog, archive and lexicon (A-FIX1 regression)', () => {
    expect(allCharacters.find(character => character.id === 'C-s-4')).toMatchObject({ char: '死', pinyin: 'si3' })
    expect(tier3Additions.find(character => character.id === 'C-s-4')).toMatchObject({ char: '死', pinyin: 'si3' })
    expect(lexicon.find(lexeme => lexeme.id === 'L-c-6b7b')).toMatchObject({ form: '死', pinyin: 'si3' })

    for (const pinyin of [
      allCharacters.find(character => character.id === 'C-s-4')!.pinyin,
      tier3Additions.find(character => character.id === 'C-s-4')!.pinyin,
      lexicon.find(lexeme => lexeme.id === 'L-c-6b7b')!.pinyin,
    ])
      expect(pinyin).not.toMatch(/[\u0400-\u04FF]/)

    expect(characterPinyinIssue({ id: 'C-s-4', char: '死', pinyin: 'si3' })).toBeNull()
    expect(lexemePinyinIssue({ id: 'L-c-6b7b', form: '死', pinyin: 'si3' })).toBeNull()
  })

  it('uses contextual gān reading for 干 in the paper order (A-FIX1 regression)', () => {
    const paperOrder = customers.find(customer => customer.id === 'NPC-resident-paper-5e72')
    const card = allCharacters.find(character => character.id === 'R-gn-5')

    expect(paperOrder?.acceptedItemIds).toEqual(['R-gn-5'])
    expect(paperOrder?.studyLine).toEqual({ target: '干', chinese: '干', pinyin: 'gan1', translation: 'сухой' })
    expect(paperOrder?.dialogue).toContain('«干» (сухой)')
    expect(card).toMatchObject({ char: '干', pinyin: 'gan4 / gan1' })
    expect(tier0Additions.find(character => character.id === 'R-gn-5')).toMatchObject({ char: '干', pinyin: 'gan4 / gan1' })
    expect(characterPinyinIssue(card!)).toBeNull()
    expect(findReadingConflicts([
      { word: '干', source: 'lexicon:L-gan-dry', pinyin: 'gan1' },
      { word: paperOrder!.studyLine!.chinese, source: `study:${paperOrder!.id}`, pinyin: paperOrder!.studyLine!.pinyin },
    ])).toEqual([])
    expect(findReadingConflicts([
      { word: '干', source: 'lexicon:L-gan-dry', pinyin: 'gan1' },
      { word: '干', source: 'fixture:regression', pinyin: 'gan4' },
    ])).toHaveLength(1)
  })

  it('keeps single-glyph studyLine readings inside their character card variants (A-FIX2 regression)', () => {
    const byId = new Map(allCharacters.map(character => [character.id, character]))
    const mismatches: string[] = []
    let checked = 0

    for (const customer of customers) {
      const line = customer.studyLine

      if (!line || [...line.chinese].length !== 1)
        continue

      const card = byId.get(customer.acceptedItemIds?.[0] ?? '')

      if (!card || card.char !== line.chinese)
        continue

      checked += 1
      const variants = card.pinyin.split('/').map(part => part.trim().toLowerCase())

      if (!variants.includes(line.pinyin.trim().toLowerCase()))
        mismatches.push(`${customer.id}: studyLine=${line.pinyin}, card=${card.pinyin}`)
    }

    expect(checked).toBe(180)
    expect(mismatches).toEqual([])
  })

  it('keeps campaign portraits valid and local guest requests distinct (S01 regression)', () => {
    const allowedPortraits = new Set(['farmer', 'craftsman', 'scholar'])
    const campaignCustomers = customers.filter(customer => customer.campaign)

    expect(campaignCustomers).toHaveLength(32)

    for (const customer of campaignCustomers)
      expect(allowedPortraits.has(customer.campaign!.portrait), customer.id).toBe(true)

    const localGuests = customers.filter(customer => customer.id.startsWith('NPC-local-guest-'))

    expect(localGuests.length).toBeGreaterThanOrEqual(514)
    expect(findDuplicateNormalizedValues(localGuests.map(customer => ({
      label: customer.id,
      value: customer.studyLine?.target ?? '',
    })))).toEqual([])
    expect(localGuests.every(customer => customer.studyLine && customer.studyLine.chinese === customer.studyLine.target)).toBe(true)
  })

  it('keeps NPC-amulet-time examples playable (S01 regression)', () => {
    const timeOrder = customers.find(customer => customer.id === 'NPC-amulet-time')!

    expect(timeOrder.dialogue).toContain('«今天我看书»')
    expect(timeOrder.dialogue).toContain('«明天你买茶»')
    expect(validateAmuletSentence(ids('今天我看书'), 'F-time').valid).toBe(true)
    expect(validateAmuletSentence(ids('明天你买茶'), 'F-time').valid).toBe(true)
    expect(timeOrder.rejectDialogue).toContain('今天')
    expect(timeOrder.rejectDialogue).toContain('明天')
  })

  it('agrees generated resident speech with the speaker gender (S01 regression)', () => {
    const teaTheme = customers.find(customer => customer.id.startsWith('NPC-theme-tea-') && !customer.id.includes('-practice-'))!
    const fisherTheme = customers.find(customer => customer.id.startsWith('NPC-theme-fisher-') && !customer.id.includes('-practice-'))!

    expect(teaTheme.successDialogue).toBe('Именно такой смысл я хотела передать. Спасибо!')
    expect(fisherTheme.successDialogue).toBe('Именно такой смысл я хотел передать. Спасибо!')
  })
})
