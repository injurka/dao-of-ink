import type { FeatureQueryData, LexemeData } from '@dao-of-ink/data'

export interface BindTarget {
  role: string
  frameRole: string
  /** 'role.frame?' — роль проверяется, только если она открыта у опорного слова. */
  optional?: boolean
}

const POS_LABELS: Record<string, string> = {
  noun: 'существительное',
  pronoun: 'местоимение',
  verb: 'глагол',
  modal_verb: 'модальный глагол',
  adjective: 'прилагательное',
  adverb: 'наречие',
  time_word: 'слово времени',
  particle: 'частица',
  measure: 'счётное слово',
  numeral: 'числительное',
  conjunction: 'союз',
  preposition: 'предлог',
}

const SEM_LABELS: Record<string, string> = {
  'person': 'одушевлённое лицо',
  'liquid': 'жидкость',
  'water': 'вода',
  'tea': 'чай',
  'food': 'еда',
  'readable': 'текст для чтения',
  'visual': 'объект наблюдения',
  'thing': 'предмет',
  'place': 'место',
  'weather': 'погода',
  'precipitation': 'осадки',
  'time': 'время',
  'motion': 'движение',
  'tall': 'высота',
  'sized': 'размер',
  'temperature': 'температура',
  'ageable': 'возраст',
  'negation': 'отрицание',
  'stationery': 'письменные принадлежности и тексты',
  'craft': 'ремесло и материалы',
  'utensil': 'утварь',
  'clothing': 'одежда',
  'animal': 'животные',
  'plant': 'растения',
  'transport': 'транспорт',
  'family': 'семья',
  'education': 'учёба',
  'market': 'торговля',
  'home': 'дом и быт',
  'landscape': 'пейзаж',
  'travel': 'путешествия',
  'fruit': 'фрукты',
  'drinkware': 'питьевая посуда',
  'meal': 'готовая еда',
  'profession': 'профессии',
  'weather-view': 'погода и небо',
  'health': 'здоровье',
  'art': 'искусство',
  'history': 'история',
  'cinema': 'кино',
  'music': 'музыка',
}

function labels(values: readonly string[], dictionary: Record<string, string>): string {
  return values.map(value => dictionary[value] ?? value).join(' / ')
}

/** Все перечисленные условия запроса должны выполняться. */
export function matchesQuery(lexeme: LexemeData, query?: FeatureQueryData): boolean {
  if (!query)
    return true

  if (query.pos && !query.pos.some(pos => lexeme.pos.includes(pos)))
    return false

  if (query.sem && !query.sem.some(sem => lexeme.sem.includes(sem)))
    return false

  if (query.excludeSem && query.excludeSem.some(sem => lexeme.sem.includes(sem)))
    return false

  if (query.lexemeIds && !query.lexemeIds.includes(lexeme.id))
    return false

  if (query.forms && !query.forms.includes(lexeme.form))
    return false

  if (query.requiresGloss && !query.requiresGloss.every(tag => Boolean(lexeme.gloss.forms[tag])))
    return false

  return true
}

/** Человекочитаемая причина отказа запроса. */
export function queryFailure(lexeme: LexemeData, query?: FeatureQueryData): string | null {
  if (!query)
    return null

  if (query.pos && !query.pos.some(pos => lexeme.pos.includes(pos)))
    return `нужна часть речи: ${labels(query.pos, POS_LABELS)}`

  if (query.sem && !query.sem.some(sem => lexeme.sem.includes(sem)))
    return `нужен признак: ${labels(query.sem, SEM_LABELS)}`

  if (query.excludeSem && query.excludeSem.some(sem => lexeme.sem.includes(sem)))
    return `не подходит признак: ${labels(query.excludeSem, SEM_LABELS)}`

  if (query.lexemeIds && !query.lexemeIds.includes(lexeme.id))
    return 'это слово здесь не используется'

  if (query.forms && !query.forms.includes(lexeme.form))
    return `нужна форма: ${query.forms.join(' / ')}`

  if (query.requiresGloss) {
    const missing = query.requiresGloss.filter(tag => !lexeme.gloss.forms[tag])

    if (missing.length > 0)
      return `у слова нет формы «${missing.join(' / ')}»`
  }

  return null
}

export function describeQuery(query?: FeatureQueryData): string {
  if (!query)
    return 'любое слово'

  const parts: string[] = []

  if (query.sem)
    parts.push(labels(query.sem, SEM_LABELS))
  else if (query.pos)
    parts.push(labels(query.pos, POS_LABELS))

  if (query.excludeSem)
    parts.push(`не ${labels(query.excludeSem, SEM_LABELS)}`)

  if (query.requiresGloss)
    parts.push(`форма: ${query.requiresGloss.join(' / ')}`)

  return parts.join(' · ') || 'любое слово'
}

export function parseBind(bind: string): BindTarget | null {
  const [role, frameRole] = bind.split('.', 2)

  if (!role || !frameRole)
    return null

  const optional = frameRole.endsWith('?')

  return {
    role,
    frameRole: optional ? frameRole.slice(0, -1) : frameRole,
    optional,
  }
}

export function parseBinds(bind?: string | string[]): BindTarget[] {
  if (!bind)
    return []

  return (Array.isArray(bind) ? bind : [bind])
    .map(parseBind)
    .filter((target): target is BindTarget => target !== null)
}

export function frameQuery(lexeme: LexemeData, frameRole: string): FeatureQueryData | undefined {
  return lexeme.frame?.roles[frameRole]
}

export function hasFrameRole(lexeme: LexemeData, frameRole: string): boolean {
  return Boolean(lexeme.frame?.roles[frameRole])
}
