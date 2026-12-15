export interface LookalikePairData {
  authenticChar: string
  fakeChar: string
  hint: string
}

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

export interface CollocationEntryData {
  word: string
  pinyin: string
  translation: string
}

/**
 * Богатый словарь живых двусложных слов HSK 1–2 для разнообразных проверок
 * и «Торга за знание» (подстановка знака в слово).
 */
export const COLLOCATION_BANK: readonly CollocationEntryData[] = [
  { word: '水果', pinyin: 'shui3guo3', translation: 'фрукты' },
  { word: '喝水', pinyin: 'he1shui3', translation: 'пить воду' },
  { word: '买水', pinyin: 'mai3shui3', translation: 'купить воду' },
  { word: '热水', pinyin: 're4shui3', translation: 'горячая вода' },
  { word: '冷水', pinyin: 'leng3shui3', translation: 'холодная вода' },
  { word: '山水', pinyin: 'shan1shui3', translation: 'горы и воды (пейзаж)' },
  { word: '河水', pinyin: 'he2shui3', translation: 'речная вода' },
  { word: '雨水', pinyin: 'yu3shui3', translation: 'дождевая вода' },
  { word: '日月', pinyin: 'ri4yue4', translation: 'солнце и луна' },
  { word: '生日', pinyin: 'sheng1ri4', translation: 'день рождения' },
  { word: '今日', pinyin: 'jin1ri4', translation: 'сегодняшний день' },
  { word: '明日', pinyin: 'ming2ri4', translation: 'завтрашний день' },
  { word: '日记', pinyin: 'ri4ji4', translation: 'дневник' },
  { word: '三月', pinyin: 'san1yue4', translation: 'март' },
  { word: '月亮', pinyin: 'yue4liang5', translation: 'луна' },
  { word: '月饼', pinyin: 'yue4bing3', translation: 'лунный пряник' },
  { word: '一月', pinyin: 'yi1yue4', translation: 'январь' },
  { word: '五月', pinyin: 'wu3yue4', translation: 'май' },
  { word: '明天', pinyin: 'ming2tian1', translation: 'завтра' },
  { word: '明白', pinyin: 'ming2bai5', translation: 'понимать' },
  { word: '明年', pinyin: 'ming2nian2', translation: 'следующий год' },
  { word: '光明', pinyin: 'guang1ming2', translation: 'светлый, ясный' },
  { word: '女儿', pinyin: 'nv3er2', translation: 'дочь' },
  { word: '女人', pinyin: 'nv3ren2', translation: 'женщина' },
  { word: '女生', pinyin: 'nv3sheng1', translation: 'девушка / ученица' },
  { word: '儿子', pinyin: 'er2zi5', translation: 'сын' },
  { word: '孩子', pinyin: 'hai2zi5', translation: 'ребёнок' },
  { word: '杯子', pinyin: 'bei1zi5', translation: 'чашка' },
  { word: '桌子', pinyin: 'zhuo1zi5', translation: 'стол' },
  { word: '你好', pinyin: 'ni3hao3', translation: 'привет' },
  { word: '很好', pinyin: 'hen3hao3', translation: 'очень хорошо' },
  { word: '好人', pinyin: 'hao3ren2', translation: 'хороший человек' },
  { word: '好茶', pinyin: 'hao3cha2', translation: 'хороший чай' },
  { word: '好看', pinyin: 'hao3kan4', translation: 'красивый' },
  { word: '好吃', pinyin: 'hao3chi1', translation: 'вкусный' },
  { word: '你们', pinyin: 'ni3men5', translation: 'вы' },
  { word: '我们', pinyin: 'wo3men5', translation: 'мы' },
  { word: '他们', pinyin: 'ta1men5', translation: 'они' },
  { word: '喝茶', pinyin: 'he1cha2', translation: 'пить чай' },
  { word: '红茶', pinyin: 'hong2cha2', translation: 'чёрный (красный) чай' },
  { word: '绿茶', pinyin: 'lv4cha2', translation: 'зелёный чай' },
  { word: '茶杯', pinyin: 'cha2bei1', translation: 'чайная чашка' },
  { word: '茶馆', pinyin: 'cha2guan3', translation: 'чайная лавка' },
  { word: '买茶', pinyin: 'mai3cha2', translation: 'купить чай' },
  { word: '买书', pinyin: 'mai3shu1', translation: 'купить книгу' },
  { word: '买卖', pinyin: 'mai3mai4', translation: 'торговля' },
  { word: '看书', pinyin: 'kan4shu1', translation: 'читать книгу' },
  { word: '看见', pinyin: 'kan4jian4', translation: 'увидеть' },
  { word: '书本', pinyin: 'shu1ben3', translation: 'книги, учебники' },
  { word: '书店', pinyin: 'shu1dian4', translation: 'книжный магазин' },
  { word: '今天', pinyin: 'jin1tian1', translation: 'сегодня' },
  { word: '天气', pinyin: 'tian1qi4', translation: 'погода' },
  { word: '天空', pinyin: 'tian1kong1', translation: 'небо' },
  { word: '大人', pinyin: 'da4ren2', translation: 'взрослый' },
  { word: '大家', pinyin: 'da4jia1', translation: 'все вместе' },
  { word: '大山', pinyin: 'da4shan1', translation: 'большая гора' },
  { word: '大火', pinyin: 'da4huo3', translation: 'большой пожар' },
  { word: '大雨', pinyin: 'da4yu3', translation: 'сильный дождь' },
  { word: '小人', pinyin: 'xiao3ren2', translation: 'мелкий человек' },
  { word: '小心', pinyin: 'xiao3xin1', translation: 'осторожный' },
  { word: '小雨', pinyin: 'xiao3yu3', translation: 'мелкий дождь' },
  { word: '小河', pinyin: 'xiao3he2', translation: 'речка' },
  { word: '人民', pinyin: 'ren2min2', translation: 'народ' },
  { word: '家人', pinyin: 'jia1ren2', translation: 'члены семьи' },
  { word: '回家', pinyin: 'hui2jia1', translation: 'вернуться домой' },
  { word: '国家', pinyin: 'guo2jia1', translation: 'страна' },
  { word: '木头', pinyin: 'mu4tou5', translation: 'дерево, древесина' },
  { word: '树木', pinyin: 'shu4mu4', translation: 'деревья' },
  { word: '树林', pinyin: 'shu4lin2', translation: 'роща, лес' },
  { word: '森林', pinyin: 'sen1lin2', translation: 'густой лес' },
  { word: '火车', pinyin: 'huo3che1', translation: 'поезд' },
  { word: '火山', pinyin: 'huo3shan1', translation: 'вулкан' },
  { word: '土地', pinyin: 'tu3di4', translation: 'земля, почва' },
  { word: '高山', pinyin: 'gao1shan1', translation: 'высокая гора' },
  { word: '下雨', pinyin: 'xia4yu3', translation: 'идёт дождь' },
  { word: '下雪', pinyin: 'xia4xue3', translation: 'идёт снег' },
  { word: '雪人', pinyin: 'xue3ren2', translation: 'снеговик' },
  { word: '白云', pinyin: 'bai2yun2', translation: 'белое облако' },
  { word: '白天', pinyin: 'bai2tian1', translation: 'днём, светлое время' },
  { word: '人口', pinyin: 'ren2kou3', translation: 'население' },
  { word: '出口', pinyin: 'chu1kou3', translation: 'выход' },
  { word: '开心', pinyin: 'kai1xin1', translation: 'радостный' },
  { word: '心情', pinyin: 'xin1qing2', translation: 'настроение' },
  { word: '学习', pinyin: 'xue2xi2', translation: 'учиться' },
  { word: '学生', pinyin: 'xue2sheng1', translation: 'ученик' },
  { word: '学校', pinyin: 'xue2xiao4', translation: 'школа' },
  { word: '出来', pinyin: 'chu1lai2', translation: 'выходить' },
  { word: '回来', pinyin: 'hui2lai2', translation: 'возвращаться' },
  { word: '出去', pinyin: 'chu1qu4', translation: 'выйти наружу' },
  { word: '回去', pinyin: 'hui2qu4', translation: 'пойти обратно' },
  { word: '高兴', pinyin: 'gao1xing4', translation: 'радостный, довольный' },
  { word: '热茶', pinyin: 're4cha2', translation: 'горячий чай' },
  { word: '天气', pinyin: 'tian1qi4', translation: 'погода' },
  { word: '大风', pinyin: 'da4feng1', translation: 'сильный ветер' },
  { word: '小马', pinyin: 'xiao3ma3', translation: 'лошадка' },
  { word: '白马', pinyin: 'bai2ma3', translation: 'белая лошадь' },
  { word: '小鱼', pinyin: 'xiao3yu2', translation: 'рыбка' },
  { word: '金鱼', pinyin: 'jin1yu2', translation: 'золотая рыбка' },
  { word: '结果', pinyin: 'jie2guo3', translation: 'результат' },
  { word: '苹果', pinyin: 'ping2guo3', translation: 'яблоко' },
  { word: '花茶', pinyin: 'hua1cha2', translation: 'цветочный чай' },
  { word: '小花', pinyin: 'xiao3hua1', translation: 'цветочек' },
  { word: '不是', pinyin: 'bu2shi4', translation: 'не является' },
  { word: '不好', pinyin: 'bu4hao3', translation: 'плохо' },
  { word: '不要', pinyin: 'bu2yao4', translation: 'не надо' },
  { word: '正在', pinyin: 'zheng4zai4', translation: 'прямо сейчас' },
  { word: '现在', pinyin: 'xian4zai4', translation: 'сейчас' },
  { word: '在家', pinyin: 'zai4jia1', translation: 'дома' },
  { word: '多少', pinyin: 'duo1shao5', translation: 'сколько' },
  { word: '许多', pinyin: 'xu3duo1', translation: 'много' },
  { word: '朋友', pinyin: 'peng2you5', translation: 'друг' },
  { word: '老师', pinyin: 'lao3shi1', translation: 'учитель' },
  { word: '中国', pinyin: 'zhong1guo2', translation: 'Китай' },
  { word: '中文', pinyin: 'zhong1wen2', translation: 'китайский язык' },
  { word: '早上', pinyin: 'zao3shang5', translation: 'утро' },
  { word: '晚上', pinyin: 'wan3shang5', translation: 'вечер' },
  { word: '今年', pinyin: 'jin1nian2', translation: 'этот год' },
  { word: '去年', pinyin: 'qu4nian2', translation: 'прошлый год' },
]

