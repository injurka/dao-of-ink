import type { LexemeData, LexemeSenseData } from '@dao-of-ink/data'
import type { SpellFormulaDefinition } from '../entities/amulet'
import type { SlotFill } from '../entities/grammar'
import { matchesQuery } from './unification'

interface Placeholder {
  role: string
  tag: string
  optional: boolean
  agreementRole?: string
}

export interface GlossResult {
  translation: string
  degraded: boolean
}

const PLACEHOLDER = /\{([a-z0-9-]+):([a-zA-Z]+)(\?)?(?::agr\(([a-z0-9-]+)\))?\}/g

function parsePlaceholder(token: string): Placeholder | null {
  PLACEHOLDER.lastIndex = 0
  const match = PLACEHOLDER.exec(token)

  if (!match)
    return null

  const [, role, tag, optional, agreementRole] = match

  if (!role || !tag)
    return null

  return {
    role,
    tag,
    optional: Boolean(optional),
    agreementRole,
  }
}

function fillForRole(role: string, fills: readonly SlotFill[]): SlotFill | undefined {
  return fills.find(fill => fill.slot.role === role)
}

function personOf(role: string | undefined, fills: readonly SlotFill[]): 1 | 2 | 3 {
  if (!role)
    return 3

  const lexeme = fillForRole(role, fills)?.lexeme

  return lexeme?.gloss.person ?? 3
}

function genderOf(role: string | undefined, fills: readonly SlotFill[]): 'm' | 'f' | 'n' {
  if (!role)
    return 'm'

  return fillForRole(role, fills)?.lexeme?.gloss.gender ?? 'm'
}

function senseFor(lexeme: LexemeData, fills: readonly SlotFill[]): LexemeSenseData | undefined {
  const patient = fillForRole('patient', fills)?.lexeme

  if (!patient)
    return undefined

  return lexeme.senses?.find(sense => matchesQuery(patient, sense.when))
}

function patientPrefixFor(fills: readonly SlotFill[]): string {
  const patient = fillForRole('patient', fills)?.lexeme

  if (!patient)
    return ''

  for (const fill of fills) {
    const sense = fill.lexeme?.senses?.find(item => matchesQuery(patient, item.when))

    if (sense?.patientPrefix)
      return sense.patientPrefix
  }

  return ''
}

function shouldOmit(role: string, fills: readonly SlotFill[]): boolean {
  if (role !== 'patient')
    return false

  const patient = fillForRole('patient', fills)?.lexeme

  if (!patient)
    return false

  return fills.some(fill => fill.slot.role === 'predicate'
    && fill.lexeme?.gloss.omitObjectFor?.includes(patient.id))
}

