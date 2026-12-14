import type { CharacterData, DictionaryNote, DictionaryStructureKind } from '@dao-of-ink/data'

export interface ResolvedCharacterStructure {
  kind: DictionaryStructureKind
  note: string
  parts?: readonly string[]
  semantic?: { glyph: string, meaning: string }
  phonetic?: { glyph: string, pinyin: string }
  isAuto: boolean
}

const SEMANTIC_RADICAL_MEANINGS: Readonly<Record<string, string>> = {
  '氵': 'вода, жидкость',
  '水': 'вода, поток',
  '木': 'дерево, древесина',
  '火': 'огонь, тепло',
  '灬': 'огонь, жар',
  '土': 'земля, почва',
  '金': 'металл',
  '钅': 'металл, орудие',
  '口': 'рот, речь, еда',
  '言': 'слово, речь',
  '讠': 'слово, речь',
  '心': 'сердце, чувство',
  '忄': 'душа, эмоция',
  '手': 'рука, действие',
  '扌': 'рука, действие',
  '足': 'нога, шаг',
  '⻊': 'нога, движение',
  '辶': 'путь, перемещение',
  '人': 'человек',
  '亻': 'человек',
  '女': 'женщина, родство',
  '子': 'ребёнок',
  '日': 'солнце, день, свет',
  '月': 'луна; тело, мясо',
  '目': 'глаз, взгляд',
  '艹': 'трава, растение',
  '竹': 'бамбук',
  '⺮': 'бамбук, свиток',
  '米': 'рис, зерно',
  '糸': 'нить, ткань',
  '纟': 'нить, ткань',
  '贝': 'раковина, ценность',
  '雨': 'дождь, погода',
  '风': 'ветер',
  '门': 'дверь, проём',
  '山': 'гора',
  '石': 'камень',
  '田': 'поле',
  '车': 'повозка, транспорт',
  '马': 'лошадь',
  '鱼': 'рыба',
  '鸟': 'птица',
  '虫': 'насекомое, мелкое существо',
  '犬': 'собака, зверь',
  '犭': 'зверь, животное',
  '衣': 'одежда',
  '衤': 'одежда, ткань',
  '食': 'пища, еда',
  '饣': 'пища, еда',
  '示': 'знак, обряд',
  '礻': 'обряд, дух',
  '玉': 'нефрит, ценность',
  '王': 'нефрит; правитель',
  '疒': 'болезнь',
  '力': 'сила, усилие',
  '刀': 'нож, резать',
  '刂': 'нож, деление',
  '广': 'навес, строение',
  '宀': 'крыша, дом',
  '穴': 'пещера, углубление',
  '厂': 'склон, мастерская',
  '户': 'двор, дверь',
  '页': 'голова, лист',
  '耳': 'ухо, слух',
  '鼻': 'нос',
  '骨': 'кость',
  '血': 'кровь',
  '舟': 'лодка',
  '斤': 'топор, вес',
  '戈': 'копьё, оружие',
  '弓': 'лук (оружие)',
  '矢': 'стрела',
  '禾': 'злаки, урожай',
  '羊': 'овца',
  '牛': 'корова, бык',
  '牜': 'бык, скот',
  '夕': 'вечер, ночь',
  '大': 'большой',
  '小': 'малый',
  '十': 'десять, полнота',
  '巾': 'ткань, платок',
  '尸': 'тело, жилище',
  '彳': 'шаг, улица',
  '攵': 'действие рукой, удар',
  '欠': 'вдох, нехватка',
  '见': 'видеть',
  '走': 'идти, бежать',
  '立': 'стоять',
  '音': 'звук',
  '白': 'белый, светлый',
  '黑': 'чёрный, тёмный',
  '青': 'зелёный, синий, свежий',
  '赤': 'красный',
  '黄': 'жёлтый',
  '皿': 'посуда, сосуд',
  '瓦': 'черепица, глина',
  '革': 'кожа, перемена',
  '韦': 'выделанная кожа',
  '羽': 'перо, полёт',
  '角': 'рог, угол',
  '皮': 'кожа, оболочка',
  '甘': 'сладкий',
  '生': 'жизнь, рост',
  '用': 'применение',
  '酉': 'сосуд, напиток',
  '里': 'деревня, мера пути',
  '高': 'высокий',
  '长': 'длинный',
  '老': 'старый',
  '气': 'воздух, дыхание',
  '几': 'столик',
  '工': 'труд, ремесло',
  '己': 'сам',
  '又': 'правая рука',
  '卜': 'гадание',
  '匕': 'ложка, сравнение',
}

