import type { SpellFormulaDefinition, SpellFormulaSlot } from '../entities/amulet'

type FormulaSlot = Omit<SpellFormulaSlot, 'index'>

function glyphs(label: string, allowedGlyphs: string, icon = 'i-mdi-feather'): FormulaSlot {
  return {
    label: [...allowedGlyphs].length === 1 ? `${label} ${allowedGlyphs}` : label,
    roleHint: label,
    icon,
    allowedPartsOfSpeech: [],
    allowedGlyphs,
  }
}

function ordered(...slots: FormulaSlot[]): SpellFormulaSlot[] {
  return slots.map((slot, index) => ({ index, ...slot }))
}

const person = glyphs('Субъект', '我你他她', 'i-mdi-account-outline')
const verb = glyphs('Действие', '喝看买吃', 'i-mdi-lightning-bolt-outline')
const object = glyphs('Предмет', '茶水书米鱼饭', 'i-mdi-cube-outline')
const adjective = glyphs('Признак', '高大小冷热好新旧')
const weather = glyphs('Осадки', '雨雪', 'i-mdi-weather-rainy')
const motion = glyphs('Действие', '去来走', 'i-mdi-walk')

function objectForVerb(verbIndex: number): FormulaSlot {
  return {
    ...object,
    agreesWith: {
      slotIndex: verbIndex,
      allowedByGlyph: { 喝: '茶水', 看: '书鱼', 买: '茶书米鱼水饭', 吃: '饭鱼' },
    },
  }
}

const descriptionAdjective: FormulaSlot = {
  ...adjective,
  agreesWith: {
    slotIndex: 0,
    allowedByGlyph: {
      我: '高冷热好',
      你: '高冷热好',
      他: '高冷热好',
      她: '高冷热好',
      山: '高大小',
      风: '大',
      茶: '冷热好',
      水: '冷热',
      书: '大小好新旧',
      门: '高大小新旧',
    },
  },
}

const comparisonTarget: FormulaSlot = {
  ...person,
  agreesWith: {
    slotIndex: 0,
    allowedByGlyph: { 我: '你他她', 你: '我他她', 他: '我你她', 她: '我你他' },
  },
}

