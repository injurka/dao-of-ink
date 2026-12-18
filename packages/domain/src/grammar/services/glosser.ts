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

const PLACEHOLDER = /\{([a-z0-9-]+):(\p{L}+)(\?)?(?::agr\(([a-z0-9-]+)\))?\}/gu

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

function isPatientRole(role: string): boolean {
  return /^patient\d*$/.test(role)
}

function isPredicateRole(role: string): boolean {
  return /^predicate\d*$/.test(role)
}

/** Роль объекта, которым управляет глагол в данной роли сказуемого. */
function linkedPatientRoles(predicateRole: string): string[] {
  const match = predicateRole.match(/^predicate(\d+)$/)

  if (match)
    return [`patient${match[1]}`]

  return ['patient', 'patient1', 'patient2']
}

function predicateRoleForPatient(role: string): string {
  const match = role.match(/^patient(\d+)$/)

  return match ? `predicate${match[1]}` : 'predicate'
}

function predicateFillForRole(predicateRole: string, fills: readonly SlotFill[]): SlotFill | undefined {
  return fillForRole(predicateRole, fills) ?? fillForRole('predicate', fills)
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

function pluralRole(role: string | undefined, fills: readonly SlotFill[]): boolean {
  if (!role)
    return false

  return Boolean(fillForRole(role, fills)?.lexeme?.gloss.pluralOnly)
}

/** Прошедшее множественное число: явная форма или регулярный вывод из женского рода. */
function pluralPastForm(form: string | undefined): string | undefined {
  if (!form)
    return undefined

  const [head, ...rest] = form.split(' ')

  if (!head)
    return undefined

  let pluralHead: string

  if (head.endsWith('ась'))
    pluralHead = `${head.slice(0, -3)}ись`
  else if (head.endsWith('ось'))
    pluralHead = `${head.slice(0, -3)}ись`
  else if (head.endsWith('а'))
    pluralHead = `${head.slice(0, -1)}и`
  else if (head.endsWith('о'))
    pluralHead = `${head.slice(0, -1)}и`
  else
    return undefined

  return [pluralHead, ...rest].join(' ')
}

function predicateSenseForRole(fills: readonly SlotFill[], predicateRole: string): LexemeSenseData | undefined {
  const predicate = predicateFillForRole(predicateRole, fills)?.lexeme

  if (!predicate?.senses)
    return undefined

  const agent = fillForRole('agent', fills)?.lexeme
    ?? fillForRole('subject', fills)?.lexeme

  for (const role of linkedPatientRoles(predicateRole)) {
    const patient = fillForRole(role, fills)?.lexeme

    if (!patient)
      continue

    const sense = predicate.senses.find(item => !item.bySubject && matchesQuery(patient, item.when)
      && (!item.subjectWhen || (agent && matchesQuery(agent, item.subjectWhen))))

    if (sense)
      return sense
  }

  if (agent)
    return predicate.senses.find(item => item.bySubject && matchesQuery(agent, item.when))

  return undefined
}

function senseFor(lexeme: LexemeData, fills: readonly SlotFill[], placeholderRole: string): LexemeSenseData | undefined {
  if (isPredicateRole(placeholderRole))
    return predicateSenseForRole(fills, placeholderRole)

  if (placeholderRole === 'adjective') {
    const subject = fillForRole('subject', fills)?.lexeme ?? fillForRole('a', fills)?.lexeme

    return subject ? lexeme.senses?.find(sense => matchesQuery(subject, sense.when)) : undefined
  }

  const patient = fillForRole('patient', fills)?.lexeme

  if (!patient)
    return undefined

  return lexeme.senses?.find(sense => matchesQuery(patient, sense.when))
}

function patientPrefixForRole(role: string, fills: readonly SlotFill[], completedFrame = false): string {
  if (!isPatientRole(role))
    return ''

  const predicateRole = predicateRoleForPatient(role)
  const sense = predicateSenseForRole(fills, predicateRole)
  const gloss = predicateFillForRole(predicateRole, fills)?.lexeme?.gloss
  const plain = sense?.patientPrefix ?? gloss?.patientPrefix

  if (!completedFrame)
    return plain ?? ''

  const completed = sense?.completedPatientPrefix ?? gloss?.completedPatientPrefix

  return completed ?? plain ?? ''
}

function shouldOmit(role: string, fills: readonly SlotFill[], explicitPatient: boolean): boolean {
  if (!isPatientRole(role))
    return false

  const patient = fillForRole(role, fills)?.lexeme

  if (!patient)
    return false

  const predicateRole = predicateRoleForPatient(role)
  const predicate = predicateFillForRole(predicateRole, fills)?.lexeme

  // В 把/被 сам факт указания объекта значим, поэтому общие сокращения
  // (吃饭 → «есть») не должны его скрывать. Смысл с уже встроенным
  // объектом, напротив, нельзя повторять (买菜 → «купить овощи»).
  if (!explicitPatient && predicate?.gloss.omitObjectFor?.includes(patient.id))
    return true

  return predicateSenseForRole(fills, predicateRole)?.omitObject === true
}

const PAST_TIME_WORDS = new Set(['昨天', '前天', '去年', '刚才', '以前'])
const FUTURE_TIME_WORDS = new Set(['明天', '明年', '下午', '后天', '以后'])

function timeTenseFor(fills: readonly SlotFill[]): 'past' | 'future' | null {
  const form = fillForRole('time', fills)?.lexeme?.form

  if (!form)
    return null

  if (PAST_TIME_WORDS.has(form))
    return 'past'

  if (FUTURE_TIME_WORDS.has(form))
    return 'future'

  return null
}

function presentForm(
  forms: Record<string, string>,
  person: 1 | 2 | 3,
  gender: 'm' | 'f' | 'n',
  plural: boolean,
): string | undefined {
  if (plural && forms.presPl)
    return forms.presPl

  const genderSuffix = gender === 'f' ? 'F' : gender === 'n' ? 'N' : 'M'

  return forms[`pres${person}${genderSuffix}`]
    ?? forms[`pres${person}`]
    ?? forms.pres3
}

const BE_PRESENT: Record<1 | 2 | 3, string> = {
  1: 'буду',
  2: 'будешь',
  3: 'будет',
}

function presOrTensedForm(
  placeholder: Placeholder,
  fills: readonly SlotFill[],
  lexeme: LexemeData,
  forms: Record<string, string>,
): string {
  const agreementRole = placeholder.agreementRole ?? placeholder.role
  const gender = genderOf(agreementRole, fills)
  const person = personOf(agreementRole, fills)
  const plural = pluralRole(agreementRole, fills)

  if (placeholder.role === 'predicate') {
    const tense = timeTenseFor(fills)

    if (tense === 'past') {
      if (fillForRole('time', fills)?.lexeme?.form === '刚才') {
        const completed = gender === 'f'
          ? forms.completedF
          : gender === 'n' ? forms.completedN ?? forms.completedM : forms.completedM
        const perfective = gender === 'f'
          ? forms.pastPerfF
          : gender === 'n' ? forms.pastPerfN ?? forms.pastPerfM : forms.pastPerfM
        const recent = completed ?? perfective

        if (recent)
          return recent
      }

      const past = plural
        ? forms.pastPl ?? pluralPastForm(forms.pastF)
        : gender === 'f' ? forms.pastF : gender === 'n' ? forms.pastN ?? forms.pastM : forms.pastM

      if (past)
        return past
    }

    if (tense === 'future') {
      const future = forms[`fut${person}`]

      if (future)
        return future

      if (forms.inf)
        return `${BE_PRESENT[person]} ${forms.inf}`
    }
  }

  const present = presentForm(
    forms,
    person,
    gender,
    plural,
  )

  return present ?? forms.pres3 ?? forms.inf ?? lexeme.gloss.lemma
}

/** Заменяет «более + форма» на согласованную форму по роду/числу подлежащего. */
function agreedComparative(placeholder: Placeholder, fills: readonly SlotFill[], forms: Record<string, string>): string | undefined {
  const comp = forms.comp

  if (!comp)
    return undefined

  const prefix = comp.startsWith('более ') ? 'более' : comp.startsWith('менее ') ? 'менее' : null

  if (!prefix)
    return comp

  const role = placeholder.agreementRole
    ?? (fillForRole('a', fills) ? 'a' : fillForRole('subject', fills) ? 'subject' : undefined)
  const plural = pluralRole(role, fills)
  const gender = genderOf(role, fills)
  const agreed = plural
    ? forms.predPl
    : gender === 'f'
      ? forms.predF
      : gender === 'n'
        ? forms.predN
        : forms.predM

  return agreed ? `${prefix} ${agreed}` : comp
}

interface UnitMeasure {
  lexeme: LexemeData
  forms: Record<string, string>
  gender: 'm' | 'f' | 'n'
}

/** Счётное слово, которое в русском является единицей счёта (чашка, лист, кусок). */
function unitMeasureFor(fills: readonly SlotFill[]): UnitMeasure | null {
  const measure = fillForRole('measure', fills)?.lexeme
  const gender = measure?.gloss.gender
  const forms = measure?.gloss.forms

  if (!measure || !gender || !forms?.gen || !forms.genPl)
    return null

  return { lexeme: measure, forms, gender }
}

function numeralGroupFor(fills: readonly SlotFill[], agreementRole: string | undefined): string | undefined {
  return fillForRole(agreementRole ?? 'numeral', fills)?.lexeme?.gloss.forms.numberGroup
}

function impersonalModal(fills: readonly SlotFill[]): boolean {
  return fillForRole('modal', fills)?.lexeme?.gloss.lemma === 'следует'
}

/**
 * Русские глаголы, которые конструкция вставляет сама (а не берёт из лексемы),
 * но которые всё равно согласуются с ролью: я становлюсь, ты становишься,
 * меня интересуют деньги.
 */
const TEMPLATE_VERBS: Record<string, Record<string, string>> = {
  становиться: {
    pres1: 'становлюсь',
    pres2: 'становишься',
    pres3: 'становится',
    presPl1: 'становимся',
    presPl2: 'становитесь',
    presPl3: 'становятся',
  },
  интересовать: {
    pres1: 'интересую',
    pres2: 'интересуешь',
    pres3: 'интересует',
    presPl1: 'интересуем',
    presPl2: 'интересуете',
    presPl3: 'интересуют',
  },
}

function templateVerbForm(placeholder: Placeholder, fills: readonly SlotFill[]): string | undefined {
  const forms = TEMPLATE_VERBS[placeholder.tag]

  if (!forms)
    return undefined

  const agreementRole = placeholder.agreementRole ?? placeholder.role
  const person = personOf(agreementRole, fills)
  const plural = pluralRole(agreementRole, fills)

  if (plural)
    return forms[`presPl${person}`] ?? forms.presPl3

  return forms[`pres${person}`] ?? forms.pres3
}

function formFor(placeholder: Placeholder, fills: readonly SlotFill[], completedFrame = false): string | null {
  const fill = fillForRole(placeholder.role, fills)
  const lexeme = fill?.lexeme

  if (!fill?.character || !lexeme)
    return null

  const sense = senseFor(lexeme, fills, placeholder.role)
  const forms = sense?.forms ? { ...lexeme.gloss.forms, ...sense.forms } : lexeme.gloss.forms

  if (placeholder.tag in TEMPLATE_VERBS)
    return templateVerbForm(placeholder, fills) ?? lexeme.gloss.lemma

  let tag = placeholder.tag

  if (placeholder.role === 'agent' && tag === 'nom' && impersonalModal(fills))
    return forms.dat ?? forms.gen ?? forms.nom ?? lexeme.gloss.lemma

  if ((tag === 'acc' || tag === 'gen') && isPatientRole(placeholder.role)) {
    const predicateRole = predicateRoleForPatient(placeholder.role)
    const predicate = predicateFillForRole(predicateRole, fills)?.lexeme
    const sense = predicateSenseForRole(fills, predicateRole)
    const completedCase = completedFrame
      ? (sense?.completedPatientCase ?? predicate?.gloss.completedPatientCase)
      : undefined
    const patientCase = completedCase ?? sense?.patientCase ?? predicate?.gloss.patientCase

    if (patientCase)
      tag = patientCase
  }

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
      const agreementRole = placeholder.agreementRole
      const plural = pluralRole(agreementRole, fills)
      const gender = genderOf(agreementRole, fills)
      const perfective = gender === 'f'
        ? forms.pastPerfF
        : gender === 'n' ? forms.pastPerfN ?? forms.pastPerfM : forms.pastPerfM
      const past = gender === 'f'
        ? forms.pastF
        : gender === 'n' ? forms.pastN ?? forms.pastM : forms.pastM

      if (plural) {
        const pluralPast = forms.pastPerfPl
          ?? pluralPastForm(forms.pastPerfF)
          ?? forms.pastPl
          ?? pluralPastForm(forms.pastF)

        if (pluralPast)
          return pluralPast
      }

      if (perfective ?? past)
        return perfective ?? past!

      const person = personOf(placeholder.agreementRole, fills)

      return presentForm(
        forms,
        person,
        gender,
        false,
      ) ?? forms.inf ?? lexeme.gloss.lemma
    }

    const hasPredicate = Boolean(forms.predM || forms.predF || forms.predN)

    if (hasPredicate) {
      const agreementRole = placeholder.agreementRole ?? placeholder.role

      if (pluralRole(agreementRole, fills) && forms.predPl)
        return forms.predPl

      const gender = genderOf(agreementRole, fills)
      const key = gender === 'f' ? 'predF' : gender === 'n' ? 'predN' : 'predM'

      return forms[key] ?? forms.predM ?? lexeme.gloss.lemma
    }

    const person = personOf(placeholder.agreementRole, fills)
    const gender = genderOf(placeholder.agreementRole, fills)

    return presentForm(
      forms,
      person,
      gender,
      false,
    ) ?? forms.pres3 ?? forms.inf ?? lexeme.gloss.lemma
  }

  if (tag === 'pres') {
    return presOrTensedForm(
      placeholder,
      fills,
      lexeme,
      forms,
    )
  }

  if (tag === 'fut') {
    const person = personOf(placeholder.agreementRole, fills)

    return forms[`fut${person}`]
      ?? forms.fut3
      ?? forms.inf
      ?? lexeme.gloss.lemma
  }

  if (tag === 'past') {
    const agreementRole = placeholder.agreementRole
    const gender = genderOf(agreementRole, fills)
    const past = gender === 'f' ? forms.pastF : gender === 'n' ? forms.pastN ?? forms.pastM : forms.pastM

    if (pluralRole(agreementRole, fills)) {
      const pluralPast = forms.pastPl ?? pluralPastForm(forms.pastF)

      if (pluralPast)
        return pluralPast
    }

    return past
      ?? forms.pastM
      ?? forms.inf
      ?? lexeme.gloss.lemma
  }

  if (tag === 'pastPerf') {
    const agreementRole = placeholder.agreementRole
    const gender = genderOf(agreementRole, fills)
    const completed = gender === 'f'
      ? forms.completedF
      : gender === 'n' ? forms.completedN ?? forms.completedM : forms.completedM
    const perfective = gender === 'f'
      ? forms.pastPerfF
      : gender === 'n' ? forms.pastPerfN ?? forms.pastPerfM : forms.pastPerfM
    const past = gender === 'f' ? forms.pastF : gender === 'n' ? forms.pastN ?? forms.pastM : forms.pastM

    if (pluralRole(agreementRole, fills)) {
      const pluralPast = forms.completedPl
        ?? forms.pastPerfPl
        ?? pluralPastForm(forms.completedF)
        ?? pluralPastForm(forms.pastPerfF)
        ?? forms.pastPl
        ?? pluralPastForm(forms.pastF)

      if (pluralPast)
        return pluralPast
    }

    return completed ?? perfective ?? past ?? forms.inf ?? lexeme.gloss.lemma
  }

  if (tag === 'count') {
    const unit = placeholder.role === 'numeral' ? unitMeasureFor(fills) : null
    const gender = unit ? unit.gender : genderOf(placeholder.agreementRole, fills)
    const key = gender === 'f' ? 'nomF' : gender === 'n' ? 'nomN' : 'nomM'

    return forms[key] ?? forms.nom ?? lexeme.gloss.lemma
  }

  if (tag === 'counted') {
    const group = numeralGroupFor(fills, placeholder.agreementRole)
    const unit = placeholder.role === 'noun' ? unitMeasureFor(fills) : null

    if (unit) {
      const measureForm = group === 'one'
        ? unit.forms.nom
        : group === 'few'
          ? unit.forms.gen
          : unit.forms.genPl
      const nounForm = forms.gen ?? forms.nom ?? lexeme.gloss.lemma

      if (measureForm)
        return `${measureForm} ${nounForm}`
    }

    if (group === 'few')
      return forms.gen ?? forms.nom ?? lexeme.gloss.lemma

    if (group === 'many' && forms.genPl)
      return forms.genPl

    return forms.nom ?? lexeme.gloss.lemma
  }

  if (tag === 'pred') {
    const agreementRole = placeholder.agreementRole ?? placeholder.role

    if (pluralRole(agreementRole, fills) && forms.predPl)
      return forms.predPl

    const gender = genderOf(agreementRole, fills)
    const key = gender === 'f' ? 'predF' : gender === 'n' ? 'predN' : 'predM'

    return forms[key] ?? forms.predM ?? lexeme.gloss.lemma
  }

  if (tag === 'poss') {
    const agreementRole = placeholder.agreementRole ?? placeholder.role

    if (pluralRole(agreementRole, fills) && forms.possPl)
      return forms.possPl

    const gender = genderOf(agreementRole, fills)
    const key = gender === 'f' ? 'possF' : gender === 'n' ? 'possN' : 'possM'

    return forms[key] ?? forms.possM ?? lexeme.gloss.lemma
  }

  if (tag === 'comp')
    return agreedComparative(placeholder, fills, forms) ?? forms.comp ?? forms.lemma ?? lexeme.gloss.lemma

  if (tag === 'acc' || tag === 'gen' || tag === 'dat' || tag === 'ins') {
    if (isPatientRole(placeholder.role)) {
      const agent = fillForRole('agent', fills)?.lexeme
      const reflexive = forms[`${tag}Refl`]

      if (agent && fill.lexeme && agent.id === fill.lexeme.id)
        return reflexive ?? (tag === 'dat' ? 'себе' : tag === 'ins' ? 'собой' : 'себя')
    }
  }

  return forms[tag] ?? forms.lemma ?? lexeme.gloss.lemma
}

