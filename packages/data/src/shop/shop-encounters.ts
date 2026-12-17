import { residentMemoryPersonas } from './resident-orders'

export interface ScrambledAmuletTemplateData {
  id: string
  correctChars: readonly string[]
  scrambledChars: readonly string[]
  swapIndices: readonly [number, number]
  translation: string
  explanation: string
}

export interface CustomerMemoryPersonaData {
  personaKey: string
  matchNames: readonly string[]
  tabletFollowUp: string
  amuletFollowUp: string
}

export { COLLOCATION_BANK, type CollocationEntryData } from '../grammar/collocations'

export { type LookalikePairData, VISUAL_LOOKALIKE_PAIRS } from './lookalike-pairs'

/**
 * Шаблоны испорченных амулетов с нарушенным порядком слов (для осмотра подделок).
 * Подбираются только те, чьи знаки уже открыты игроком.
 */
export const SCRAMBLED_AMULET_TEMPLATES: readonly ScrambledAmuletTemplateData[] = [
  {
    id: 'fake-amulet-buy-water',
    correctChars: ['你', '买', '水'],
    scrambledChars: ['水', '买', '你'],
    swapIndices: [0, 2],
    translation: 'Ты покупаешь воду',
    explanation: 'В базовом порядке SVO сначала идёт тот, кто действует (你), а предмет (水) — после глагола 买.',
  },
  {
    id: 'fake-amulet-drink-tea-q',
    correctChars: ['你', '喝', '茶', '吗'],
    scrambledChars: ['你', '茶', '喝', '吗'],
    swapIndices: [1, 2],
    translation: 'Ты пьёшь чай?',
    explanation: 'Глагол 喝 («пить») всегда стоит перед объектом 茶 («чай»), а вопросительная частица 吗 замыкает фразу.',
  },
  {
    id: 'fake-amulet-buy-water-q',
    correctChars: ['你', '买', '水', '吗'],
    scrambledChars: ['你', '买', '吗', '水'],
    swapIndices: [2, 3],
    translation: 'Ты покупаешь воду?',
    explanation: 'Вопросительная частица 吗 всегда ставится в самый конец утверждения.',
  },
  {
    id: 'fake-amulet-my-tea',
    correctChars: ['我', '的', '茶'],
    scrambledChars: ['我', '茶', '的'],
    swapIndices: [1, 2],
    translation: 'Мой чай',
    explanation: 'Притяжательная частица 的 стоит между владельцем (我) и предметом (茶).',
  },
  {
    id: 'fake-amulet-my-book',
    correctChars: ['我', '的', '书'],
    scrambledChars: ['书', '的', '我'],
    swapIndices: [0, 2],
    translation: 'Моя книга',
    explanation: 'Сначала указывается владелец (我), затем частица 的, и только потом сам предмет (书).',
  },
  {
    id: 'fake-amulet-tea-good',
    correctChars: ['茶', '很', '好'],
    scrambledChars: ['好', '很', '茶'],
    swapIndices: [0, 2],
    translation: 'Чай очень хороший',
    explanation: 'Описываемый предмет (茶) стоит в начале, затем связка степени 很 и признак 好.',
  },
  {
    id: 'fake-amulet-not-drink-water',
    correctChars: ['我', '不', '喝', '水'],
    scrambledChars: ['我', '喝', '不', '水'],
    swapIndices: [1, 2],
    translation: 'Я не пью воду',
    explanation: 'Отрицание 不 ставится строго перед глаголом 喝, а не после него.',
  },
  {
    id: 'fake-amulet-want-tea',
    correctChars: ['我', '要', '喝', '茶'],
    scrambledChars: ['我', '喝', '要', '茶'],
    swapIndices: [1, 2],
    translation: 'Я хочу выпить чаю',
    explanation: 'Модальный глагол 要 («хотеть / собираться») стоит перед основным глаголом 喝.',
  },
  {
    id: 'fake-amulet-reading-book',
    correctChars: ['我', '在', '看', '书'],
    scrambledChars: ['我', '看', '在', '书'],
    swapIndices: [1, 2],
    translation: 'Я сейчас читаю книгу',
    explanation: 'Маркер процесса 在 ставится непосредственно перед глаголом 看.',
  },
  {
    id: 'fake-amulet-i-read-book',
    correctChars: ['我', '看', '书'],
    scrambledChars: ['书', '看', '我'],
    swapIndices: [0, 2],
    translation: 'Я читаю книгу',
    explanation: 'Подлежащее 我 открывает фразу, а объект 书 следует за глаголом 看.',
  },
]

/**
 * Сквозные реплики постоянных жителей, которые помнят прошлые сделки.
 * В шаблонах доступны плейсхолдеры `{item}` и `{translation}`.
 */
export const CUSTOMER_MEMORY_PERSONAS: readonly CustomerMemoryPersonaData[] = [
  {
    personaKey: 'крестьянин ли',
    matchNames: ['Крестьянин Ли'],
    tabletFollowUp: 'Мастер, твой прошлый знак «{item}» ({translation}) здорово выручил наши грядки! Снова пришёл к тебе за советом.',
    amuletFollowUp: 'Твой прошлый амулет «{item}» сработал на славу — в деревне о нём до сих пор говорят! Вот новая просьба.',
  },
  {
    personaKey: 'садовница мэй',
    matchNames: ['Садовница Мэй'],
    tabletFollowUp: 'После твоей прошлой таблички «{item}» ({translation}) в саду навели полный порядок! Зашла снова — доверяю только твоей кисти.',
    amuletFollowUp: 'Твой прошлый амулет «{item}» висит у чайного навеса и радует всех учеников! Поможешь и сегодня?',
  },
  {
    personaKey: 'торговка цай',
    matchNames: ['Торговка Цай'],
    tabletFollowUp: 'С твоей вывеской «{item}» ({translation}) покупатели сразу потянулись к моей корзине! Я теперь твой постоянный клиент.',
    amuletFollowUp: 'Твой прошлый амулет «{item}» приманил удачу на весь рынок! Напишешь для меня ещё кое-что?',
  },
  {
    personaKey: 'писец фан',
    matchNames: ['Писец Фан'],
    tabletFollowUp: 'Твоя табличка «{item}» ({translation}) до сих пор стоит у меня в архиве — почерк отменный. Вновь обращаюсь к мастеру.',
    amuletFollowUp: 'Свиток «{item}» с прошлого визита коллеги переписывали как образец! Сегодня у меня новая задача.',
  },
  {
    personaKey: 'чайный мастер чжоу',
    matchNames: ['Чайный мастер Чжоу', 'Мастер Чжоу'],
    tabletFollowUp: 'Гости чайной сразу заметили твой знак «{item}» ({translation}). Зашёл за новым пополнением для зала.',
    amuletFollowUp: 'Твой прошлый амулет «{item}» сработал — гостья улыбнулась и согласилась остаться на чай! Теперь нужен новый свиток.',
  },
  ...residentMemoryPersonas,
]