function formFor(placeholder: Placeholder, fills: readonly SlotFill[]): string | null {
  const fill = fillForRole(placeholder.role, fills)
  const lexeme = fill?.lexeme

  if (!fill?.character || !lexeme)
    return null

  const sense = senseFor(lexeme, fills)
  const forms = sense?.forms ? { ...lexeme.gloss.forms, ...sense.forms } : lexeme.gloss.forms
  const { tag } = placeholder

  if (tag === 'lemma')
    return lexeme.gloss.lemma

  if (tag === 'infModal') {
    const modal = fillForRole('modal', fills)?.lexeme

    if (modal?.gloss.verbForm === 'inf')
      return forms.inf ?? forms.infModal ?? lexeme.gloss.lemma
  }

  if (tag === 'predOrPres') {
    const negation = fillForRole('negation', fills)?.lexeme

    if (negation?.gloss.forms.tense === 'past') {
      const gender = genderOf(placeholder.agreementRole, fills)
      const perfective = gender === 'f' ? forms.pastPerfF : forms.pastPerfM
      const past = gender === 'f' ? forms.pastF : forms.pastM

      return perfective ?? past ?? forms.inf ?? lexeme.gloss.lemma
    }

    const hasPredicate = Boolean(forms.predM || forms.predF || forms.predN)

    if (hasPredicate) {
      const gender = genderOf(placeholder.agreementRole ?? placeholder.role, fills)
      const key = gender === 'f' ? 'predF' : gender === 'n' ? 'predN' : 'predM'

      return forms[key] ?? forms.predM ?? lexeme.gloss.lemma
    }

    const person = personOf(placeholder.agreementRole, fills)

    return forms[`pres${person}`] ?? forms.pres3 ?? forms.inf ?? lexeme.gloss.lemma
  }

  if (tag === 'pres' || tag === 'fut') {
    const person = personOf(placeholder.agreementRole, fills)

    return forms[`${tag}${person}`]
      ?? forms[`${tag}3`]
      ?? forms.inf
      ?? lexeme.gloss.lemma
  }

  if (tag === 'past') {
    const gender = genderOf(placeholder.agreementRole, fills)

    return forms[gender === 'f' ? 'pastF' : 'pastM']
      ?? forms.pastM
      ?? forms.inf
      ?? lexeme.gloss.lemma
  }

  if (tag === 'pastPerf') {
    const gender = genderOf(placeholder.agreementRole, fills)
    const completed = gender === 'f' ? forms.completedF : forms.completedM
    const perfective = gender === 'f' ? forms.pastPerfF : forms.pastPerfM
    const past = gender === 'f' ? forms.pastF : forms.pastM

    return completed ?? perfective ?? past ?? forms.inf ?? lexeme.gloss.lemma
  }

  if (tag === 'count') {
    const gender = genderOf(placeholder.agreementRole, fills)
    const key = gender === 'f' ? 'nomF' : gender === 'n' ? 'nomN' : 'nomM'

    return forms[key] ?? forms.nom ?? lexeme.gloss.lemma
  }

  if (tag === 'counted') {
    const numeral = fillForRole(placeholder.agreementRole ?? 'numeral', fills)?.lexeme

    if (numeral?.gloss.forms.numberGroup === 'few')
      return forms.gen ?? forms.nom ?? lexeme.gloss.lemma

    return forms.nom ?? lexeme.gloss.lemma
  }

  if (tag === 'pred') {
    const gender = genderOf(placeholder.agreementRole ?? placeholder.role, fills)
    const key = gender === 'f' ? 'predF' : gender === 'n' ? 'predN' : 'predM'

    return forms[key] ?? forms.predM ?? lexeme.gloss.lemma
  }

  if (tag === 'poss') {
    const gender = genderOf(placeholder.agreementRole ?? placeholder.role, fills)
    const key = gender === 'f' ? 'possF' : gender === 'n' ? 'possN' : 'possM'

    return forms[key] ?? forms.possM ?? lexeme.gloss.lemma
  }

  if ((tag === 'acc' || tag === 'gen') && placeholder.role === 'patient') {
    const agent = fillForRole('agent', fills)?.lexeme
    const reflexive = forms[`${tag}Refl`]

    if (agent && fill.lexeme && agent.id === fill.lexeme.id && reflexive)
      return reflexive
  }

  return forms[tag] ?? forms.lemma ?? lexeme.gloss.lemma
}

function polish(text: string, template: string): string {
  let result = text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.?!:;])/g, '$1')
    .trim()

  if (!result)
    return ''

  result = result.charAt(0).toUpperCase() + result.slice(1)

  if (!/[.!?…]$/.test(result))
    result += template.trimEnd().endsWith('?') ? '?' : '.'

  return result
}

/**
 * Собирает русское предложение из шаблона конструкции и форм слов.
 * Это не пословный перевод: падеж, род, лицо и вид выбирает шаблон роли.
 */
export function glossSentence(formula: SpellFormulaDefinition, fills: readonly SlotFill[]): GlossResult {
  let degraded = false

  const result = formula.gloss.replace(PLACEHOLDER, (token) => {
    const placeholder = parsePlaceholder(token)

    if (!placeholder)
      return token

    if (shouldOmit(placeholder.role, fills))
      return ''

    const fill = fillForRole(placeholder.role, fills)

    if (!fill?.character) {
      if (!placeholder.optional)
        degraded = true

      return ''
    }

    const form = formFor(placeholder, fills)

    if (!form) {
      degraded = true

      return fill.lexeme?.gloss.lemma ?? fill.character.translation
    }

    const prefix = placeholder.role === 'patient' ? patientPrefixFor(fills) : ''

    return `${prefix}${form}`
  })

  return {
    translation: polish(result, formula.gloss),
    degraded,
  }
}
