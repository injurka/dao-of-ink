import type { FeatureQueryData, SpellFormulaSlot } from '../types'

export interface SlotSpec {
  role: string
  label: string
  icon: string
  roleHint?: string
  fixedForm?: string
  pinyin?: string
  query?: FeatureQueryData
  bind?: string | string[]
  distinctFrom?: string | string[]
  optional?: boolean
  width?: number
  minWidth?: number
}

export function orderedSlots(...specs: SlotSpec[]): SpellFormulaSlot[] {
  return specs.map((spec, index) => ({
    index,
    role: spec.role,
    label: spec.label,
    roleHint: spec.roleHint ?? spec.label,
    icon: spec.icon,
    fixedForm: spec.fixedForm,
    pinyin: spec.pinyin,
    query: spec.query,
    bind: spec.bind,
    distinctFrom: spec.distinctFrom,
    optional: spec.optional,
    width: spec.width,
    minWidth: spec.minWidth,
  }))
}

export function fixedSlot(
  role: string,
  form: string,
  label: string,
  icon: string,
  pinyin?: string,
): SlotSpec {
  return {
    role,
    label,
    icon,
    fixedForm: form,
    pinyin,
    roleHint: label,
  }
}

/** Части речи и семантические классы, из которых собираются запросы. */
export const QUERY = {
  agent: { pos: ['pronoun', 'noun'], sem: ['person'] },
  pronounPerson: { pos: ['pronoun'], sem: ['person'] },
  subject: { pos: ['pronoun', 'noun'] },
  object: { pos: ['noun', 'pronoun'] },
  noun: { pos: ['noun'] },
  copulaPredicate: { pos: ['noun'] },
  numeral: { pos: ['numeral'] },
  measure: { pos: ['measure'] },
  verb: { pos: ['verb'] },
  /** Глагол с совершенными формами прошедшего времени (для тегов pastPerf). */
  perfectiveVerb: { pos: ['verb'], requiresGloss: ['completedM'] },
  verbOrModal: { pos: ['verb', 'modal_verb'] },
  /** Состояние/действие при явном субъекте: безличные погодные глаголы сюда не входят. */
  predicateState: { pos: ['verb', 'modal_verb', 'adjective'], excludeSem: ['weather'] },
  modal: { pos: ['modal_verb'] },
  adjective: { pos: ['adjective'] },
  comparativeAdjective: { pos: ['adjective'], requiresGloss: ['comp'] },
  time: { pos: ['time_word'], sem: ['time'] },
  weather: { pos: ['noun'], sem: ['weather'] },
  precipitation: { pos: ['noun'], sem: ['precipitation'] },
  causeCondition: { pos: ['verb', 'adjective'], requiresGloss: ['clause', 'clauseFut', 'gen'] },
  buNegation: { lexemeIds: ['L-bu'] },
  whWord: { lexemeIds: ['L-shenme'] },
  actionVerb: { pos: ['verb'], requiresGloss: ['fut1'] },
  motion: { pos: ['verb'], sem: ['motion'] },
  negation: { pos: ['adverb'], sem: ['negation'] },
} as const satisfies Record<string, FeatureQueryData>

export const ICON = {
  agent: 'i-mdi-account-outline',
  subject: 'i-mdi-account-outline',
  predicate: 'i-mdi-lightning-bolt-outline',
  object: 'i-mdi-cube-outline',
  negation: 'i-mdi-cancel',
  time: 'i-mdi-clock-outline',
  question: 'i-mdi-help-circle-outline',
  possessive: 'i-mdi-link-variant',
  degree: 'i-mdi-plus-circle-outline',
  adjective: 'i-mdi-tag-outline',
  modal: 'i-mdi-heart-outline',
  progressive: 'i-mdi-progress-clock',
  compare: 'i-mdi-scale-balance',
  cause: 'i-mdi-source-branch',
  weatherVerb: 'i-mdi-weather-rainy',
  weather: 'i-mdi-weather-pouring',
  consequence: 'i-mdi-arrow-right',
  concession: 'i-mdi-arrow-decision-outline',
  contrast: 'i-mdi-swap-horizontal',
  still: 'i-mdi-repeat',
  condition: 'i-mdi-help-rhombus-outline',
  then: 'i-mdi-arrow-right-bold',
  motion: 'i-mdi-walk',
} as const
