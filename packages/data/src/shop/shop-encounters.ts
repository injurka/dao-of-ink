import { residentMemoryPersonas } from './resident-orders'

export interface CustomerMemoryPersonaData {
  personaKey: string
  matchNames: readonly string[]
  tabletFollowUp: string
  amuletFollowUp: string
}

export { COLLOCATION_BANK, type CollocationEntryData } from '../grammar/collocations'

export { type LookalikePairData, VISUAL_LOOKALIKE_PAIRS } from './lookalike-pairs'

export { SCRAMBLED_AMULET_TEMPLATES, type ScrambledAmuletTemplateData } from './scrambled-amulets'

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