/** Начальные сочетания, перед которыми «с» получает беглую гласную: со мной, со старшим. */
const SO_CLUSTERS = /^(?:мн|вс|вз|сн|сл|ст|зж|жж|шв)/u

/** Перед «в»/«ф» + согласная и перед «мн» предлог «в» получает «о»: во встрече. */
const VO_CLUSTERS = /^(?:[вф][бвгджзйклмнпрстфхцчшщ]|мн)/u

function prepositionFor(prefix: string, form: string): string {
  if (prefix === 'с ' && SO_CLUSTERS.test(form))
    return 'со '

  if (prefix === 'в ' && (form === 'что' || VO_CLUSTERS.test(form)))
    return 'во '

  if (prefix === 'о ') {
    if (/^(?:мн|вс)/u.test(form))
      return 'обо '

    if (/^[аеёиоуэюя]/u.test(form))
      return 'об '
  }

  return prefix
}

const PREPOSITIONS = new Set([
  'у',
  'с',
  'со',
  'в',
  'во',
  'на',
  'к',
  'ко',
  'от',
  'до',
  'для',
  'о',
  'об',
  'при',
  'без',
  'из',
  'под',
  'над',
  'за',
  'помимо',
])

/** Последнее слово перед плейсхолдером в русском шаблоне является предлогом. */
function prepositionBefore(template: string, offset: number): boolean {
  const before = template.slice(0, offset)
  let end = before.length

  while (end > 0 && /\s/u.test(before[end - 1]!))
    end--

  let start = end

  while (start > 0 && /\p{L}/u.test(before[start - 1]!))
    start--

  return PREPOSITIONS.has(before.slice(start, end).toLowerCase())
}