const TONE_VOWEL_MAP: Readonly<Record<string, string>> = {
  ā: 'a',
  á: 'a',
  ǎ: 'a',
  à: 'a',
  ē: 'e',
  é: 'e',
  ě: 'e',
  è: 'e',
  ī: 'i',
  í: 'i',
  ǐ: 'i',
  ì: 'i',
  ō: 'o',
  ó: 'o',
  ǒ: 'o',
  ò: 'o',
  ū: 'u',
  ú: 'u',
  ǔ: 'u',
  ù: 'u',
  ǖ: 'v',
  ǘ: 'v',
  ǚ: 'v',
  ǜ: 'v',
  ü: 'v',
}

const INITIAL_GROUPS: Readonly<Record<string, string>> = {
  b: 'labial',
  p: 'labial',
  m: 'labial',
  f: 'labial',
  d: 'alveolar',
  t: 'alveolar',
  n: 'liquid',
  l: 'liquid',
  g: 'velar',
  k: 'velar',
  h: 'velar',
  j: 'palatal',
  q: 'palatal',
  x: 'palatal',
  zh: 'sibilant',
  ch: 'sibilant',
  sh: 'sibilant',
  r: 'sibilant',
  z: 'sibilant',
  c: 'sibilant',
  s: 'sibilant',
}

const RIME_EQUIVALENCES: Readonly<Record<string, string>> = {
  an: 'an',
  ang: 'an',
  en: 'en',
  eng: 'en',
  in: 'in',
  ing: 'in',
  ian: 'ian',
  iang: 'ian',
  uan: 'uan',
  uang: 'uan',
  ao: 'ao',
  ou: 'ou',
  ai: 'ai',
  ei: 'ei',
  ui: 'ei',
  uo: 'uo',
  ong: 'ong',
  iong: 'ong',
}

/** Нормализует пиньинь в базовый слог без тона и пробелов. */
export function normalizePinyinSyllable(raw: string): string {
  const first = raw.split(/[,/;\s]+/)[0] ?? ''
  let out = ''

  for (const ch of first.toLowerCase()) {
    if (ch >= '1' && ch <= '5')
      continue

    out += TONE_VOWEL_MAP[ch] ?? ch
  }

  return out.replace(/[^a-z]/g, '')
}

function splitInitialRime(syllable: string): { initial: string, rime: string } {
  const two = syllable.slice(0, 2)

  if (two === 'zh' || two === 'ch' || two === 'sh')
    return { initial: two, rime: syllable.slice(2) }

  const one = syllable[0] ?? ''

  if ('bpmfdtnlgkhjqxrzcsyw'.includes(one))
    return { initial: one, rime: syllable.slice(1) }

  return { initial: '', rime: syllable }
}

function isPhoneticMatch(charPinyin: string, partPinyin: string): 'exact' | 'close' | null {
  const target = normalizePinyinSyllable(charPinyin)
  const part = normalizePinyinSyllable(partPinyin)

  if (!target || !part)
    return null

  if (target === part)
    return 'exact'

  const a = splitInitialRime(target)
  const b = splitInitialRime(part)
  const aRime = RIME_EQUIVALENCES[a.rime] ?? a.rime
  const bRime = RIME_EQUIVALENCES[b.rime] ?? b.rime

  if (a.rime && a.rime === b.rime) {
    if (!a.initial || !b.initial || INITIAL_GROUPS[a.initial] === INITIAL_GROUPS[b.initial])
      return 'close'
  }

  if (a.initial && a.initial === b.initial && aRime === bRime)
    return 'close'

  if (aRime.length >= 2 && aRime === bRime && a.initial && b.initial && INITIAL_GROUPS[a.initial] === INITIAL_GROUPS[b.initial])
    return 'close'

  return null
}

function resolveComponents(character: CharacterData, catalogById: ReadonlyMap<string, CharacterData>, catalogByGlyph: ReadonlyMap<string, CharacterData>): CharacterData[] {
  const resolved: CharacterData[] = []

  for (const raw of character.components) {
    const found = catalogById.get(raw) ?? catalogByGlyph.get(raw)

    if (found)
      resolved.push(found)
  }

  return resolved
}