/**
 * Пары визуально похожих иероглифов для встреч «Подделка с базара».
 * authenticChar — знак, который должен быть известен игроку; fakeChar — коварный двойник.
 */
export const VISUAL_LOOKALIKE_PAIRS: readonly LookalikePairData[] = [
  { authenticChar: '买', fakeChar: '卖', hint: 'У 卖 («продавать») сверху крест 十, а у 买 («покупать») его нет.' },
  { authenticChar: '日', fakeChar: '目', hint: 'У 日 («солнце») внутри одна черта, а у 目 («глаз») — две.' },
  { authenticChar: '月', fakeChar: '用', hint: 'В 用 («использовать») через середину проходит вертикальная черта, в 月 («луна») её нет.' },
  { authenticChar: '水', fakeChar: '冰', hint: 'Слева у 冰 («лёд») стоят две капли льда 冫, а чистая 水 («вода») без них.' },
  { authenticChar: '大', fakeChar: '太', hint: 'Внизу у 太 («слишком») добавлена лишняя точка, у 大 («большой») её нет.' },
  { authenticChar: '人', fakeChar: '入', hint: 'У 人 («человек») длинная черта идёт слева, у 入 («входить») — справа.' },
  { authenticChar: '木', fakeChar: '本', hint: 'У 本 («основа / книга») добавлена короткая черта у корня дерева 木.' },
  { authenticChar: '天', fakeChar: '夫', hint: 'У 夫 вертикаль пробивает верхнюю черту насквозь, а у 天 («небо») останавливается.' },
  { authenticChar: '土', fakeChar: '士', hint: 'У 土 («земля») длиннее нижняя черта, а у 士 («воин») — верхняя.' },
  { authenticChar: '王', fakeChar: '玉', hint: 'У 玉 («нефрит») справа внизу стоит точка, которой нет у 王.' },
  { authenticChar: '喝', fakeChar: '渴', hint: 'У 喝 («пить») слева ключ «рот» 口, а у 渴 («жаждать») — «вода» 氵.' },
  { authenticChar: '茶', fakeChar: '草', hint: 'У 茶 («чай») внизу «человек» и «дерево», а у 草 («трава») — 日 и 十.' },
  { authenticChar: '好', fakeChar: '妈', hint: 'Оба начинаются с 女, но в 好 («хороший») справа 子 («дитя»), а в 妈 — 马 («лошадь»).' },
  { authenticChar: '女', fakeChar: '安', hint: 'В 安 («покой») над 女 добавлена крыша 宀.' },
  { authenticChar: '子', fakeChar: '了', hint: 'У 子 («дитя») есть поперечная горизонтальная черта, у 了 её нет.' },
  { authenticChar: '口', fakeChar: '中', hint: 'У 中 («середина») вертикаль рассекает квадрат 口 насквозь.' },
  { authenticChar: '小', fakeChar: '少', hint: 'У 少 («мало») есть длинная косая черта снизу, у 小 («маленький») её нет.' },
  { authenticChar: '白', fakeChar: '百', hint: 'У 百 («сто») поверх 白 («белый») лежит горизонтальная черта 一.' },
  { authenticChar: '山', fakeChar: '出', hint: 'У 出 («выходить») две «горы» друг над другом, а не одна 山.' },
  { authenticChar: '火', fakeChar: '灭', hint: 'В 灭 («тушить») огонь 火 сверху накрыт чертой 一.' },
  { authenticChar: '林', fakeChar: '森', hint: 'В 林 («роща») два дерева 木, а в 森 («чаща») — три.' },
  { authenticChar: '我', fakeChar: '找', hint: 'У 找 («искать») слева ключ «рука» 扌, а у 我 («я») — своя левая часть.' },
  { authenticChar: '你', fakeChar: '他', hint: 'Оба начинаются с 亻, но справа у 你 («ты») — 尔, а у 他 («он») — 也.' },
  { authenticChar: '看', fakeChar: '着', hint: 'У 看 («смотреть») сверху рука 𠂇 над глазом 目, а у 着 — овечьи рога.' },
  { authenticChar: '书', fakeChar: '画', hint: 'У 书 («книга») компактный силуэт с точкой, у 画 («картина») внутри поле 田.' },
  { authenticChar: '雨', fakeChar: '雪', hint: 'У 雪 («снег») под ключом 雨 добавлен нижний элемент 彐.' },
  { authenticChar: '来', fakeChar: '米', hint: 'У 来 («приходить») сверху есть дополнительная горизонтальная черта над 米.' },
  { authenticChar: '去', fakeChar: '云', hint: 'У 去 («идти») сверху земля 土, а у 云 («облако») — две черты 二.' },
  { authenticChar: '家', fakeChar: '室', hint: 'Под крышей 宀 у 家 («дом / семья») стоит 豕, а у 室 («комната») — 至.' },
  { authenticChar: '明', fakeChar: '朋', hint: 'В 明 («светлый») рядом солнце 日 и луна 月, а в 朋 («друг») — две луны 月月.' },
]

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
]