function hasAnalyticComparative(fills: readonly SlotFill[]): boolean {
  const adjective = fillForRole('adjective', fills)?.lexeme

  if (!adjective)
    return false

  const comp = adjective.senses?.find(sense => sense.forms?.comp)?.forms?.comp ?? adjective.gloss.forms.comp

  return Boolean(comp && (comp.startsWith('более ') || comp.startsWith('менее ')))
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
  const analyticComparative = hasAnalyticComparative(fills)
  const explicitPatient = formula.id === 'F-ba' || formula.id === 'F-bei'
  // Если русское сказуемое уже содержит объект, инверсия 被 дублирует
  // этот объект: «Книгу взял книгу взаймы я». Выбираем естественный
  // порядок слов, сохраняя значение действия и его исполнителя.
  const template = formula.id === 'F-bei' && shouldOmit('patient', fills, true)
    ? '{agent:nom} {predicate:pastPerf:agr(agent)} {patient:acc}'
    : formula.gloss
  /** Шаблон требует совершенного прошедшего сказуемого (pastPerf). */
  const completedFrame = /\{predicate\d*:pastPerf(?::|\})/u.test(template)

  const result = template.replace(PLACEHOLDER, (token: string, ...args: unknown[]) => {
    const offset = Number(args[args.length - 2])
    const placeholder = parsePlaceholder(token)

    if (!placeholder)
      return token

    if (shouldOmit(placeholder.role, fills, explicitPatient))
      return ''

    const fill = fillForRole(placeholder.role, fills)

    if (!fill?.character) {
      if (!placeholder.optional)
        degraded = true

      return ''
    }

    if (analyticComparative && placeholder.role === 'b' && placeholder.tag === 'gen' && fill.lexeme) {
      const nominative = fill.lexeme.gloss.forms.nom ?? fill.lexeme.gloss.lemma

      return `, чем ${nominative}`
    }

    const form = formFor(placeholder, fills, completedFrame)

    if (!form) {
      degraded = true

      return fill.lexeme?.gloss.lemma ?? fill.character.translation
    }

    const prefix = isPatientRole(placeholder.role) ? patientPrefixForRole(placeholder.role, fills, completedFrame) : ''
    const needsEpentheticN = Boolean(fill.lexeme?.gloss.pronounN)
      && !form.startsWith('н')
      && (isPatientRole(placeholder.role)
        ? Boolean(prefix)
        : prepositionBefore(template, offset))
    const rendered = needsEpentheticN ? `н${form}` : form

    return `${prepositionFor(prefix, rendered)}${rendered}`
  })

  return {
    translation: polish(result, template),
    degraded,
  }
}