/**
 * Возвращает разбор структуры иероглифа: приоритетно из курируемых заметок,
 * а для остального каталога (включая весь HSK 1–3) выводит ключ и фонетик автоматически.
 */
export function resolveCharacterStructure(
  character: CharacterData,
  catalogById: ReadonlyMap<string, CharacterData>,
  curatedNotes?: Readonly<Record<string, DictionaryNote | undefined>>,
  catalogByGlyph?: ReadonlyMap<string, CharacterData>,
): ResolvedCharacterStructure {
  const curated = curatedNotes?.[character.char]?.structure

  if (curated) {
    const inferredKind: DictionaryStructureKind = curated.kind
      ?? (curated.phonetic ? 'phonosemantic' : (curated.parts?.length ? 'compound-ideograph' : 'pictograph'))

    return {
      kind: inferredKind,
      note: curated.note,
      parts: curated.parts,
      semantic: curated.semantic,
      phonetic: curated.phonetic,
      isAuto: false,
    }
  }

  const glyphMap = catalogByGlyph ?? new Map(Array.from(catalogById.values(), item => [item.char, item] as const))
  const components = resolveComponents(character, catalogById, glyphMap)

  if (components.length === 0) {
    const kind: DictionaryStructureKind = character.tier === 0 ? 'pictograph' : 'ideograph'

    return {
      kind,
      note: character.etymology || `Базовый знак («${character.translation}»). Служит самостоятельной основой или ключом в более сложных иероглифах.`,
      isAuto: true,
    }
  }

  const parts = components.map(item => item.char)
  let bestPhonetic: { comp: CharacterData, quality: 'exact' | 'close' } | null = null

  for (const comp of components) {
    const quality = isPhoneticMatch(character.pinyin, comp.pinyin)

    if (quality === 'exact') {
      bestPhonetic = { comp, quality }
      break
    }

    if (quality === 'close' && !bestPhonetic)
      bestPhonetic = { comp, quality }
  }

  const semanticComp = components.find((comp) => {
    if (bestPhonetic && comp.id === bestPhonetic.comp.id)
      return false

    return Boolean(SEMANTIC_RADICAL_MEANINGS[comp.char])
  }) ?? components.find(comp => (!bestPhonetic || comp.id !== bestPhonetic.comp.id))

  if (bestPhonetic && semanticComp) {
    const semMeaning = SEMANTIC_RADICAL_MEANINGS[semanticComp.char] ?? semanticComp.translation
    const phoneticRaw = bestPhonetic.comp.pinyin.split(/[,/;\s]+/)[0] ?? bestPhonetic.comp.pinyin
    const targetRaw = character.pinyin.split(/[,/;\s]+/)[0] ?? character.pinyin
    const relation = bestPhonetic.quality === 'exact'
      ? `точно задаёт слог (${phoneticRaw} → ${targetRaw})`
      : `подсказывает созвучие (${phoneticRaw} → ${targetRaw})`

    return {
      kind: 'phonosemantic',
      parts,
      semantic: { glyph: semanticComp.char, meaning: semMeaning },
      phonetic: { glyph: bestPhonetic.comp.char, pinyin: `${phoneticRaw} → ${targetRaw}` },
      note: `Фоносемантический знак: ключ ${semanticComp.char} («${semMeaning}») задаёт сферу смысла, а фонетик ${bestPhonetic.comp.char} ${relation}.`,
      isAuto: true,
    }
  }

  const primarySemantic = components.find(comp => Boolean(SEMANTIC_RADICAL_MEANINGS[comp.char]))
  const partsSummary = components
    .map(comp => `${comp.char} («${SEMANTIC_RADICAL_MEANINGS[comp.char] ?? comp.translation}»)`)
    .join(' + ')

  return {
    kind: 'compound-ideograph',
    parts,
    ...(primarySemantic
      ? {
          semantic: {
            glyph: primarySemantic.char,
            meaning: SEMANTIC_RADICAL_MEANINGS[primarySemantic.char] ?? primarySemantic.translation,
          },
        }
      : {}),
    note: `Составной знак: ${partsSummary}. Смысл складывается из взаимодействия этих частей${character.etymology ? ` (${character.etymology})` : ''}.`,
    isAuto: true,
  }
}
