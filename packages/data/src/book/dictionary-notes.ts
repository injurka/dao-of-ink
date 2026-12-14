interface DictionaryExample {
  chinese: string
  pinyin: string
  translation: string
  note?: string
  parts?: readonly string[]
}

interface DictionaryStructure {
  note: string
  parts?: readonly string[]
}

export interface DictionaryNote {
  grammar?: string
  grammarRoles?: readonly string[]
  structure?: DictionaryStructure
  examples?: readonly DictionaryExample[]
}

const fruit: DictionaryExample = {
  chinese: '水果',
  pinyin: 'shui3guo3',
  translation: 'фрукты',
  note: 'Перед третьим тоном в 果 знак 水 звучит со вторым тоном. Словарное написание — shuǐguǒ.',
  parts: ['水', '果'],
}

/** Учебные заметки по знакам. Разборы 水, 本 и 水果 из Insight Book отредактированы для учебного каталога. */
export const dictionaryNotes: Readonly<Record<string, DictionaryNote | undefined>> = {
  水: {
    grammar: 'Количество воды можно уточнить с помощью меры или ёмкости. 一杯水 — стакан воды, 一瓶水 — бутылка воды.',
    structure: {
      note: '水 — самостоятельный знак и словарный ключ № 85. Слева в составных знаках часто пишется в форме 氵, например в 河 «река».',
      parts: ['氵'],
    },
    examples: [
      { chinese: '买水', pinyin: 'mai3 shui3', translation: 'купить воду' },
      { chinese: '喝水', pinyin: 'he1 shui3', translation: 'пить воду' },
      fruit,
    ],
  },
  本: {
    grammar: 'Счётное слово для книг, журналов и тетрадей. В словах вроде 根本 знак связан со значением «основа».',
    grammarRoles: ['measure_word', 'noun'],
    structure: {
      note: 'К знаку 木 «дерево» добавлена короткая черта у корня. Она указывает на основание дерева.',
      parts: ['木', '一'],
    },
    examples: [{ chinese: '一本书', pinyin: 'yi4 ben3 shu1', translation: 'одна книга' }],
  },
  木: {
    grammar: 'Часто встречается в составных словах со значением «дерево» или «древесина».',
    structure: { note: '木 — самостоятельный знак и словарный ключ № 75. Его можно увидеть дважды в 林 и трижды в 森.' },
    examples: [
      { chinese: '木头', pinyin: 'mu4tou5', translation: 'дерево, древесина' },
      { chinese: '树木', pinyin: 'shu4mu4', translation: 'деревья' },
    ],
  },
  林: {
    grammar: 'Обозначает рощу или лес. Часто входит в слова, называющие вид леса или группу деревьев.',
    structure: { note: 'Два знака 木 стоят рядом. Левая часть написана уже, чтобы поместиться в общий квадрат.' },
    examples: [
      { chinese: '树林', pinyin: 'shu4lin2', translation: 'роща, лес' },
      { chinese: '森林', pinyin: 'sen1lin2', translation: 'лес' },
    ],
  },
  果: {
    grammar: 'Значение «плод» легко узнать в словах о фруктах. В слове 结果 оно переносное: «результат».',
    structure: {
      note: 'Запомнить форму можно по образу плода на дереве. Верхняя часть выглядит как 田, а внизу видно 木.',
      parts: ['田', '木'],
    },
    examples: [
      fruit,
      { chinese: '结果', pinyin: 'jie2guo3', translation: 'результат' },
    ],
  },
  河: {
    grammar: 'Входит в названия рек и употребляется как существительное «река». Для счёта рек используется 条.',
    structure: { note: '氵 слева подсказывает значение, связанное с водой. 可 справа — фонетический компонент.' },
    examples: [{ chinese: '一条河', pinyin: 'yi4 tiao2 he2', translation: 'одна река' }],
  },
  森: {
    grammar: 'Чаще всего на начальном уровне встречается в слове 森林 «лес».',
    structure: { note: 'Три знака 木 расположены треугольником, один сверху и два снизу.' },
    examples: [{ chinese: '森林', pinyin: 'sen1lin2', translation: 'лес' }],
  },
  人: {
    grammar: 'Одна и та же форма означает «человек» или «люди». При счёте обычно употребляется 个.',
    examples: [{ chinese: '三个人', pinyin: 'san1 ge5 ren2', translation: 'три человека' }],
  },
  口: {
    grammar: 'Означает «рот», а в выражениях о составе семьи служит счётным словом.',
    examples: [{ chinese: '一家三口', pinyin: 'yi4 jia1 san1 kou3', translation: 'семья из трёх человек' }],
  },
  大: {
    grammar: 'Ставится перед существительным как определение. В роли сказуемого часто употребляется с 很.',
    examples: [
      { chinese: '大房子', pinyin: 'da4 fang2zi5', translation: 'большой дом' },
      { chinese: '房子很大。', pinyin: 'fang2zi5 hen3 da4.', translation: 'Дом большой.' },
    ],
  },
  小: {
    grammar: 'Перед существительным образует сочетания вроде 小猫 «котёнок». С 很 может быть сказуемым.',
    examples: [{ chinese: '这只猫很小。', pinyin: 'zhe4 zhi1 mao1 hen3 xiao3.', translation: 'Эта кошка маленькая.' }],
  },
  月: {
    grammar: 'Месяцы года называют числительным перед 月. Для длительности между числительным и 月 ставят 个.',
    examples: [
      { chinese: '三月', pinyin: 'san1yue4', translation: 'март' },
      { chinese: '三个月', pinyin: 'san1 ge5 yue4', translation: 'три месяца' },
    ],
  },
  好: {
    grammar: 'В чтении hǎo означает «хороший» или «хорошо». В вопросе 好吗 помогает предложить что-то и спросить, согласен ли собеседник.',
    examples: [{ chinese: '我们走，好吗？', pinyin: 'wo3men5 zou3, hao3 ma5?', translation: 'Пойдём, хорошо?' }],
  },
  喝: {
    grammar: 'После 喝 можно поставить название напитка. Схема «кто + 喝 + что» подходит для простого предложения.',
    structure: {
      note: '口 слева связан со значением, а 曷 справа служит фонетическим компонентом.',
      parts: ['口', '曷'],
    },
    examples: [{ chinese: '我喝茶。', pinyin: 'wo3 he1 cha2.', translation: 'Я пью чай.' }],
  },
  茶: {
    grammar: 'Чай можно посчитать по чашкам или по другой ёмкости, например 一杯茶 или 一壶茶.',
    examples: [{ chinese: '一杯茶', pinyin: 'yi4 bei1 cha2', translation: 'чашка чая' }],
  },
  书: {
    grammar: 'Для счёта книг употребляется 本. В сочетании 看书 глагол 看 означает «читать».',
    examples: [
      { chinese: '两本书', pinyin: 'liang3 ben3 shu1', translation: 'две книги' },
      { chinese: '看书', pinyin: 'kan4 shu1', translation: 'читать книгу' },
    ],
  },
  想: {
    grammar: 'Перед глаголом 想 часто означает «хотеть», а перед именем или местоимением может означать «скучать по кому-то».',
    examples: [
      { chinese: '我想去。', pinyin: 'wo3 xiang3 qu4.', translation: 'Я хочу пойти.' },
      { chinese: '我想你。', pinyin: 'wo3 xiang3 ni3.', translation: 'Я скучаю по тебе.' },
    ],
  },
  不: {
    grammar: 'Обычно ставится перед глаголом или прилагательным. Перед слогом четвёртого тона 不 произносится со вторым тоном.',
    examples: [
      { chinese: '不好', pinyin: 'bu4 hao3', translation: 'нехорошо' },
      { chinese: '不去', pinyin: 'bu2 qu4', translation: 'не идти' },
    ],
  },
  的: {
    grammar: 'Связывает определение с существительным. Фраза «владелец + 的 + предмет» показывает принадлежность.',
    examples: [{ chinese: '我的书', pinyin: 'wo3 de5 shu1', translation: 'моя книга' }],
  },
}