export const CAMPAIGN_FORMULAS: readonly SpellFormulaDefinition[] = [
  {
    id: 'F-question',
    title: 'Вопрос с 吗',
    shortTitle: 'Вопрос',
    chineseTitle: '吗字疑问句',
    description: 'Субъект → действие → предмет → 吗.',
    note: 'Частица 吗 превращает утверждение в вопрос, на который можно ответить «да» или «нет». Порядок остальной фразы сохраняется.',
    minReputation: 0,
    priceCopper: 16,
    baseValueCopper: 28,
    exampleChinese: '你喝茶吗',
    examplePinyin: 'ni3 he1 cha2 ma5',
    exampleTranslation: 'Ты пьёшь чай?',
    slots: ordered(
      person,
      verb,
      objectForVerb(1),
      glyphs('Вопросительная частица', '吗'),
    ),
  },
  {
    id: 'F-possession',
    title: 'Принадлежность с 的',
    shortTitle: 'Принадлежность',
    chineseTitle: '领属的字结构',
    description: 'Владелец → 的 → предмет.',
    note: 'В словосочетании с 的 владелец стоит перед тем, что ему принадлежит. 的 здесь читается нейтральным тоном de.',
    minReputation: 12,
    priceCopper: 24,
    baseValueCopper: 34,
    exampleChinese: '我的书',
    examplePinyin: 'wo3 de5 shu1',
    exampleTranslation: 'Моя книга',
    slots: ordered(person, glyphs('Показатель принадлежности', '的'), object),
  },
  {
    id: 'F-degree',
    title: 'Описание с 很',
    shortTitle: 'Признак',
    chineseTitle: '程度副词很',
    description: 'Субъект → 很 → признак.',
    note: '很 ставится перед прилагательным. В нейтральной фразе часто помогает связать субъект и признак и не обязательно означает «очень».',
    minReputation: 30,
    priceCopper: 31,
    baseValueCopper: 42,
    exampleChinese: '山很高',
    examplePinyin: 'shan1 hen3 gao1',
    exampleTranslation: 'Гора высокая',
    slots: ordered(glyphs('Субъект', '我你他她山风茶水书门'), glyphs('Наречие степени', '很'), descriptionAdjective),
  },
  {
    id: 'F-modal',
    title: 'Намерение с 要',
    shortTitle: 'Намерение',
    chineseTitle: '要加动词',
    description: 'Субъект → 要 → действие → предмет.',
    note: '要 перед другим глаголом означает, что человек хочет или собирается что-то сделать.',
    minReputation: 49,
    priceCopper: 38,
    baseValueCopper: 49,
    exampleChinese: '我要买书',
    examplePinyin: 'wo3 yao4 mai3 shu1',
    exampleTranslation: 'Я хочу купить книгу',
    slots: ordered(
      person,
      glyphs('Намерение', '要'),
      verb,
      objectForVerb(2),
    ),
  },
  {
    id: 'F-progressive',
    title: 'Действие в процессе',
    shortTitle: 'Сейчас',
    chineseTitle: '在加动词',
    description: 'Субъект → 在 → действие → предмет.',
    note: '在 перед глаголом показывает действие, которое уже идёт в момент речи. 在 с названием места выполняет другую роль.',
    minReputation: 70,
    priceCopper: 45,
    baseValueCopper: 56,
    exampleChinese: '他在看书',
    examplePinyin: 'ta1 zai4 kan4 shu1',
    exampleTranslation: 'Он сейчас читает книгу',
    slots: ordered(
      person,
      glyphs('Показатель процесса', '在'),
      verb,
      objectForVerb(2),
    ),
  },
  {
    id: 'F-comparison',
    title: 'Сравнение с 比',
    shortTitle: 'Сравнение',
    chineseTitle: '比字句',
    description: 'Кого сравниваем → 比 → с кем сравниваем → признак.',
    note: 'С перестановкой участников меняется смысл сравнения. После сравниваемых предметов укажите общий признак.',
    minReputation: 95,
    priceCopper: 53,
    baseValueCopper: 63,
    exampleChinese: '他比我高',
    examplePinyin: 'ta1 bi3 wo3 gao1',
    exampleTranslation: 'Он выше меня',
    slots: ordered(
      person,
      glyphs('Показатель сравнения', '比'),
      comparisonTarget,
      glyphs('Признак', '高大小'),
    ),
  },
  {
    id: 'F-cause',
    title: 'Причина и следствие',
    shortTitle: 'Причина',
    chineseTitle: '因为……所以……',
    description: '因为 → погода → 所以 → субъект → 不 → действие.',
    note: '因为 открывает часть с причиной, а 所以 вводит следствие. В обычном письме между этими частями можно поставить запятую.',
    minReputation: 120,
    priceCopper: 64,
    baseValueCopper: 78,
    exampleChinese: '因为下雨所以我不去',
    examplePinyin: 'yin1 wei4 xia4 yu3 suo3 yi3 wo3 bu2 qu4',
    exampleTranslation: 'Из-за дождя я не пойду',
    slots: ordered(
      glyphs('Причина', '因'),
      glyphs('Причина', '为'),
      glyphs('Идут осадки', '下'),
      weather,
      glyphs('Следствие', '所'),
      glyphs('Следствие', '以'),
      person,
      glyphs('Отрицание', '不'),
      motion,
    ),
  },
  {
    id: 'F-concession',
    title: 'Уступка с 虽然 и 但',
    shortTitle: 'Уступка',
    chineseTitle: '虽然……但……',
    description: '虽然 → погода → 但 → субъект → 还 → действие.',
    note: '虽然 вводит обстоятельство, которое могло бы помешать, а 但 — неожиданное решение. 还 подчёркивает «всё равно».',
    minReputation: 150,
    priceCopper: 76,
    baseValueCopper: 91,
    exampleChinese: '虽然下雨但我还去',
    examplePinyin: 'sui1 ran2 xia4 yu3 dan4 wo3 hai2 qu4',
    exampleTranslation: 'Хотя идёт дождь, я всё равно пойду',
    slots: ordered(
      glyphs('Уступка', '虽'),
      glyphs('Уступка', '然'),
      glyphs('Идут осадки', '下'),
      weather,
      glyphs('Противопоставление', '但'),
      person,
      glyphs('Всё равно', '还'),
      motion,
    ),
  },
  {
    id: 'F-conditional',
    title: 'Условие с 如果 и 就',
    shortTitle: 'Условие',
    chineseTitle: '如果……就……',
    description: '如果 → погода → субъект → 就 → 不 → действие.',
    note: '如果 вводит возможное условие. 就 стоит перед действием или его отрицанием и связывает решение с этим условием.',
    minReputation: 180,
    priceCopper: 90,
    baseValueCopper: 105,
    exampleChinese: '如果下雨我就不去',
    examplePinyin: 'ru2 guo3 xia4 yu3 wo3 jiu4 bu2 qu4',
    exampleTranslation: 'Если пойдёт дождь, я не пойду',
    slots: ordered(
      glyphs('Если', '如'),
      glyphs('Если', '果'),
      glyphs('Идут осадки', '下'),
      weather,
      person,
      glyphs('Тогда', '就'),
      glyphs('Отрицание', '不'),
      motion,
    ),
  },
]
