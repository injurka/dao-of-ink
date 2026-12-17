import { allCharacters } from '../characters'
import { lexicon } from '../grammar'
import { COLLOCATION_BANK } from '../grammar/collocations'

interface DictionaryExample {
  chinese: string
  pinyin: string
  translation: string
  note?: string
  parts?: readonly string[]
}

export type DictionaryStructureKind
  = | 'pictograph'
    | 'ideograph'
    | 'compound-ideograph'
    | 'phonosemantic'

export interface DictionaryStructure {
  kind?: DictionaryStructureKind
  note: string
  parts?: readonly string[]
  semantic?: { glyph: string, meaning: string }
  phonetic?: { glyph: string, pinyin: string }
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
const originalDictionaryNotes: Readonly<Record<string, DictionaryNote | undefined>> = {
  水: {
    grammar: 'Количество воды можно уточнить с помощью меры или ёмкости. 一杯水 — стакан воды, 一瓶水 — бутылка воды.',
    structure: {
      kind: 'pictograph',
      note: '水 — самостоятельный знак и словарный ключ № 85 (изображение струящейся реки). Слева в составных знаках часто пишется в форме 氵, например в 河 «река».',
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
      kind: 'ideograph',
      note: 'К знаку 木 «дерево» добавлена короткая черта у корня. Она указывает на основание дерева.',
      parts: ['木', '一'],
    },
    examples: [{ chinese: '一本书', pinyin: 'yi4 ben3 shu1', translation: 'одна книга' }],
  },
  木: {
    grammar: 'Часто встречается в составных словах со значением «дерево» или «древесина».',
    structure: {
      kind: 'pictograph',
      note: '木 — самостоятельный знак и словарный ключ № 75 (ствол, ветви и корни дерева). Его можно увидеть дважды в 林 и трижды в 森.',
    },
    examples: [
      { chinese: '木头', pinyin: 'mu4tou5', translation: 'дерево, древесина' },
      { chinese: '树木', pinyin: 'shu4mu4', translation: 'деревья' },
    ],
  },
  林: {
    grammar: 'Обозначает рощу или лес. Часто входит в слова, называющие вид леса или группу деревьев.',
    structure: {
      kind: 'compound-ideograph',
      note: 'Два знака 木 стоят рядом. Левая часть написана уже, чтобы поместиться в общий квадрат.',
      parts: ['木', '木'],
    },
    examples: [
      { chinese: '树林', pinyin: 'shu4lin2', translation: 'роща, лес' },
      { chinese: '森林', pinyin: 'sen1lin2', translation: 'лес' },
    ],
  },
  果: {
    grammar: 'Значение «плод» легко узнать в словах о фруктах. В слове 结果 оно переносное: «результат».',
    structure: {
      kind: 'pictograph',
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
    structure: {
      kind: 'phonosemantic',
      note: '氵 слева подсказывает значение, связанное с водой. 可 справа — фонетический компонент.',
      parts: ['氵', '可'],
      semantic: { glyph: '氵', meaning: 'вода, жидкость' },
      phonetic: { glyph: '可', pinyin: 'ke3' },
    },
    examples: [{ chinese: '一条河', pinyin: 'yi4 tiao2 he2', translation: 'одна река' }],
  },
  森: {
    grammar: 'Чаще всего на начальном уровне встречается в слове 森林 «лес».',
    structure: {
      kind: 'compound-ideograph',
      note: 'Три знака 木 расположены треугольником, один сверху и два снизу.',
      parts: ['木', '林'],
    },
    examples: [{ chinese: '森林', pinyin: 'sen1lin2', translation: 'лес' }],
  },
  人: {
    grammar: 'Одна и та же форма означает «человек» или «люди». При счёте обычно употребляется 个.',
    structure: {
      kind: 'pictograph',
      note: 'Силуэт идущего человека. Слева в составных знаках превращается в узкий ключ 亻 (как в 他, 们, 休).',
      parts: ['亻'],
    },
    examples: [{ chinese: '三个人', pinyin: 'san1 ge5 ren2', translation: 'три человека' }],
  },
  口: {
    grammar: 'Означает «рот», а в выражениях о составе семьи служит счётным словом.',
    structure: {
      kind: 'pictograph',
      note: 'Изображение открытого рта. В составных знаках часто указывает на речь, еду, питьё или звуки (喝, 吗, 听).',
    },
    examples: [{ chinese: '一家三口', pinyin: 'yi4 jia1 san1 kou3', translation: 'семья из трёх человек' }],
  },
  大: {
    grammar: 'Ставится перед существительным как определение. В роли сказуемого часто употребляется с 很.',
    structure: {
      kind: 'pictograph',
      note: 'Фигура человека, широко раскинувшего руки — отсюда значение «большой, великий».',
    },
    examples: [
      { chinese: '大房子', pinyin: 'da4 fang2zi5', translation: 'большой дом' },
      { chinese: '房子很大。', pinyin: 'fang2zi5 hen3 da4.', translation: 'Дом большой.' },
    ],
  },
  小: {
    grammar: 'Перед существительным образует сочетания вроде 小猫 «котёнок». С 很 может быть сказуемым.',
    structure: {
      kind: 'ideograph',
      note: 'Три крошечные песчинки или капли — символ малого размера.',
    },
    examples: [{ chinese: '这只猫很小。', pinyin: 'zhe4 zhi1 mao1 hen3 xiao3.', translation: 'Эта кошка маленькая.' }],
  },
  月: {
    grammar: 'Месяцы года называют числительным перед 月. Для длительности между числительным и 月 ставят 个.',
    structure: {
      kind: 'pictograph',
      note: 'Серп луны. В сложных знаках эта же форма может происходить от «мясо, плоть» (肉).',
    },
    examples: [
      { chinese: '三月', pinyin: 'san1yue4', translation: 'март' },
      { chinese: '三个月', pinyin: 'san1 ge5 yue4', translation: 'три месяца' },
    ],
  },
  好: {
    grammar: 'В чтении hǎo означает «хороший» или «хорошо»; hào — «любить, увлекаться» (爱好). В вопросе 好吗 помогает предложить что-то и спросить, согласен ли собеседник.',
    structure: {
      kind: 'compound-ideograph',
      note: 'Женщина (女) и ребёнок (子) рядом — классический образ гармонии и блага.',
      parts: ['女', '子'],
    },
    examples: [{ chinese: '我们走，好吗？', pinyin: 'wo3men5 zou3, hao3 ma5?', translation: 'Пойдём, хорошо?' }],
  },
  喝: {
    grammar: 'После 喝 можно поставить название напитка. Схема «кто + 喝 + что» подходит для простого предложения.',
    structure: {
      kind: 'phonosemantic',
      note: '口 слева связан со значением питья ртом, а 曷 справа служит фонетическим компонентом.',
      parts: ['口', '曷'],
      semantic: { glyph: '口', meaning: 'рот, питьё' },
      phonetic: { glyph: '曷', pinyin: 'he2' },
    },
    examples: [{ chinese: '我喝茶。', pinyin: 'wo3 he1 cha2.', translation: 'Я пью чай.' }],
  },
  茶: {
    grammar: 'Чай можно посчитать по чашкам или по другой ёмкости, например 一杯茶 или 一壶茶.',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ травы 艹 сверху указывает на растение, а нижняя часть 余 исторически даёт чтение.',
      parts: ['艹', '余'],
      semantic: { glyph: '艹', meaning: 'растение, листья' },
      phonetic: { glyph: '余', pinyin: 'yu2' },
    },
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
    structure: {
      kind: 'phonosemantic',
      note: 'Сверху фонетик 相 (xiāng), снизу смысловой ключ 心 «сердце, мысль».',
      parts: ['相', '心'],
      semantic: { glyph: '心', meaning: 'сердце, сознание' },
      phonetic: { glyph: '相', pinyin: 'xiang1' },
    },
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
  吗: {
    grammar: 'Ставится в самом конце повествовательного предложения, превращая его в общий вопрос («ли?»).',
    structure: {
      kind: 'phonosemantic',
      note: 'Слева смысловой ключ 口 «рот» (речевая частица), справа фонетик 马 (mǎ), задающий звучание ma.',
      parts: ['口', '马'],
      semantic: { glyph: '口', meaning: 'рот, речь' },
      phonetic: { glyph: '马', pinyin: 'ma3' },
    },
    examples: [{ chinese: '你喝茶吗？', pinyin: 'ni3 he1 cha2 ma5?', translation: 'Ты пьёшь чай?' }],
  },
  妈: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 女 «женщина» даёт смысл «мать», а 马 (mǎ) справа даёт чтение mā.',
      parts: ['女', '马'],
      semantic: { glyph: '女', meaning: 'женщина' },
      phonetic: { glyph: '马', pinyin: 'ma3' },
    },
  },
  他: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ 亻 «человек», справа фонетик 也 (yě), общий для серии 他 / 她.',
      parts: ['亻', '也'],
      semantic: { glyph: '亻', meaning: 'человек' },
      phonetic: { glyph: '也', pinyin: 'ye3' },
    },
  },
  她: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ 女 «женщина» указывает на женский род местоимения, справа фонетик 也 (yě).',
      parts: ['女', '也'],
      semantic: { glyph: '女', meaning: 'женщина' },
      phonetic: { glyph: '也', pinyin: 'ye3' },
    },
  },
  们: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева 亻 «человек» (показатель множественного числа людей), справа фонетик 门 (mén) подсказывает чтение men.',
      parts: ['亻', '门'],
      semantic: { glyph: '亻', meaning: 'люди' },
      phonetic: { glyph: '门', pinyin: 'men2' },
    },
  },
  请: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ речи 讠 слева («просить, приглашать»), фонетик 青 (qīng) справа даёт чтение qǐng.',
      parts: ['讠', '青'],
      semantic: { glyph: '讠', meaning: 'речь, слова' },
      phonetic: { glyph: '青', pinyin: 'qing1' },
    },
  },
  晴: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 日 «солнце» слева задаёт смысл «ясная погода», фонетик 青 (qīng) справа даёт чтение qíng.',
      parts: ['日', '青'],
      semantic: { glyph: '日', meaning: 'солнце, день' },
      phonetic: { glyph: '青', pinyin: 'qing1' },
    },
  },
  情: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ сердца 忄 слева («чувство, настроение»), фонетик 青 (qīng) справа даёт чтение qíng.',
      parts: ['忄', '青'],
      semantic: { glyph: '忄', meaning: 'сердце, чувства' },
      phonetic: { glyph: '青', pinyin: 'qing1' },
    },
  },
  花: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ травы 艹 сверху обозначает цветок/растение, нижний компонент 化 (huà) задаёт чтение huā.',
      parts: ['艹', '化'],
      semantic: { glyph: '艹', meaning: 'трава, растение' },
      phonetic: { glyph: '化', pinyin: 'hua4' },
    },
  },
  草: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ травы 艹 сверху указывает на растительность, нижний 早 (zǎo) исторически служит фонетиком.',
      parts: ['艹', '早'],
      semantic: { glyph: '艹', meaning: 'трава, растение' },
      phonetic: { glyph: '早', pinyin: 'zao3' },
    },
  },
  饭: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ еды 饣 слева («приготовленная пища»), фонетик 反 (fǎn) справа даёт чтение fàn.',
      parts: ['饣', '反'],
      semantic: { glyph: '饣', meaning: 'еда, пища' },
      phonetic: { glyph: '反', pinyin: 'fan3' },
    },
  },
  远: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ пути 辶 («дорога, расстояние»), внутри фонетик 元 (yuán) даёт чтение yuǎn.',
      parts: ['辶', '元'],
      semantic: { glyph: '辶', meaning: 'ходьба, расстояние' },
      phonetic: { glyph: '元', pinyin: 'yuan2' },
    },
  },
  近: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ пути 辶 («расстояние»), внутри фонетик 斤 (jīn) даёт чтение jìn.',
      parts: ['辶', '斤'],
      semantic: { glyph: '辶', meaning: 'ходьба, расстояние' },
      phonetic: { glyph: '斤', pinyin: 'jin1' },
    },
  },
  冷: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ льда 冫 («холод»), справа исторический фонетик 令 (lìng); в современном чтении lěng связь с ним ослаблена.',
      parts: ['冫', '令'],
      semantic: { glyph: '冫', meaning: 'лёд, мороз' },
      phonetic: { glyph: '令', pinyin: 'ling4' },
    },
  },
  快: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ сердца 忄 («ощущение, порыв»), справа фонетик 夬 (guài) даёт финал чтения kuài.',
      parts: ['忄', '夬'],
      semantic: { glyph: '忄', meaning: 'сердце, настроение' },
      phonetic: { glyph: '夬', pinyin: 'guai4' },
    },
  },
  慢: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ сердца 忄 («неспешный нрав»), справа фонетик 曼 (màn) даёт чтение màn.',
      parts: ['忄', '曼'],
      semantic: { glyph: '忄', meaning: 'сердце, нрав' },
      phonetic: { glyph: '曼', pinyin: 'man4' },
    },
  },
  校: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ дерева 木 слева (раньше означал деревянные балки/частокол), исторический фонетик 交 (jiāo) справа; в современном xiào начальный согласный разошёлся с jiāo.',
      parts: ['木', '交'],
      semantic: { glyph: '木', meaning: 'дерево, постройка' },
      phonetic: { glyph: '交', pinyin: 'jiao1' },
    },
  },
  话: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ речи 讠 («слова, разговор»), справа 舌 (shé, «язык») исторически участвует в чтении и смысле.',
      parts: ['讠', '舌'],
      semantic: { glyph: '讠', meaning: 'речь, слова' },
      phonetic: { glyph: '舌', pinyin: 'she2' },
    },
  },
  语: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ речи 讠 («язык, речь»), справа исторический фонетик 吾 (wú); современное чтение yǔ отошло от wú.',
      parts: ['讠', '吾'],
      semantic: { glyph: '讠', meaning: 'речь, слова' },
      phonetic: { glyph: '吾', pinyin: 'wu2' },
    },
  },
  读: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ речи 讠 («читать вслух, произносить»), справа 卖 (mài) — упрощённая замена исторического фонетика; из современного mài чтение dú не выводится.',
      parts: ['讠', '卖'],
      semantic: { glyph: '讠', meaning: 'речь, чтение' },
      phonetic: { glyph: '卖', pinyin: 'mai4' },
    },
  },
  听: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма традиционного 聽 (смысловой ключ 耳 «ухо»). В современном 听 слева 口, справа 斤 (jīn); 斤 — не фонетик чтения tīng.',
      parts: ['口', '斤'],
      semantic: { glyph: '口', meaning: 'рот (речь, слух)' },
    },
  },
  样: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 木 «дерево» слева (деревянный образец/форма), справа 羊 (yáng) — упрощённая замена исторического фонетика 羕 (yàng), близкая по звучанию.',
      parts: ['木', '羊'],
      semantic: { glyph: '木', meaning: 'деревянный образец' },
      phonetic: { glyph: '羊', pinyin: 'yang2' },
    },
  },
  雪: {
    structure: {
      kind: 'phonosemantic',
      note: 'Сверху ключ осадков 雨. Нижняя часть 彐 — упрощённое начертание исторического фонетика 彗 (huì); сама 彐 фонетиком xue3 не является.',
      parts: ['雨', '彐'],
      semantic: { glyph: '雨', meaning: 'дождь, осадки' },
      phonetic: { glyph: '彗', pinyin: 'hui4 (историч.; внизу 彐)' },
    },
  },
  热: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Снизу четыре точки огня 灬 задают смысл «жар, горячий». В традиционном 熱 сверху стоял фонетик 埶 (yì), в упрощённом 热 он заменён на 执 (zhí), который чтение rè не передаёт.',
      parts: ['执', '灬'],
      semantic: { glyph: '灬', meaning: 'огонь, жар' },
    },
  },
  明: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Солнце (日) и Луна (月) вместе дают яркий свет — «светлый, ясный» и «завтра».',
      parts: ['日', '月'],
    },
  },
  从: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Два человека идут друг за другом — отсюда значения «следовать за» и «от, с».',
      parts: ['人', '人'],
    },
  },
  休: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Человек (亻) прислонился к дереву (木) в тени — «отдыхать».',
      parts: ['亻', '木'],
    },
  },
  看: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Рука (手) приложена ко лбу над глазом (目), чтобы вглядеться вдаль — «смотреть».',
      parts: ['手', '目'],
    },
  },
  家: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Крыша дома (宀) и домашнее животное (豕) под ней — древний образ очага и семьи.',
      parts: ['宀', '豕'],
    },
  },
  男: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Поле (田) и сила (力) — тот, кто трудится в поле: «мужчина».',
      parts: ['田', '力'],
    },
  },
  尖: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Маленькое (小) сверху и большое (大) снизу — сужающийся клин, «острый».',
      parts: ['小', '大'],
    },
  },
  日: {
    structure: {
      kind: 'pictograph',
      note: 'Изображение солнечного диска. Ключ № 72, часто встречается в словах о времени и погоде (明, 晴, 早).',
    },
  },
  火: {
    structure: {
      kind: 'pictograph',
      note: 'Языки пламени. Внизу знаков часто пишется в виде четырёх точек 灬 (как в 热).',
      parts: ['灬'],
    },
  },
  山: {
    structure: {
      kind: 'pictograph',
      note: 'Три горные вершины — «гора, хребет».',
    },
  },
  心: {
    structure: {
      kind: 'pictograph',
      note: 'Рисунок сердца. Слева превращается в вертикальный ключ 忄 (情, 快, 慢), снизу остаётся 心 (想).',
      parts: ['忄'],
    },
  },
  目: {
    structure: {
      kind: 'pictograph',
      note: 'Повёрнутый вертикально глаз со зрачком. Входит в знаки зрения (看, 相).',
    },
  },
  手: {
    structure: {
      kind: 'pictograph',
      note: 'Раскрытая ладонь. Слева часто упрощается до ключа 扌.',
      parts: ['扌'],
    },
  },
  女: {
    structure: {
      kind: 'pictograph',
      note: 'Силуэт сидящей женщины. Ключ № 38 (好, 她, 妈).',
    },
  },
  子: {
    structure: {
      kind: 'pictograph',
      note: 'Фигура спелёнатого ребёнка. Входит в знаки семьи и учёбы (好, 学).',
    },
  },
  雨: {
    structure: {
      kind: 'pictograph',
      note: 'Капли дождя под небесным сводом. Сверху как ключ в словах об осадках и погоде (雪).',
    },
  },
  上: {
    structure: {
      kind: 'ideograph',
      note: 'Черта над линией горизонта указывает наверх — «верх, подниматься».',
    },
  },
  下: {
    structure: {
      kind: 'ideograph',
      note: 'Черта под линией горизонта указывает вниз — «низ, спускаться, выпадать (об осадках)».',
    },
  },
  一: {
    structure: {
      kind: 'ideograph',
      note: 'Одна горизонтальная черта — число «один».',
    },
  },
  二: {
    structure: {
      kind: 'ideograph',
      note: 'Две горизонтальные черты — число «два».',
    },
  },
  三: {
    structure: {
      kind: 'ideograph',
      note: 'Три горизонтальные черты — число «три».',
    },
  },
  是: {
    grammar: 'Связка «быть, являться» для существительных (我是老师). Перед прилагательными в простом описании не ставится.',
    structure: {
      kind: 'compound-ideograph',
      note: 'Солнце 日 над знаком 疋: мнемоника «смотреть прямо при свете солнца → правильный, истинный, быть».',
      parts: ['日', '疋'],
    },
    examples: [{ chinese: '这是书', pinyin: 'zhe4 shi4 shu1', translation: 'это книга' }],
  },
  这: {
    grammar: 'Указательное местоимение «это, этот». В паре с 边/里 образует «здесь».',
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма традиционного 這 (辶 + 言). 辶 указывает на движение/направление, 言 был историческим фонетиком; в современном 这 справа 文 — графическая замена, а не фонетик чтения zhè.',
      parts: ['辶', '文'],
      semantic: { glyph: '辶', meaning: 'движение, направление' },
    },
    examples: [{ chinese: '这里', pinyin: 'zhe4 li3', translation: 'здесь' }],
  },
  老: {
    grammar: '«Старый; почтенный». В словах 老师 «учитель», 老板 «хозяин» означает уважение или стаж.',
    structure: {
      kind: 'pictograph',
      note: 'Древний рисунок согбенного старца с длинными волосами и посохом.',
    },
    examples: [{ chinese: '老师', pinyin: 'lao3 shi1', translation: 'учитель' }],
  },
  师: {
    grammar: '«Наставник, мастер, специалист» (老师, 工程师).',
    structure: {
      kind: 'compound-ideograph',
      note: 'В упрощённом 师 слева 丨 и 丿 (остаток исторического 𠂤), справа 帀 (внешне похож на 巾). Традиционная форма 師 = 𠂤 + 帀; значение «наставник, мастер».',
      parts: ['丨', '丿', '帀'],
    },
    examples: [{ chinese: '老师', pinyin: 'lao3 shi1', translation: 'учитель' }],
  },
  有: {
    grammar: '«Иметь, есть, существовать». Отрицается только через 没 (没有), а не через 不.',
    structure: {
      kind: 'compound-ideograph',
      note: 'Верхняя черта — рука, держащая кусочек мяса 月 (肉): «держать в руках → иметь».',
      parts: ['又', '月'],
    },
    examples: [{ chinese: '我有朋友', pinyin: 'wo3 you3 peng2 you5', translation: 'у меня есть друзья' }],
  },
  朋: {
    grammar: 'Входит в слово 朋友 «друг».',
    structure: {
      kind: 'pictograph',
      note: 'Древний знак — две связки раковин каури рядом (древняя мера и образ пары); позже форма слилась с двумя 月. Нефритовых пластин в исходном образе нет.',
      parts: ['月', '月'],
    },
    examples: [{ chinese: '朋友', pinyin: 'peng2 you5', translation: 'друг' }],
  },
  友: {
    grammar: '«Друг, дружеский» (朋友, 友好).',
    structure: {
      kind: 'compound-ideograph',
      note: 'Две правые руки, протянутые друг к другу — «поддержка, дружба».',
      parts: ['又', '又'],
    },
    examples: [{ chinese: '朋友', pinyin: 'peng2 you5', translation: 'друг' }],
  },
  两: {
    grammar: '«Два» перед счётными словами (两本书, 两杯茶). При счёте по порядку говорят 二.',
    structure: {
      kind: 'ideograph',
      note: 'По «Шовэню» идеограмма 一 + 㒳 (две части, «пара»); в древних формах также видят две 丙. Значение «два, пара»; это не изображение весов.',
    },
    examples: [{ chinese: '两杯茶', pinyin: 'liang3 bei1 cha2', translation: 'две чашки чая' }],
  },
  杯: {
    grammar: 'Существительное «чашка, стакан» и счётное слово для напитков (一杯茶, 两杯水).',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 木 «дерево» (ранние чаши делали из дерева) и исторический фонетик 不 (др.-кит. *pɯ; в современном bù → bēi связь не прозрачна).',
      parts: ['木', '不'],
      semantic: { glyph: '木', meaning: 'дерево (материал чаши)' },
      phonetic: { glyph: '不', pinyin: 'bu4 (историч.)' },
    },
    examples: [{ chinese: '一杯茶', pinyin: 'yi4 bei1 cha2', translation: 'чашка чая' }],
  },
  个: {
    grammar: 'Самое частое универсальное счётное слово для людей и предметов (一个人, 三个苹果).',
    structure: {
      kind: 'pictograph',
      note: 'Иероглиф восходит к половинке ствола бамбука для поштучного счёта.',
      parts: ['人', '丨'],
    },
    examples: [{ chinese: '一个朋友', pinyin: 'yi2 ge5 peng2 you5', translation: 'один друг' }],
  },
  了: {
    grammar: 'Служебная частица завершения действия (他喝了茶) или смены ситуации (下雨了).',
    structure: {
      kind: 'pictograph',
      note: 'Упрощённый рисунок ребёнка со спелёнатыми руками — «завершение, конец».',
    },
    examples: [{ chinese: '我买了书', pinyin: 'wo3 mai3 le5 shu1', translation: 'я купил книгу' }],
  },
  什: {
    grammar: 'Почти всегда встречается в вопросительном слове 什么 «что?, какой?».',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 亻 «человек» и 十 (shí) — исторический фонетик для чтения shí; исходно «десяток воинов». В 什么 знак читается shén.',
      parts: ['亻', '十'],
      semantic: { glyph: '亻', meaning: 'человек' },
      phonetic: { glyph: '十', pinyin: 'shi2' },
    },
    examples: [{ chinese: '什么', pinyin: 'shen2 me5', translation: 'что?' }],
  },
  么: {
    grammar: 'Конечный слог вопросительных слов 什么 «что», 怎么 «как», 这么 «так».',
    structure: {
      kind: 'ideograph',
      note: 'Одиночная загнутая черта — исходно «малый», закрепилась как суффикс вопросительных слов.',
    },
    examples: [{ chinese: '什么', pinyin: 'shen2 me5', translation: 'что?' }],
  },
  灯: {
    grammar: '«Лампа, фонарь, свет» (电灯, 台灯).',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 火 «огонь» даёт смысл «освещение», а 丁 задаёт чтение (dīng → dēng).',
      semantic: { glyph: '火', meaning: 'огонь, свет' },
      phonetic: { glyph: '丁', pinyin: 'ding1 → deng1' },
    },
  },
  桥: {
    grammar: '«Мост» (大桥, 小桥).',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 木 «дерево» (первые мосты строили из брёвен) + фонетик 乔 (qiáo).',
      semantic: { glyph: '木', meaning: 'дерево (мост)' },
      phonetic: { glyph: '乔', pinyin: 'qiao2' },
    },
  },
  路: {
    grammar: '«Дорога, путь, маршрут» (马路, 走路).',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 足 (в составе ⻊) «нога, ступня» и исторический фонетик 各 (др.-кит. *klaːɡ; совр. gè → lù не прозрачно): то, по чему ступает нога.',
      parts: ['⻊', '各'],
      semantic: { glyph: '足', meaning: 'нога, шаг' },
      phonetic: { glyph: '各', pinyin: 'ge4 (историч.)' },
    },
  },
  信: {
    grammar: '«Письмо; верить, доверять» (写信, 相信).',
    structure: {
      kind: 'compound-ideograph',
      note: 'Человек 亻 и слово 言: «человек, верный своему слову → доверие, письмо».',
      parts: ['亻', '言'],
    },
  },
  你: {
    grammar: 'Личное местоимение «ты». Во множественном числе — 你们 «вы».',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 亻 «человек» и исторический фонетик 尔 (ěr); в современном nǐ связь с ним ослаблена.',
      parts: ['亻', '尔'],
      semantic: { glyph: '亻', meaning: 'человек' },
      phonetic: { glyph: '尔', pinyin: 'er3' },
    },
  },
  我: {
    grammar: 'Личное местоимение «я». Во множественном числе — 我们 «мы».',
    structure: {
      kind: 'pictograph',
      note: 'Изображение зубчатого трезубого оружия (алебарды) — древний знак был заимствован для местоимения «я».',
    },
  },
  门: {
    grammar: '«Дверь, ворота». Как фонетико-смысловой корень входит в 们, 问 «спрашивать», 间 «промежуток».',
    structure: {
      kind: 'pictograph',
      note: 'Две створки ворот (ключ № 169).',
    },
  },
  学: {
    grammar: '«Учиться, изучать» (学习, 学生, 学校).',
    structure: {
      kind: 'compound-ideograph',
      note: 'Современный знак 学 = ⺍ + 冖 + 子: ребёнок 子 под крышей (мнемоника); традиционное 學 имело более сложный состав.',
      parts: ['⺍', '冖', '子'],
    },
  },
  买: {
    grammar: '«Покупать». Остерегайтесь путаницы с 卖 «продавать» (в 卖 сверху добавлен 十 — вынос товара).',
    structure: {
      kind: 'ideograph',
      note: 'Упрощённая форма традиционного 買 (罒 «сеть» над 貝 «раковина-деньги»): покупать. В современном начертании 买 древние части не сохраняются; это не пиктограмма.',
    },
  },
  卖: {
    grammar: '«Продавать»; 卖茶 — продавать чай; в 卖 сверху добавлен знак 十, отличающий его от 买 «покупать».',
    structure: {
      kind: 'compound-ideograph',
      note: 'В традиционном 賣 сверху 出 «выносить», снизу 買 «покупать» — «выносить товар на продажу»; в упрощённом 卖 верхняя часть сведена к 十.',
      parts: ['十', '买'],
    },
  },
  吃: {
    grammar: '«Есть, кушать» (吃饭, 吃苹果).',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 口 «рот» + исторический фонетик 乞 (qǐ; др.-кит. *kʰɯd → chī).',
      parts: ['口', '乞'],
      semantic: { glyph: '口', meaning: 'рот, приём пищи' },
      phonetic: { glyph: '乞', pinyin: 'qi3' },
    },
  },
  鱼: {
    grammar: '«Рыба» (吃鱼, 金鱼).',
    structure: {
      kind: 'pictograph',
      note: 'Голова, чешуйчатое туловище и хвост рыбы — ключ № 195.',
    },
  },
  风: {
    grammar: '«Ветер» (大风, 刮风).',
    structure: {
      kind: 'pictograph',
      note: 'Надутый ветром парус / очертание ветра — ключ № 182.',
    },
  },
  高: {
    grammar: '«Высокий; выше» (很高, 比我高).',
    structure: {
      kind: 'pictograph',
      note: 'Изображение высокой башни с крышей и воротами внизу.',
    },
  },
  比: {
    grammar: 'Предлог сравнения «по сравнению с / чем» (他比我高) или глагол «сравнивать».',
    structure: {
      kind: 'compound-ideograph',
      note: 'Два человека 匕 стоят рядом плечом к плечу — «сравнивать друг с другом».',
      parts: ['匕', '匕'],
    },
  },
  在: {
    grammar: '«Находиться в»; перед глаголом означает действие прямо сейчас (他在看书).',
    structure: {
      kind: 'phonosemantic',
      note: '土 «земля» указывает на место, 才 (cái) — исторический фонетик; в современном zài связь с cái ослаблена.',
      parts: ['才', '土'],
      semantic: { glyph: '土', meaning: 'земля, место' },
      phonetic: { glyph: '才', pinyin: 'cai2 (историч.)' },
    },
  },
  包: {
    structure: {
      kind: 'ideograph',
      note: '勹 «охватывать, обёртывать» и 巳 — свёрнутый младенец в утробе: древний образ «обёртывать, вмещать», отсюда «сумка, пакет, заворачивать». 勹 здесь не фонетик.',
      parts: ['勹', '巳'],
      semantic: { glyph: '勹', meaning: 'оболочка, охватывать' },
    },
  },
  时: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Слева 日 «солнце, день» указывает на время; справа 寸 — упрощённая замена фонетика 寺 (sì) из традиционного 時. В современном shí связь с 寺/寸 не прозрачна.',
      parts: ['日', '寸'],
      semantic: { glyph: '日', meaning: 'время, день' },
    },
  },
  起: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева 走 «идти, двигаться» задаёт смысл подъёма и начала; справа 己 (jǐ) — исторический фонетик (в современном qǐ связь ослаблена).',
      parts: ['走', '己'],
      semantic: { glyph: '走', meaning: 'движение, шаг' },
      phonetic: { glyph: '己', pinyin: 'ji3' },
    },
  },
  狗: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева 犭 «зверь, животное» указывает на собаку; справа 句 (в чтении gōu) — исторический фонетик.',
      parts: ['犭', '句'],
      semantic: { glyph: '犭', meaning: 'зверь, животное' },
      phonetic: { glyph: '句', pinyin: 'gou1 (историч.)' },
    },
  },
  妹: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева 女 «женщина» указывает на родство; справа 未 (wèi) — исторический фонетик.',
      parts: ['女', '未'],
      semantic: { glyph: '女', meaning: 'женщина, родство' },
      phonetic: { glyph: '未', pinyin: 'wei4' },
    },
  },
  要: {
    structure: {
      kind: 'ideograph',
      note: 'Древняя пиктограмма человека (позже 女) с руками на талии; верхняя часть со временем стала 覀. Исходное значение — «талия» (позже 腰), отсюда «главное, важное; требовать, хотеть». 覀 — не «запад».',
      parts: ['覀', '女'],
    },
  },
  桌: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Современный знак 桌 = ⺊ + 日 + 木; 木 «дерево» указывает на материал стола, верхняя часть — ⺊ над 日.',
      parts: ['⺊', '日', '木'],
    },
  },
  班: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Две части нефрита 珏/王 и нож 刀 (в современном начертании 刂): резать нефрит на части; отсюда «группа, класс, смена».',
      parts: ['王', '刂', '王'],
    },
  },
  识: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Слева 讠 «слово, речь»; справа 只 — упрощённая замена фонетика 戠 из традиционного 識. Современное чтение shí из 只 (zhǐ) не выводится.',
      parts: ['讠', '只'],
      semantic: { glyph: '讠', meaning: 'слово, речь' },
    },
  },
  啊: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева 口 «рот, речь» задаёт сферу частицы и междометия; справа 阿 (ā) — фонетик.',
      parts: ['口', '阿'],
      semantic: { glyph: '口', meaning: 'рот, речь' },
      phonetic: { glyph: '阿', pinyin: 'a1' },
    },
  },
  表: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма 衣 «одежда» и 毛 «шерсть, мех»: верхняя одежда, поверхность; позже «показывать, таблица» и упрощение 錶 «часы».',
      parts: ['毛', '衣'],
    },
  },
  场: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 土 «земля» и исторический фонетик 昜 (yáng; в упрощённом 场 справа 𠃓): ровное место, площадь; позже счётное слово.',
      parts: ['土', '𠃓'],
      semantic: { glyph: '土', meaning: 'земля, место' },
      phonetic: { glyph: '昜', pinyin: 'yang2 (историч.)' },
    },
  },
  跟: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ стопы ⻊ «нога» и исторический фонетик 艮 (gèn): исходно «пятка», отсюда «следовать за, с».',
      parts: ['⻊', '艮'],
      semantic: { glyph: '⻊', meaning: 'нога, шаг' },
      phonetic: { glyph: '艮', pinyin: 'gen4 (историч.)' },
    },
  },
  经: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ нити 纟 «нить, ткань» и исторический фонетик 巠 (jīng; в упрощённом 经 правая часть упрощена): проходить, канонический текст.',
      semantic: { glyph: '纟', meaning: 'нить, ткань' },
      phonetic: { glyph: '巠', pinyin: 'jing1 (историч.)' },
    },
  },
  动: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 動 (重 + 力): 力 «сила» задаёт смысл, слева 重 заменено при упрощении на 云; 云 здесь не «облако».',
      parts: ['云', '力'],
      semantic: { glyph: '力', meaning: 'сила, движение' },
    },
  },
  过: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 過 (辶 + фонетик 咼): в современном 过 справа 寸 — графическая замена, не мера длины; 辶 задаёт движение.',
      parts: ['辶', '寸'],
      semantic: { glyph: '辶', meaning: 'путь, перемещение' },
    },
  },
  坏: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 壞 (土 + фонетик 褱): в современном 坏 справа 不 — графическая замена, не отрицание; 土 «земля» связана с образом разрушения.',
      parts: ['土', '不'],
      semantic: { glyph: '土', meaning: 'земля, разрушение' },
    },
  },
  绿: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ нити 纟 и исторический фонетик 彔 (lù), в упрощённом 绿 заменённый на 录; чтения lǜ и lù.',
      parts: ['纟', '录'],
      semantic: { glyph: '纟', meaning: 'нить, цвет ткани' },
      phonetic: { glyph: '录', pinyin: 'lu4 (историч.)' },
    },
  },
  爷: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 爺 (父 + фонетик 耶 yé): в современном 爷 справа 卩 — графическая замена, не смысловой компонент.',
      parts: ['父', '卩'],
      semantic: { glyph: '父', meaning: 'отец, родство' },
    },
  },
  铁: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 鐵 (金 + фонетик 𢧤/戜 zhì). В современном 铁 слева 钅 «металл», справа 失 (shī) — графическая замена, не исторический фонетик.',
      parts: ['钅', '失'],
      semantic: { glyph: '钅', meaning: 'металл' },
    },
  },
  跑: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ стопы ⻊ «нога» и фонетик 包 (bāo → pǎo, тот же губной ряд): быстро двигаться ногами, бегать.',
      parts: ['⻊', '包'],
      semantic: { glyph: '⻊', meaning: 'нога, шаг' },
      phonetic: { glyph: '包', pinyin: 'bao1' },
    },
  },
  踢: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ стопы ⻊ «нога» и исторический фонетик 易 (yì; др.-кит. *leːɡ): пинать, бить ногой.',
      parts: ['⻊', '易'],
      semantic: { glyph: '⻊', meaning: 'нога, шаг' },
      phonetic: { glyph: '易', pinyin: 'yi4 (историч.)' },
    },
  },
  跳: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ стопы ⻊ «нога» и исторический фонетик 兆 (zhào; др.-кит. *l\'ewʔ): прыгать, скакать.',
      parts: ['⻊', '兆'],
      semantic: { glyph: '⻊', meaning: 'нога, шаг' },
      phonetic: { glyph: '兆', pinyin: 'zhao4 (историч.)' },
    },
  },
  颜: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 页 «голова, лицо» и фонетик 彦 (yàn → yán): лицо, облик; позже «цвет» (颜色).',
      parts: ['彦', '页'],
      semantic: { glyph: '页', meaning: 'голова, лицо' },
      phonetic: { glyph: '彦', pinyin: 'yan4' },
    },
  },
  意: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Современный знак 意 = 音 + 心 «сердце, мысль»; верхняя часть исторически, вероятно, не связана с 音 (древняя форма, по одной из версий, 言 + 中).',
      parts: ['音', '心'],
      semantic: { glyph: '心', meaning: 'сердце, мысль' },
    },
  },
  完: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 宀 «крыша, дом» и фонетик 元 (yuán): полный, завершённый.',
      parts: ['宀', '元'],
      semantic: { glyph: '宀', meaning: 'крыша, дом' },
      phonetic: { glyph: '元', pinyin: 'yuan2' },
    },
  },
  舒: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева 舍, справа исторический фонетик 予 (yú); в современном shū связь с yú не прозрачна.',
      parts: ['舍', '予'],
      phonetic: { glyph: '予', pinyin: 'yu2 (историч.)' },
    },
  },
  夫: {
    structure: {
      kind: 'pictograph',
      note: 'Пиктограмма: вариант 大 с исходным значением «взрослый мужчина»; верхняя черта — не «два», Шовэнь трактует её как заколку для волос (спорно).',
    },
  },
  每: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Вероятно, верхний компонент (росток 屮 или шпилька) и фонетик 母 (mǔ); связь со значением «каждый» не прозрачна, происхождение спорно.',
      phonetic: { glyph: '母', pinyin: 'mu3' },
    },
  },
  色: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма: 爪 «рука» и 卩 «стоящий на коленях человек» — рука давит на человека (исходно «давить», позже 抑); значение «цвет» заимствовано.',
      parts: ['爪', '卩'],
    },
  },
  希: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Исходная форма 𢁫: идеограмма 爻 и 巾 «ткань»; значение «редкий, немногочисленный», позже — «надеяться».',
      parts: ['爻', '巾'],
    },
  },
  妻: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма: рука, хватающая женщину за волосы (肀/又), и 女 «женщина» — образ брака уводом; значение «жена».',
      parts: ['肀', '女'],
    },
  },
  丈: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма 十 и 又: десять чи (尺) = один чжан (丈); позже также старший мужчина (丈夫).',
      parts: ['十', '又'],
    },
  },
  乐: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма: струны 絲 на дереве 木 — деревянный музыкальный инструмент; отсюда музыка (yuè) и радость (lè).',
    },
  },
  告: {
    structure: {
      kind: 'compound-ideograph',
      note: 'По толкованию Шовэня — 牛 «бык» и 口 «рот» (возвещать о жертве); современные исследователи оспаривают верхний компонент как 牛. Значение «сообщать».',
      parts: ['牛', '口'],
    },
  },
  右: {
    structure: {
      kind: 'phonosemantic',
      note: 'Фоносемантический знак: фонетик 又 «правая рука» и 口, добавленный как отличительный знак; значение «правая сторона».',
      parts: ['又', '口'],
      phonetic: { glyph: '又', pinyin: 'you4' },
    },
  },
  为: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма: рука (又 → 爪) ведёт слона 象; значение «делать, поступать; ради, для».',
    },
  },
  旅: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма: знамя 㫃 и 从 «два человека» — отряд под знаменем; отсюда «путешествие, поездка».',
    },
  },
  离: {
    structure: {
      kind: 'phonosemantic',
      note: 'Традиционный 離 = фонетик 离 и 隹 «птица» (название иволги); значение «разделяться, отдаляться» — позднее. Упрощённое 离 сохраняет фонетическую часть.',
      parts: ['离', '隹'],
      semantic: { glyph: '隹', meaning: 'птица' },
      phonetic: { glyph: '离', pinyin: 'li2' },
    },
  },
  舞: {
    structure: {
      kind: 'phonosemantic',
      note: 'Сокращённый фонетик 無 и смысловой 舛 «шаги, ноги»; исходно обозначало танец (ср. 無).',
      parts: ['無', '舛'],
      semantic: { glyph: '舛', meaning: 'шаги, ноги' },
      phonetic: { glyph: '無', pinyin: 'wu2 (сокр.)' },
    },
  },
  然: {
    structure: {
      kind: 'phonosemantic',
      note: 'Фонетик 肰 (rán) и 灬 «огонь» — исходно «жечь» (ср. 燃); значение «так, верно» заимствовано.',
      parts: ['肰', '灬'],
      semantic: { glyph: '灬', meaning: 'огонь' },
      phonetic: { glyph: '肰', pinyin: 'ran2 (историч.)' },
    },
  },
  进: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 進 (辵 + 隹). В современном 进 справа 井 (jǐng) — графическая замена, не исторический фонетик чтения jìn.',
      parts: ['辶', '井'],
      semantic: { glyph: '辶', meaning: 'путь, движение' },
    },
  },
  让: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 讓 (言 + фонетик 襄 xiāng). В современном 让 справа 上 (shàng) — графическая замена; 上 не фонетик чтения ràng.',
      parts: ['讠', '上'],
      semantic: { glyph: '讠', meaning: 'слово, речь' },
    },
  },
  思: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Исходная форма 恖: 囟 «родничок, мозг» (в современном начертании искажено до 田) и 心 «сердце»; 田 здесь не «поле».',
      parts: ['田', '心'],
      semantic: { glyph: '心', meaning: 'сердце, мысль' },
    },
  },
  旁: {
    structure: {
      kind: 'phonosemantic',
      note: 'Фонетик 方 (fāng) задаёт чтение páng; верхняя часть (亠 + 丷 + 冖) исторически, вероятно, несла смысл, но её происхождение неясно — это не «крышка».',
      parts: ['亠', '丷', '冖', '方'],
      phonetic: { glyph: '方', pinyin: 'fang1' },
    },
  },
  球: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 王 — радикальная форма 玉 «нефрит» (не «правитель») и фонетик 求 (qiú): нефритовая сфера, позже мяч.',
      parts: ['王', '求'],
      semantic: { glyph: '王', meaning: 'нефрит (радикальная форма 玉)' },
      phonetic: { glyph: '求', pinyin: 'qiu2' },
    },
  },
  考: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма: 耂 «старик с длинными волосами» и 丂 (первоначально 匕) «трость» — старик, опирающийся на трость; 丂 здесь не фонетик.',
      parts: ['耂', '丂'],
    },
  },
  教: {
    structure: {
      kind: 'compound-ideograph',
      note: 'В древней форме фонетик 爻 (др.-кит. *ɢraːw), смысловые 子 «ребёнок» и 攵 «рука с палкой»: учить ребёнка. Современный верх 孝 — не самостоятельный фонетик чтения jiāo/jiào.',
      parts: ['孝', '攵'],
      semantic: { glyph: '攵', meaning: 'действие рукой, учение' },
    },
  },
  着: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Современная форма 着 — искажённый вариант 著 (艹/䒑 и 者/日); верх стал похож на 羊, 日 — на 目. Это не «овца + глаз».',
      parts: ['羊', '目'],
    },
  },
  虽: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 雖 (虫 + фонетик 唯 wéi); исходно название ящерицы, позже заимствовано как союз «хотя». Части 口 и 虫 в 虽 не складываются в смысл.',
      parts: ['口', '虫'],
    },
  },
  因: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Идеограмма: 囗 «подстилка, коврик» и 大 «человек» — человек на подстилке; исходно 裀/茵 «коврик», позже заимствовано со значением «причина». 囗 здесь не «ограда».',
      parts: ['囗', '大'],
    },
  },
  送: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Фоносемантический знак: 辶 «идти» и исторический фонетик 灷 (zhuàn), в современном начертании похожий на 关; 关 здесь не «закрывать».',
      parts: ['辶', '关'],
      semantic: { glyph: '辶', meaning: 'идти, провожать' },
    },
  },
  阴: {
    structure: {
      kind: 'compound-ideograph',
      note: 'Упрощённая форма 陰 (阝 «холм» + фонетик 侌 yīn); в современном 阴 справа 月 — результат упрощения, а не «луна» или «мясо».',
      parts: ['阝', '月'],
      semantic: { glyph: '阝', meaning: 'холм, тень' },
    },
  },
  所: {
    structure: {
      kind: 'phonosemantic',
      note: 'Фонетик 戶 (hù) и 斤 «топор» (по Шовэню — звук рубки); значение «место, учреждение» и служебные употребления — позднее.',
      parts: ['戶', '斤'],
      semantic: { glyph: '斤', meaning: 'топор' },
      phonetic: { glyph: '戶', pinyin: 'hu4' },
    },
  },
}

/**
 * Индивидуальные пояснения об употреблении знаков HSK 1–3.
 * Формат: знак, пояснение, пример, пиньинь, перевод. Структурный разбор
 * не подменяем мнемоникой: для этих записей он остаётся отдельной задачей.
 */
const usageNotes: readonly (readonly [string, string, string, string, string])[] = [
  ['士', 'В современном языке обычно компонент слов о специалистах и званиях, а не обычное обозначение солдата.', '护士', 'hu4 shi5', 'медсестра / медбрат'],
  ['天', 'Обозначает небо, а в календарных сочетаниях — день. 三天 — три дня без счётного слова.', '今天', 'jin1 tian1', 'сегодня'],
  ['今', 'В современном разговоре обычно входит в 今天, 今年; самостоятельное 今 имеет книжный оттенок.', '今年', 'jin1 nian2', 'в этом году'],
  ['书', 'Для счёта книг употребляется 本; 读书 может обозначать и чтение, и учёбу.', '一本书', 'yi4 ben3 shu1', 'одна книга'],
  ['米', 'Как продукт обозначает рис до приготовления, 米饭 — готовый рис; также единица длины «метр».', '大米', 'da4 mi3', 'рис (зерно)'],
  ['爱', 'Ставится перед объектом любви или занятием, которое человек любит.', '我爱你', 'wo3 ai4 ni3', 'я люблю тебя'],
  ['来', 'Движение к говорящему или к принятой точке отсчёта; противопоставляется 去.', '回来', 'hui2 lai2', 'вернуться сюда'],
  ['去', 'Удаление от точки отсчёта; после него место назначения обычно без предлога.', '去学校', 'qu4 xue2 xiao4', 'пойти в школу'],
  ['不', 'Отрицание привычек, намерений и свойств; перед четвёртым тоном читается bú.', '不去', 'bu2 qu4', 'не идти'],
  ['没', 'Отрицает наличие (没有) и состоявшееся в прошлом действие; не заменяет 不 перед большинством признаков.', '没喝茶', 'mei2 he1 cha2', 'не выпил чай'],
  ['八', 'Числительное «восемь», входит в даты и обозначения времени.', '八点', 'ba1 dian3', 'восемь часов'],
  ['爸', 'Разговорное обращение к отцу; полная форма 爸爸 имеет нейтральный второй слог.', '爸爸', 'ba4 ba5', 'папа'],
  ['吧', 'Конечная частица предложения или мягкого предположения; не путать с 吧 в 酒吧 «бар».', '走吧', 'zou3 ba5', 'пойдём'],
  ['白', 'Основное значение — белый; в 白天 обозначает светлое время суток.', '白天', 'bai2 tian1', 'днём'],
  ['百', 'Сто; в обычных числах перед ним ставят количество сотен.', '一百', 'yi4 bai3', 'сто'],
  ['班', 'Учебная группа или рабочая смена. 上班 — идти на работу, а не «подняться в класс».', '上班', 'shang4 ban1', 'работать / идти на работу'],
  ['半', 'Половина. Время с половиной часа выражается после 点.', '三点半', 'san1 dian3 ban4', 'половина четвёртого'],
  ['包', 'Существительное «сумка, пакет» и глагол «заворачивать»; в 一包茶 обозначает упаковку.', '书包', 'shu1 bao1', 'школьный портфель'],
  ['边', 'Сторона или край; участвует в 旁边, 左边, 右边 и 一边…一边….', '旁边', 'pang2 bian1', 'рядом'],
  ['病', 'Болезнь; 生病 — заболеть, 看病 — обратиться за медицинской помощью.', '生病', 'sheng1 bing4', 'болеть'],
  ['菜', 'Может означать блюдо или овощи; 饭菜 — еда, 青菜 — зелёные овощи.', '青菜', 'qing1 cai4', 'зелёные овощи'],
  ['常', 'Частотность действия обычно выражается 常常 или 经常, перед глаголом.', '常常', 'chang2 chang2', 'часто'],
  ['唱', 'Петь; типичное сочетание 唱歌, где 歌 — объект действия.', '唱歌', 'chang4 ge1', 'петь'],
  ['车', 'Общее название колёсного транспорта; для счёта машин обычно 辆.', '汽车', 'qi4 che1', 'автомобиль'],
  ['出', 'Движение изнутри наружу; в 出去 направление от говорящего.', '出门', 'chu1 men2', 'выходить из дома'],
  ['穿', 'Надевать и носить одежду или обувь; головные уборы чаще сочетаются с 戴.', '穿衣服', 'chuan1 yi1 fu5', 'надевать одежду'],
  ['床', 'Кровать; 一张床 — одна кровать, 起床 — встать с постели.', '起床', 'qi3 chuang2', 'вставать'],
  ['打', 'Многозначный глагол: ударять, а в сочетаниях 打电话 — звонить, 打球 — играть в мяч.', '打电话', 'da3 dian4 hua4', 'звонить по телефону'],
  ['蛋', 'Яйцо; 鸡蛋 конкретно куриное яйцо.', '鸡蛋', 'ji1 dan4', 'куриное яйцо'],
  ['到', 'Достичь места или времени. 到家 указывает на прибытие домой.', '到家', 'dao4 jia1', 'добраться домой'],
  ['道', 'Путь или способ; также счётное слово для задач и блюд, например 一道菜.', '一道菜', 'yi2 dao4 cai4', 'одно блюдо'],
  ['得', 'Частица после глагола (de), связывает действие с характеристикой его выполнения; děi означает необходимость.', '说得好', 'shuo1 de5 hao3', 'хорошо говорить'],
  ['的', 'Связывает определение и определяемое; после местоимения обозначает принадлежность.', '我的书', 'wo3 de5 shu1', 'моя книга'],
  ['弟', 'Младший брат в слове 弟弟; для старшего брата используется 哥哥.', '弟弟', 'di4 di5', 'младший брат'],
  ['第', 'Префикс порядкового числительного перед числом.', '第一次', 'di4 yi1 ci4', 'первый раз'],
  ['点', 'Время в часах, точка или небольшое количество в 一点儿.', '两点', 'liang3 dian3', 'два часа'],
  ['电', 'Электричество; часто первый компонент названий электрических устройств.', '电脑', 'dian4 nao3', 'компьютер'],
  ['东', 'Восток; в 东西 «вещи» буквальное значение сторон света не сохраняется.', '东边', 'dong1 bian1', 'восточная сторона'],
  ['都', 'Наречие «все» (dōu), следует после группы подлежащих и перед сказуемым; dū — «столица» (首都).', '我们都去', 'wo3 men5 dou1 qu4', 'мы все пойдём'],
  ['对', 'Предлог отношения к кому-либо или оценка «верно».', '对不起', 'dui4 bu5 qi3', 'извините'],
  ['多', 'Много; в вопросе 多少 речь о количестве, а перед признаком — о степени.', '多少钱', 'duo1 shao5 qian2', 'сколько стоит'],
  ['儿', 'В 儿子 обозначает сына; как суффикс -r в 一点儿 не образует отдельного слога в северной речи.', '儿子', 'er2 zi5', 'сын'],
  ['房', 'Помещение или дом; 房间 — комната, 房子 — дом как постройка.', '房间', 'fang2 jian1', 'комната'],
  ['飞', 'Летать; в 飞机 входит в название летательного аппарата.', '飞机', 'fei1 ji1', 'самолёт'],
  ['非', 'В 非常 усиливает степень, а в 是非 обозначает противопоставление правильного и неправильного.', '非常好', 'fei1 chang2 hao3', 'очень хорошо'],
  ['分', 'Часть или минута (fēn); fèn — «доля, часть», часто нейтрально в 部分 (bùfen). 分钟 — единица времени, 分数 — оценка или дробь.', '五分钟', 'wu3 fen1 zhong1', 'пять минут'],
  ['服', 'В 衣服 обозначает одежду; в 服务 — обслуживание. Не выводить смысл всего слова из одного знака.', '衣服', 'yi1 fu5', 'одежда'],
  ['哥', 'В 哥哥 старший брат, также уважительное неформальное обращение.', '哥哥', 'ge1 ge5', 'старший брат'],
  ['歌', 'Песня; 一首歌 — одна песня, 唱歌 — петь.', '唱歌', 'chang4 ge1', 'петь'],
  ['给', 'Давать; перед получателем может обозначать адресата действия.', '给你', 'gei3 ni3', 'дать тебе'],
  ['工', 'Компонент слов о труде, профессии, производстве.', '工人', 'gong1 ren2', 'рабочий'],
  ['关', 'Закрывать, выключать; в 关心 значение «заботиться».', '关门', 'guan1 men2', 'закрыть дверь'],
  ['贵', 'О цене — дорогой; перед обращением может выражать уважение.', '太贵了', 'tai4 gui4 le5', 'слишком дорого'],
  ['国', 'Страна; 中国 — название страны, 国家 — государство.', '国家', 'guo2 jia1', 'государство'],
  ['还', 'hái — ещё, всё ещё, также; huán — возвращать (например, книгу).', '还书', 'huan2 shu1', 'возвращать книгу'],
  ['孩', 'Ребёнок в 孩子; обычно не самостоятельное обращение.', '孩子', 'hai2 zi5', 'ребёнок'],
  ['汉', 'В 汉字 и 汉语 относится к китайской письменности и языку.', '汉字', 'han4 zi4', 'китайские иероглифы'],
  ['号', 'Номер, а в датах разговорный эквивалент 日.', '三号', 'san1 hao4', 'третье число'],
  ['和', 'Соединяет существительные («и») или обозначает совместность; не универсальный союз между предложениями. В 暖和 (nuǎnhuo) читается нейтрально huo.', '我和你', 'wo3 he2 ni3', 'я и ты'],
  ['很', 'Связка степени перед признаками; в обычном описании не всегда требует перевода «очень».', '茶很好', 'cha2 hen3 hao3', 'чай хороший'],
  ['后', 'После или позади: 后天 — послезавтра, 后面 — сзади.', '后天', 'hou4 tian1', 'послезавтра'],
  ['候', 'В 时候 обозначает момент или период; обычно изучается в составе этого слова.', '什么时候', 'shen2 me5 shi2 hou5', 'когда'],
  ['欢', 'Компонент слов 喜欢 и 欢迎; сам по себе редко служит глаголом «любить».', '欢迎', 'huan1 ying2', 'добро пожаловать'],
  ['回', 'Возврат к прежнему месту; 回家 — возвращаться домой.', '回家', 'hui2 jia1', 'возвращаться домой'],
  ['会', 'Умение (会游泳), вероятность будущего, а также собрание в 会议.', '会说中文', 'hui4 shuo1 zhong1 wen2', 'уметь говорить по-китайски'],
  ['机', 'В 机器, 手机, 飞机 обозначает устройство; в 机会 — возможность.', '手机', 'shou3 ji1', 'мобильный телефон'],
  ['鸡', 'Курица; 鸡肉 — куриное мясо, 鸡蛋 — яйцо.', '鸡肉', 'ji1 rou4', 'куриное мясо'],
  ['几', 'Вопрос «сколько» обычно о небольшом числе; после него перед предметом нужно счётное слово. В 几乎 (jīhū) «почти» читается jī.', '几个人', 'ji3 ge5 ren2', 'сколько человек'],
  ['间', 'jiān — промежуток, помещение или счётное слово для комнат; jiàn — разделять.', '一间房', 'yi4 jian1 fang2', 'одна комната'],
  ['见', 'Увидеть, встретить; 看见 подчёркивает результат зрительного восприятия.', '再见', 'zai4 jian4', 'до свидания'],
  ['叫', 'Звать, называться или просить кого-то сделать что-либо.', '你叫什么', 'ni3 jiao4 shen2 me5', 'как тебя зовут'],
  ['觉', 'jué — ощущать (觉得); jiào — сон в 睡觉.', '觉得', 'jue2 de5', 'полагать / ощущать'],
  ['姐', 'Старшая сестра; в 小姐 также форма обращения, употребление зависит от ситуации.', '姐姐', 'jie3 jie5', 'старшая сестра'],
  ['九', 'Девять, не путать написание с 力 или 几.', '九点', 'jiu3 dian3', 'девять часов'],
  ['开', 'Открывать, включать или управлять транспортом; смысл уточняет объект.', '开车', 'kai1 che1', 'вести машину'],
  ['客', 'Гость или клиент; обычно в 客人, 客厅, 旅客.', '客人', 'ke4 ren2', 'гость'],
  ['课', 'Урок, занятие; 上课 — быть на уроке, 下课 — закончить занятие.', '上课', 'shang4 ke4', 'заниматься на уроке'],
  ['块', 'Кусок или неформальное название юаня в цене.', '五块钱', 'wu3 kuai4 qian2', 'пять юаней'],
  ['里', 'Внутренность; после существительного указывает нахождение внутри. Также традиционная единица расстояния.', '家里', 'jia1 li3', 'дома, внутри дома'],
  ['零', 'Ноль; в числах внутри разрядов обозначает пропущенную позицию.', '零度', 'ling2 du4', 'ноль градусов'],
  ['六', 'Шесть; 星期六 — суббота, а не шестой день месяца.', '星期六', 'xing1 qi1 liu4', 'суббота'],
  ['忙', 'Быть занятым, употребляется как сказуемое без 是.', '我很忙', 'wo3 hen3 mang2', 'я занят'],
  ['妹', 'Младшая сестра; 妹妹 — обычное бытовое слово.', '妹妹', 'mei4 mei5', 'младшая сестра'],
  ['面', 'miàn — поверхность, сторона, лицо или мука и лапша в 面条.', '面条', 'mian4 tiao2', 'лапша'],
  ['名', 'Имя, известность или счётное слово для людей в официальной речи.', '名字', 'ming2 zi5', 'имя'],
  ['哪', 'Вопросительное «какой», отличается от указательного 那; с 儿 означает «где».', '哪里', 'na3 li3', 'где'],
  ['那', 'Указательное слово «тот», перед существительным обычно требуется счётное слово.', '那本书', 'na4 ben3 shu1', 'та книга'],
  ['奶', 'Молоко в 牛奶; 奶奶 — бабушка по отцу.', '牛奶', 'niu2 nai3', 'молоко'],
  ['脑', 'Мозг, в 电脑 — компонент названия компьютера.', '电脑', 'dian4 nao3', 'компьютер'],
  ['呢', 'Конечная частица для встречного вопроса или продолжающейся ситуации.', '你呢', 'ni3 ne5', 'а ты?'],
  ['能', 'Возможность или способность, обусловленная обстоятельствами; перед основным глаголом.', '能来', 'neng2 lai2', 'мочь прийти'],
  ['年', 'Год; число лет употребляется без дополнительного счётного слова.', '三年', 'san1 nian2', 'три года'],
  ['您', 'Вежливое «вы» при обращении к одному человеку.', '您好', 'nin2 hao3', 'здравствуйте'],
  ['牛', 'Бык, корова; в 牛肉 и 牛奶 обозначает происхождение продукта.', '牛肉', 'niu2 rou4', 'говядина'],
  ['七', 'Семь; в телефонных номерах произносится как обычная цифра.', '七天', 'qi1 tian1', 'семь дней'],
  ['期', 'Период или срок; 星期 — неделя.', '星期一', 'xing1 qi1 yi1', 'понедельник'],
  ['起', 'Подъём, начало действия; 起床 — встать с кровати, 一起 — вместе.', '一起', 'yi4 qi3', 'вместе'],
  ['气', 'Воздух, газ, настроение в составе слов. 天气 — погода.', '天气', 'tian1 qi4', 'погода'],
  ['前', 'Перед, раньше; 前天 — позавчера.', '前天', 'qian2 tian1', 'позавчера'],
  ['钱', 'Деньги; 多少钱 — сколько денег, сколько стоит.', '没有钱', 'mei2 you3 qian2', 'нет денег'],
  ['认', 'Узнавание и признание: 认识 — быть знакомым, 认为 — считать.', '认识', 'ren4 shi5', 'быть знакомым'],
  ['商', 'Торговля, купечество; 商店 — магазин.', '商店', 'shang1 dian4', 'магазин'],
  ['少', 'Мало (shǎo); shào — молодой в 少年.', '多少', 'duo1 shao5', 'сколько'],
  ['生', 'Рождаться, расти; 学生 — учащийся, 生日 — день рождения.', '生日', 'sheng1 ri4', 'день рождения'],
  ['十', 'Десять; 十一 — одиннадцать, 二十 — двадцать.', '二十', 'er4 shi2', 'двадцать'],
  ['时', 'Время; 小时 — час продолжительности, 时候 — момент.', '小时', 'xiao3 shi2', 'час'],
  ['识', 'В 认识 — знать человека, в 知识 — знания.', '知识', 'zhi1 shi5', 'знания'],
  ['事', 'Дело, событие; 有事 — иметь дело или быть занятым чем-то.', '事情', 'shi4 qing5', 'дело'],
  ['视', 'Смотреть, обращать внимание; 电视 — телевидение, не буквальное «электрическое зрение».', '电视', 'dian4 shi4', 'телевидение'],
  ['谁', 'Вопросительное местоимение «кто»; распространённое чтение shéi, также shuí.', '你是谁', 'ni3 shi4 shei2', 'кто ты'],
  ['睡', 'Спать; 睡觉 — обычное выражение для сна.', '睡觉', 'shui4 jiao4', 'спать'],
  ['说', 'Говорить или сказать; 说中文 — говорить по-китайски.', '说话', 'shuo1 hua4', 'говорить'],
  ['四', 'Четыре; начертание не разобрать как простое повторение 一.', '四本书', 'si4 ben3 shu1', 'четыре книги'],
  ['岁', 'Единица возраста: 十岁 — десять лет от роду, а не длительность десять лет.', '十岁', 'shi2 sui4', 'десять лет'],
  ['太', 'Чрезмерная степень; типично 太…了, часто с оценкой.', '太好了', 'tai4 hao3 le5', 'прекрасно'],
  ['条', 'Счётное слово для длинных предметов и ряда животных; 一条鱼 — одна рыба.', '一条鱼', 'yi4 tiao2 yu2', 'одна рыба'],
  ['同', 'Одинаковый, общий; 同学 — одноклассник или сокурсник.', '同学', 'tong2 xue2', 'одноклассник'],
  ['外', 'Снаружи, внешний; 外国 — иностранное государство.', '外面', 'wai4 mian4', 'снаружи'],
  ['玩', 'Играть, развлекаться, проводить время за занятием.', '玩游戏', 'wan2 you2 xi4', 'играть в игры'],
  ['晚', 'Поздний или вечерний; 晚上 — вечер, 晚饭 — ужин.', '晚上', 'wan3 shang5', 'вечером'],
  ['文', 'Письменность, текст, язык; 中文 — китайский язык.', '中文', 'zhong1 wen2', 'китайский язык'],
  ['问', 'Спрашивать; часто используется в 请问 — вежливом начале вопроса.', '请问', 'qing3 wen4', 'позвольте спросить'],
  ['五', 'Пять; перед счётным словом используется без изменений.', '五个', 'wu3 ge5', 'пять штук'],
  ['午', 'Полдень; 上午 — первая половина дня, 下午 — после полудня.', '中午', 'zhong1 wu3', 'полдень'],
  ['西', 'Запад; 西瓜 — самостоятельное слово «арбуз».', '西边', 'xi1 bian1', 'западная сторона'],
  ['息', 'Дыхание, отдых; в 休息 значение всего сочетания — отдыхать.', '休息', 'xiu1 xi5', 'отдыхать'],
  ['习', 'Практиковаться, привыкать; 学习 — учиться, 复习 — повторять.', '学习', 'xue2 xi2', 'учиться'],
  ['喜', 'Радость; в 喜欢 — нравиться, любить.', '喜欢', 'xi3 huan5', 'нравиться'],
  ['系', 'xì — связь, система, факультет; jì — завязывать.', '关系', 'guan1 xi5', 'отношения'],
  ['先', 'Предшествование действию; 先…再… задаёт последовательность.', '先吃饭', 'xian1 chi1 fan4', 'сначала поесть'],
  ['现', 'Текущий момент или проявление; 现在 — сейчас.', '现在', 'xian4 zai4', 'сейчас'],
  ['些', 'Неопределённое небольшое множественное количество, как 一些 или 这些.', '一些书', 'yi4 xie1 shu1', 'несколько книг'],
  ['写', 'Писать текст или знаки; 写字 — писать иероглифы.', '写字', 'xie3 zi4', 'писать'],
  ['谢', 'Благодарность; повтор 谢谢 — стандартное спасибо.', '谢谢', 'xie4 xie5', 'спасибо'],
  ['新', 'Новый; как определение перед односложным существительным часто без 的.', '新书', 'xin1 shu1', 'новая книга'],
  ['星', 'Звезда; 星期 — неделя, не буквальная «звёздная пора».', '星星', 'xing1 xing5', 'звезда'],
  ['兴', 'xīng — процветать, также в 兴奋 (xīngfèn) «взволнованный»; xìng в 高兴 — радость, настроение.', '高兴', 'gao1 xing4', 'радоваться'],
  ['要', 'Желание, намерение, требование или необходимость; перед действием — модальность. В 要求 (yāoqiú) «требовать» читается yāo.', '我要喝茶', 'wo3 yao4 he1 cha2', 'я хочу выпить чаю'],
  ['也', 'Добавление «тоже»; ставится перед сказуемым, а не после него.', '我也去', 'wo3 ye3 qu4', 'я тоже пойду'],
  ['衣', 'Одежда, обычно в 衣服; 雨衣 — плащ от дождя.', '衣服', 'yi1 fu5', 'одежда'],
  ['医', 'Медицина и врачебная деятельность; 医生 — врач.', '医院', 'yi1 yuan4', 'больница'],
  ['影', 'Тень или изображение; 电影 — кинофильм.', '电影', 'dian4 ying3', 'кинофильм'],
  ['元', 'Официальное название денежной единицы юань; разговорно часто 块.', '十元', 'shi2 yuan2', 'десять юаней'],
  ['院', 'Двор или учреждение; 医院 — больница, 学院 — колледж / институт.', '医院', 'yi1 yuan4', 'больница'],
  ['再', 'Повторение, которое ещё предстоит, или последующее действие.', '再见', 'zai4 jian4', 'до свидания'],
  ['早', 'Ранний, утро; 早上 — утреннее время.', '早上', 'zao3 shang5', 'утром'],
  ['怎', 'Обычно в 怎么 — вопрос о способе или причине.', '怎么去', 'zen3 me5 qu4', 'как добраться'],
  ['找', 'Искать; 找到 подчёркивает, что поиск завершился успехом.', '找朋友', 'zhao3 peng2 you5', 'искать друга'],
  ['真', 'Настоящий или наречие усиления «действительно».', '真好', 'zhen1 hao3', 'действительно хорошо'],
  ['正', 'Правильный или текущий момент действия в 正在.', '正在', 'zheng4 zai4', 'прямо сейчас'],
  ['知', 'Знать; 知道 — обычный разговорный глагол.', '知道', 'zhi1 dao4', 'знать'],
  ['中', 'Середина, внутри (zhōng); 中国 — Китай, 中午 — полдень; zhòng — «попадать (в цель)».', '中国', 'zhong1 guo2', 'Китай'],
  ['住', 'Жить где-либо; 住在 связывает человека с адресом.', '住在北京', 'zhu4 zai4 bei3 jing1', 'жить в Пекине'],
  ['桌', 'Стол, обычно 桌子; счётное слово 张.', '桌子', 'zhuo1 zi5', 'стол'],
  ['字', 'Письменный знак или письменный текст; 汉字 — китайский иероглиф.', '汉字', 'han4 zi4', 'китайские иероглифы'],
  ['昨', 'Вчерашний; в разговоре используется 昨天.', '昨天', 'zuo2 tian1', 'вчера'],
  ['作', 'Действие, труд, произведение; 工作 — работа, 作业 — задание.', '作业', 'zuo4 ye4', 'домашнее задание'],
  ['坐', 'Сидеть, садиться или ехать на транспорте; 坐车 — ехать на машине.', '坐车', 'zuo4 che1', 'ехать на транспорте'],
  ['做', 'Делать, изготовлять, выполнять; 做饭 — готовить.', '做饭', 'zuo4 fan4', 'готовить еду'],
  ['便', 'biàn — удобный; pián в 便宜 — дешёвый.', '方便', 'fang1 bian4', 'удобно'],
  ['超', 'Превышать, выходить за пределы; 超市 — супермаркет.', '超市', 'chao1 shi4', 'супермаркет'],
  ['公', 'Общий, общественный; 公园 — публичный парк.', '公园', 'gong1 yuan2', 'парк'],
  ['狗', 'Собака; при счёте животных обычно используется 只.', '一只狗', 'yi4 zhi1 gou3', 'одна собака'],
  ['件', 'Счётное слово для одежды, предметов и дел; не универсально для всех вещей.', '一件衣服', 'yi2 jian4 yi1 fu5', 'один предмет одежды'],
  ['可', 'В 可以 выражает разрешение или возможность.', '可以', 'ke3 yi3', 'можно'],
  ['亮', 'Светлый, яркий; в 漂亮 образует слово «красивый».', '月亮', 'yue4 liang5', 'луна'],
  ['猫', 'Кошка; обычно 一只猫.', '一只猫', 'yi4 zhi1 mao1', 'одна кошка'],
  ['漂', 'piāo — плавать на поверхности; piào в 漂亮 — красивый.', '漂亮', 'piao4 liang5', 'красивый'],
  ['千', 'Тысяча, перед разрядом обычно указывают количество тысяч.', '一千', 'yi4 qian1', 'тысяча'],
  ['市', 'Город или рынок в составе слов; 市场 — рынок.', '市场', 'shi4 chang3', 'рынок'],
  ['司', 'Управлять; в 公司 — компания, 司机 — водитель.', '司机', 'si1 ji1', 'водитель'],
  ['它', 'Местоимение для предметов и животных; произносится как 他 и 她.', '它是猫', 'ta1 shi4 mao1', 'это кошка'],
  ['题', 'Тема, задача или вопрос; 问题 — вопрос, проблема.', '问题', 'wen4 ti2', 'вопрос'],
  ['喂', 'wèi — оклик по телефону или кормить; значение определяет контекст.', '喂', 'wei4', 'алло'],
  ['宜', 'Подходящий; в 便宜 читается нейтрально и образует значение дешёвый.', '便宜', 'pian2 yi5', 'дешёвый'],
  ['以', 'Компонент служебных сочетаний 可以, 以前, 所以; отдельно имеет книжные употребления.', '以前', 'yi3 qian2', 'раньше'],
  ['椅', 'Стул в 椅子; для счёта стульев возможно 把.', '椅子', 'yi3 zi5', 'стул'],
  ['只', 'zhī — счётное слово для некоторых животных и предметов; zhǐ — только.', '一只鸟', 'yi4 zhi1 niao3', 'одна птица'],
  ['钟', 'Часы как предмет или компонент 分钟; не путать с 中 «середина».', '五分钟', 'wu3 fen1 zhong1', 'пять минут'],
  ['租', 'Арендовать или сдавать в аренду; направление сделки уточняется контекстом.', '租房', 'zu1 fang2', 'снимать жильё'],
  ['苹', 'В начальной лексике главным образом компонент 苹果, яблоко.', '苹果', 'ping2 guo3', 'яблоко'],
  ['帮', 'Помогать человеку или делать что-то для него; 帮忙 — оказать помощь.', '帮忙', 'bang1 mang2', 'помогать'],
  ['备', 'Готовить или иметь в запасе; в 准备 — подготовка.', '准备', 'zhun3 bei4', 'готовиться'],
  ['别', 'Запрет перед глаголом «не делай»; в 别人 — другие люди.', '别走', 'bie2 zou3', 'не уходи'],
  ['场', 'Место, площадка (chǎng); также счётное слово для событий, игр, представлений. В значении меры для дождя, снега, болезни — cháng: 一场雨 (yì cháng yǔ).', '一场雨', 'yi4 chang2 yu3', 'один дождь'],
  ['次', 'Количество повторений: 一次 — один раз, 第一次 — в первый раз.', '两次', 'liang3 ci4', 'два раза'],
  ['错', 'Ошибка или неправильный; 错了 — ошибся / неверно.', '写错', 'xie3 cuo4', 'написать неправильно'],
  ['地', 'dì — земля, место; de — частица перед действием после определения способа.', '地方', 'di4 fang5', 'место'],
  ['等', 'Ждать; также «и так далее» после перечисления.', '等车', 'deng3 che1', 'ждать транспорт'],
  ['店', 'Магазин или заведение; 书店 — книжный магазин, 饭店 — ресторан или отель.', '书店', 'shu1 dian4', 'книжный магазин'],
  ['动', 'Двигаться; в 运动 — спортивная или физическая активность.', '运动', 'yun4 dong4', 'заниматься спортом'],
  ['告', 'Сообщать, обращаться с заявлением; 告诉 — сказать кому-либо.', '告诉我', 'gao4 su5 wo3', 'скажи мне'],
  ['跟', 'С кем-то, следовать за кем-то; может соединять участников.', '跟我来', 'gen1 wo3 lai2', 'иди за мной'],
  ['馆', 'Заведение или здание определённого назначения; 茶馆 — чайная.', '茶馆', 'cha2 guan3', 'чайная'],
  ['过', 'guò — проходить, пересекать; guo — частица опыта после глагола.', '喝过茶', 'he1 guo5 cha2', 'доводилось пить чай'],
  ['坏', 'Плохой или сломанный; 坏了 — испортилось.', '坏了', 'huai4 le5', 'сломалось'],
  ['记', 'Запоминать или записывать; 记得 — помнить, 日记 — дневник.', '记得', 'ji4 de5', 'помнить'],
  ['教', 'jiāo — учить кого-либо; jiào — учение и образование в 教育.', '教中文', 'jiao1 zhong1 wen2', 'преподавать китайский'],
  ['介', 'В 介绍 — представлять, знакомить; обычно не самостоятельный глагол.', '介绍', 'jie4 shao4', 'представлять'],
  ['进', 'Двигаться внутрь; 进去 — войти туда, 进来 — войти сюда.', '进来', 'jin4 lai2', 'войти сюда'],
  ['就', 'Связывает следствие, подчёркивает раннее действие или непосредственность. В 如果…就… вводит результат условия.', '马上就来', 'ma3 shang4 jiu4 lai2', 'сейчас же приду'],
  ['考', 'Сдавать экзамен, проверять знания; 考试 — экзамен.', '考试', 'kao3 shi4', 'экзамен'],
  ['累', 'lèi — усталый; 累了 — устал. Не требуется 是 перед этим признаком.', '我很累', 'wo3 hen3 lei4', 'я устал'],
  ['楼', 'Здание или этаж; 三楼 — третий этаж.', '三楼', 'san1 lou2', 'третий этаж'],
  ['拿', 'Взять, держать, нести предмет в руках.', '拿书', 'na2 shu1', 'взять книгу'],
  ['旁', 'Рядом или боковая сторона; в разговоре 旁边.', '旁边', 'pang2 bian1', 'рядом'],
  ['跑', 'Бежать; 跑步 — бегать как занятие.', '跑步', 'pao3 bu4', 'бегать'],
  ['票', 'Билет или талон; 车票 — билет на транспорт.', '车票', 'che1 piao4', 'билет на транспорт'],
  ['球', 'Мяч, шар; 打球 — играть в мяч.', '打球', 'da3 qiu2', 'играть в мяч'],
  ['肉', 'Мясо; вид уточняет первый компонент, например 牛肉.', '猪肉', 'zhu1 rou4', 'свинина'],
  ['绍', 'В основном компонент 介绍, знакомить или представлять.', '介绍朋友', 'jie4 shao4 peng2 you5', 'представить друга'],
  ['身', 'Тело или личность; 身体 — тело и состояние здоровья.', '身体', 'shen1 ti3', 'тело'],
  ['试', 'Пробовать, испытывать; повтор 试试 смягчает просьбу попробовать.', '试试', 'shi4 shi5', 'попробуй'],
  ['送', 'Доставить, подарить или проводить кого-то; объект определяет смысл.', '送礼物', 'song4 li3 wu4', 'дарить подарок'],
  ['诉', 'Сообщать или жаловаться; в 告诉 второй слог часто нейтральный.', '告诉他', 'gao4 su5 ta1', 'сказать ему'],
  ['体', 'Тело, форма, система; 身体 — тело, 体育 — физкультура.', '体育', 'ti3 yu4', 'физкультура'],
  ['网', 'Сеть; 上网 — пользоваться интернетом.', '上网', 'shang4 wang3', 'выходить в интернет'],
  ['忘', 'Забывать; 忘记 — обычный глагол забыть.', '忘记', 'wang4 ji4', 'забыть'],
  ['洗', 'Мыть, стирать; выбор русского перевода зависит от объекта.', '洗手', 'xi3 shou3', 'мыть руки'],
  ['笑', 'Смеяться или улыбаться; 微笑 — улыбка, улыбаться.', '笑了', 'xiao4 le5', 'улыбнулся'],
  ['爷', 'В 爷爷 — дедушка по отцу, не любой пожилой мужчина.', '爷爷', 'ye2 ye5', 'дедушка'],
  ['右', 'Правая сторона; 往右走 — идти направо.', '右边', 'you4 bian1', 'справа'],
  ['站', 'Стоять или станция; 车站 — остановка / вокзал.', '车站', 'che1 zhan4', 'станция'],
  ['着', 'zhe — частица продолжающегося состояния; zháo встречается в 着火, zhuó — книжное чтение.', '门开着', 'men2 kai1 zhe5', 'дверь открыта'],
  ['准', 'Точный, разрешённый; 准备 — готовиться.', '准备好了', 'zhun3 bei4 hao3 le5', 'всё готово'],
  ['走', 'Идти пешком или уходить; 不走 — не уходить.', '走路', 'zou3 lu4', 'идти пешком'],
  ['最', 'Превосходная степень, перед признаком или глагольной оценкой.', '最好', 'zui4 hao3', 'лучше всего'],
  ['左', 'Левая сторона; 左边 — слева, не путать с 右.', '左边', 'zuo3 bian1', 'слева'],
  ['啊', 'Междометие ā «ах!» или конечная частица a (нейтральный тон; возможны варианты тона по интонации).', '好啊', 'hao3 a5', 'хорошо!'],
  ['笔', 'Пишущий инструмент; 毛笔 — кисть, 铅笔 — карандаш.', '毛笔', 'mao2 bi3', 'кисть для письма'],
  ['表', 'Таблица, часы или выражение; 手表 — наручные часы.', '手表', 'shou3 biao3', 'наручные часы'],
  ['长', 'cháng — длинный; zhǎng — расти или старший по должности.', '长大', 'zhang3 da4', 'вырасти'],
  ['词', 'Слово или лексическая единица; 词语 — слова и выражения.', '词语', 'ci2 yu3', 'слова, выражения'],
  ['但', 'Противительное «но»; в паре 虽然…但… связывает уступку и результат.', '但是', 'dan4 shi4', 'но'],
  ['懂', 'Понимать смысл, часто как результат действия 听懂 или 看懂.', '听懂', 'ting1 dong3', 'понять на слух'],
  ['黑', 'Чёрный или тёмный; 黑色 — чёрный цвет.', '黑色', 'hei1 se4', 'чёрный цвет'],
  ['红', 'Красный; 红茶 — чай, который по-русски обычно называют чёрным.', '红茶', 'hong2 cha2', 'красный / чёрный чай'],
  ['画', 'Рисунок или рисовать; 画画 — заниматься рисованием.', '画画', 'hua4 hua4', 'рисовать'],
  ['己', 'В 自己 означает «сам, себя»; отличать от 已 и 巳.', '自己', 'zi4 ji3', 'сам'],
  ['交', 'Передавать, обмениваться, вступать в контакт; 交朋友 — заводить друзей.', '交朋友', 'jiao1 peng2 you5', 'заводить друзей'],
  ['经', 'Проходить через; в 已经 показатель уже наступившего состояния.', '已经', 'yi3 jing1', 'уже'],
  ['睛', 'Глаз, преимущественно в слове 眼睛; отличается от 晴 ключом 目.', '眼睛', 'yan3 jing5', 'глаза'],
  ['酒', 'Алкогольный напиток, тип уточняется в словах 啤酒, 白酒.', '喝酒', 'he1 jiu3', 'пить алкоголь'],
  ['篮', 'Корзина; 篮球 — баскетбол.', '篮球', 'lan2 qiu2', 'баскетбол'],
  ['乐', 'lè — радость, yuè — музыка; чтение зависит от слова.', '音乐', 'yin1 yue4', 'музыка'],
  ['离', 'Расстояние от точки отсчёта; 离…很近 — близко от чего-либо.', '离家很远', 'li2 jia1 hen3 yuan3', 'далеко от дома'],
  ['留', 'Оставаться или оставлять; 留学 — учиться за границей.', '留下', 'liu2 xia4', 'остаться / оставить'],
  ['旅', 'Поездка; 旅游 — путешествовать, 旅馆 — гостиница.', '旅游', 'lv3 you2', 'путешествовать'],
  ['绿', 'lǜ — зелёный, также чтение lù в отдельных названиях.', '绿茶', 'lv4 cha2', 'зелёный чай'],
  ['鸟', 'Птица; 鸟 не путать с 乌, у которого нет внутренней точки.', '小鸟', 'xiao3 niao3', 'птичка'],
  ['然', 'Компонент связок 虽然, 然后, 当然; самостоятельно часто книжный.', '然后', 'ran2 hou4', 'затем'],
  ['让', 'Позволять, просить или заставлять; после 让 следует участник и его действие.', '让我看', 'rang4 wo3 kan4', 'дай мне посмотреть'],
  ['色', 'Цвет; 颜色 — цвет как характеристика.', '颜色', 'yan2 se4', 'цвет'],
  ['室', 'Комната или помещение по назначению; 教室 — аудитория.', '教室', 'jiao4 shi4', 'класс'],
  ['舒', 'В 舒服 — удобный, комфортный; не означает отдельное действие отдыха.', '舒服', 'shu1 fu5', 'комфортно'],
  ['思', 'Размышлять; 意思 — смысл, значение.', '意思', 'yi4 si5', 'смысл'],
  ['虽', 'Уступка; обычно в 虽然 перед обстоятельством, не отменяющим результат.', '虽然很冷', 'sui1 ran2 hen3 leng3', 'хотя холодно'],
  ['所', 'В 所以 образует союз следствия; также счётное слово для учреждений.', '所以', 'suo3 yi3', 'поэтому'],
  ['疼', 'Болеть, ощущать боль; место боли ставится перед 疼.', '头疼', 'tou2 teng2', 'болит голова'],
  ['铁', 'Железо; 地铁 — метро, название не следует переводить буквально.', '地铁', 'di4 tie3', 'метро'],
  ['头', 'Голова или начало; в 石头 — суффикс, образующий существительное.', '头疼', 'tou2 teng2', 'болит голова'],
  ['完', 'Результативный компонент, показывает завершение действия: 看完, 吃完.', '看完', 'kan4 wan2', 'дочитать / досмотреть'],
  ['万', 'Десять тысяч; разрядная единица китайских чисел.', '一万', 'yi2 wan4', 'десять тысяч'],
  ['往', 'Направление движения; 往右 — направо.', '往前走', 'wang3 qian2 zou3', 'идти вперёд'],
  ['为', 'wèi — ради, для, из-за (因为); wéi — быть, делать.', '因为', 'yin1 wei4', 'потому что'],
  ['位', 'Вежливое счётное слово для людей, также место / позиция.', '一位老师', 'yi2 wei4 lao3 shi1', 'один учитель'],
  ['姓', 'Фамилия или носить фамилию; 我姓李 — моя фамилия Ли.', '你姓什么', 'ni3 xing4 shen2 me5', 'какая у тебя фамилия'],
  ['颜', 'Лицо, облик; в 颜色 значение цвет.', '颜色', 'yan2 se4', 'цвет'],
  ['眼', 'Глаз; в разговоре обычно 眼睛.', '眼睛', 'yan3 jing5', 'глаза'],
  ['药', 'Лекарство; 吃药 — принимать лекарство.', '吃药', 'chi1 yao4', 'принимать лекарство'],
  ['已', 'В 已经 указывает на уже наступившее; не путать с 己 «сам».', '已经到了', 'yi3 jing1 dao4 le5', 'уже прибыл'],
  ['意', 'Намерение, смысл; 意思, 注意, 同意 имеют разные употребления.', '同意', 'tong2 yi4', 'согласиться'],
  ['因', 'Причина; 因为 вводит причину, 所以 — её следствие.', '因为下雨', 'yin1 wei4 xia4 yu3', 'потому что идёт дождь'],
  ['阴', 'Затенённый, пасмурный; 阴天 — облачный день без солнца.', '阴天', 'yin1 tian1', 'пасмурная погода'],
  ['游', 'Плавать или путешествовать; 游泳 — плавание, 旅游 — путешествие.', '游泳', 'you2 yong3', 'плавать'],
  ['运', 'Перемещать, перевозить; в 运动 обозначает движение, в 运输 — перевозку.', '运动', 'yun4 dong4', 'спорт'],
  ['周', 'Неделя или окружность; 周末 — конец недели.', '周末', 'zhou1 mo4', 'выходные'],
  ['自', 'Сам, от себя; 自己 — себя, 自然 — природа / естественно.', '自己', 'zi4 ji3', 'сам'],
  ['步', 'Шаг; 跑步 — бегать, 散步 — прогуливаться.', '散步', 'san4 bu4', 'гулять'],
  ['啡', 'В начальной лексике практически только в заимствовании 咖啡.', '咖啡', 'ka1 fei1', 'кофе'],
  ['夫', 'Супруг или мужчина в сложных словах; 丈夫 — муж.', '丈夫', 'zhang4 fu5', 'муж'],
  ['咖', 'kā в 咖啡; gā в 咖喱 — карри.', '咖啡', 'ka1 fei1', 'кофе'],
  ['裤', 'Брюки в 裤子; счётное слово 条.', '裤子', 'ku4 zi5', 'брюки'],
  ['每', 'Каждый; перед предметом обычно 每 + счётное слово, но 每天 без него.', '每天', 'mei3 tian1', 'каждый день'],
  ['始', 'Начало; 开始 — начинать, в отличие от 完成.', '开始', 'kai1 shi3', 'начинать'],
  ['跳', 'Прыгать, в 跳舞 — танцевать.', '跳舞', 'tiao4 wu3', 'танцевать'],
  ['望', 'Смотреть вдаль или надеяться; 希望 — надеяться.', '希望', 'xi1 wang4', 'надеяться'],
  ['舞', 'Танец; 跳舞 — танцевать, 舞台 — сцена.', '跳舞', 'tiao4 wu3', 'танцевать'],
  ['希', 'В 希望 образует глагол надежды, самостоятельно употребляется реже.', '希望', 'xi1 wang4', 'надеяться'],
  ['泳', 'Плавание в 游泳, обычно не самостоятельный разговорный глагол.', '游泳', 'you2 yong3', 'плавать'],
  ['足', 'Стопа или достаточность; 足球 — футбол.', '足球', 'zu2 qiu2', 'футбол'],
  ['妻', 'Жена; 妻子 — современное обычное обозначение супруги.', '妻子', 'qi1 zi5', 'жена'],
  ['丈', 'В 丈夫 обозначает супруга; отдельно также старая мера длины.', '丈夫', 'zhang4 fu5', 'муж'],
  ['踢', 'Бить ногой; 踢足球 — играть в футбол.', '踢球', 'ti1 qiu2', 'играть ногами в мяч'],
  ['马', 'Лошадь; 马上 — сразу, немедленно, а не указание на верх лошади.', '马上', 'ma3 shang4', 'сразу'],
  ['相', 'xiāng — взаимный, друг друга; xiàng — вид, внешность.', '相信', 'xiang1 xin4', 'верить'],
  ['北', 'Север; 北京 — буквально название северной столицы.', '北边', 'bei3 bian1', 'на севере'],
  ['差', 'chà — плохой, недоставать; chā — разница; chāi — служебная поездка в 出差.', '出差', 'chu1 chai1', 'командировка'],
  ['答', 'dá — отвечать; dā — в 答应 (соглашаться, обещать).', '回答', 'hui2 da2', 'отвечать'],
  ['饿', 'Голодный; голод как состояние выражается 我饿了, без глагола 是.', '我饿了', 'wo3 e4 le5', 'я проголодался'],
  ['方', 'Сторона, направление или способ; 方法 — метод.', '方法', 'fang1 fa3', 'способ'],
  ['放', 'Класть, отпускать, размещать; после объекта можно указать место.', '放在桌上', 'fang4 zai4 zhuo1 shang4', 'положить на стол'],
  ['干', 'gān — сухой; gàn — делать, заниматься; в 干净 читается gān.', '干净', 'gan1 jing4', 'чистый'],
  ['假', 'jiǎ — ложный; jià — отпуск, каникулы.', '放假', 'fang4 jia4', 'уйти на каникулы'],
  ['净', 'Чистый; в 干净 образует обычное описание чистоты.', '干净', 'gan1 jing4', 'чистый'],
  ['渴', 'Испытывать жажду; 我渴了 — мне хочется пить.', '我渴了', 'wo3 ke3 le5', 'мне хочется пить'],
  ['毛', 'Шерсть, волосы или мелкая денежная единица; 毛笔 — кисть.', '毛笔', 'mao2 bi3', 'кисть'],
  ['南', 'Юг; 南边 — южная сторона.', '南边', 'nan2 bian1', 'на юге'],
  ['难', 'nán — трудный; nàn — бедствие в 灾难.', '很难', 'hen3 nan2', 'трудно'],
  ['汽', 'Пар; 汽车 — автомобиль, 汽水 — газированный напиток.', '汽水', 'qi4 shui3', 'газировка'],
  ['树', 'Дерево как живое растение; для счёта деревьев используется 棵.', '一棵树', 'yi4 ke1 shu4', 'одно дерево'],
  ['图', 'Изображение, чертёж, карта; 地图 — карта местности.', '地图', 'di4 tu2', 'карта'],
  ['行', 'xíng — идти, допустимо; háng — ряд, отрасль профессии.', '银行', 'yin2 hang2', 'банк'],
  ['页', 'Страница; 第三页 — третья страница, 一页纸 — лист бумаги.', '一页纸', 'yi2 ye4 zhi3', 'один лист бумаги'],
  ['用', 'Использовать; может вводить инструмент перед действием.', '用毛笔写字', 'yong4 mao2 bi3 xie3 zi4', 'писать кистью'],
  ['重', 'zhòng — тяжёлый, важный; chóng — повторно в 重新.', '重要', 'zhong4 yao4', 'важный'],
  ['安', 'Спокойствие, безопасность; 安静 — тихий, 安全 — безопасный.', '安静', 'an1 jing4', 'тихо'],
  ['般', 'В 一般 означает обычный, в целом; отдельно встречается в классификациях.', '一般', 'yi4 ban1', 'обычный'],
  ['板', 'Доска, плита; 木板 — деревянная доска.', '木板', 'mu4 ban3', 'доска'],
  ['办', 'Заниматься делом, оформлять; 办法 — способ решить задачу.', '怎么办', 'zen3 me5 ban4', 'что делать'],
  ['饱', 'Сытый; 吃饱 — наесться, сочетание действия и результата.', '吃饱了', 'chi1 bao3 le5', 'наелся'],
  ['报', 'Сообщать, báo также в 报纸 — газета.', '报纸', 'bao4 zhi3', 'газета'],
  ['必', 'Необходимость в 必须; перед действием обозначает обязательность.', '必须', 'bi4 xu1', 'необходимо'],
  ['变', 'Меняться, становиться иным; 变成 — превратиться в.', '变化', 'bian4 hua4', 'изменение'],
  ['遍', 'Количество прохождений действия от начала до конца, не просто число событий.', '再读一遍', 'zai4 du2 yi2 bian4', 'прочитать ещё раз'],
  ['才', 'Лишь тогда, только после; подчёркивает более позднее или малое количество.', '八点才到', 'ba1 dian3 cai2 dao4', 'прибыл только в восемь'],
  ['参', 'cān — участвовать в 参加; shēn — женьшень в 人参.', '参加', 'can1 jia1', 'участвовать'],
  ['层', 'Слой или этаж; 三层 — три слоя / три этажа по контексту.', '一层', 'yi4 ceng2', 'один слой'],
  ['查', 'Проверять, разыскивать сведения; 检查 — проверка.', '查字典', 'cha2 zi4 dian3', 'смотреть в словаре'],
  ['成', 'Становиться, достигать результата; 完成 — завершить.', '完成', 'wan2 cheng2', 'завершать'],
  ['楚', 'В 清楚 обозначает ясность понимания, также встречается в исторических названиях.', '清楚', 'qing1 chu5', 'ясно'],
  ['处', 'chù — место; chǔ — обращаться, находиться, в 处理.', '到处', 'dao4 chu4', 'повсюду'],
  ['船', 'Судно; 坐船 — ехать на судне.', '坐船', 'zuo4 chuan2', 'плыть на лодке'],
  ['春', 'Весна; 春天 — весеннее время года.', '春天', 'chun1 tian1', 'весна'],
  ['带', 'Пояс, полоса или брать с собой; 带来 — принести сюда.', '带书', 'dai4 shu1', 'взять книгу с собой'],
  ['单', 'Одинарный или список, лист; 菜单 — меню.', '菜单', 'cai4 dan1', 'меню'],
  ['当', 'dāng — быть кем-то, в момент; dàng — подходить или принимать за кого-либо в 当作.', '当老师', 'dang1 lao3 shi1', 'быть учителем'],
  ['典', 'Образец, канон; 字典 — словарь знаков.', '字典', 'zi4 dian3', 'словарь иероглифов'],
  ['定', 'Устанавливать, определять; 决定 — принять решение.', '决定', 'jue2 ding4', 'решать'],
  ['冬', 'Зима; 冬天 — зимнее время года.', '冬天', 'dong1 tian1', 'зима'],
  ['短', 'Короткий по длине или времени; противоположность 长 (cháng).', '很短', 'hen3 duan3', 'короткий'],
  ['段', 'Отрезок или фрагмент; 一段话 — фрагмент речи.', '一段话', 'yi2 duan4 hua4', 'фрагмент речи'],
  ['而', 'Книжная связка, соединяет отношения между частями высказывания; в 而且 усиливает добавление.', '而且', 'er2 qie3', 'к тому же'],
  ['发', 'fā — отправлять, проявляться; fà — волосы в 头发.', '发信', 'fa1 xin4', 'отправлять письмо'],
  ['法', 'Метод, правило или закон; 书法 — каллиграфия.', '书法', 'shu1 fa3', 'каллиграфия'],
  ['封', 'Запечатывать; счётное слово для писем.', '一封信', 'yi4 feng1 xin4', 'одно письмо'],
  ['复', 'Повторно или возвращать; 复习 — повторять пройденное.', '复习', 'fu4 xi2', 'повторять'],
  ['该', 'Следует, пора, должен; 该走了 — пора уходить.', '该走了', 'gai1 zou3 le5', 'пора уходить'],
  ['感', 'Ощущение; 感谢 — благодарить, 感觉 — чувствовать.', '感觉', 'gan3 jue2', 'ощущение'],
  ['刚', 'Только что, совсем недавно; ставится перед действием.', '刚到', 'gang1 dao4', 'только что прибыл'],
  ['更', 'gèng — ещё более, сравнительное усиление; gēng — менять.', '更好', 'geng4 hao3', 'ещё лучше'],
  ['共', 'Общий, вместе; 一共 — итого.', '一共', 'yi2 gong4', 'всего'],
  ['故', 'Причина или прежний; 故事 — рассказ, история.', '故事', 'gu4 shi5', 'рассказ'],
  ['顾', 'Смотреть на, заботиться; 照顾 — заботиться о человеке.', '照顾', 'zhao4 gu4', 'заботиться'],
  ['惯', 'Привыкать; 习惯 — привычка или быть привычным к чему-либо.', '习惯', 'xi2 guan4', 'привычка'],
  ['海', 'Море; 海边 — берег моря.', '海边', 'hai3 bian1', 'у моря'],
  ['合', 'Соединять или соответствовать; 合适 — подходящий.', '合适', 'he2 shi4', 'подходящий'],
  ['护', 'Защищать, оберегать; 保护 — защищать.', '保护', 'bao3 hu4', 'защищать'],
  ['换', 'Менять одно на другое; 换钱 — обменивать деньги.', '换钱', 'huan4 qian2', 'обменять деньги'],
  ['黄', 'Жёлтый; 黄色 — жёлтый цвет.', '黄色', 'huang2 se4', 'жёлтый цвет'],
  ['活', 'Живой или деятельность; 生活 — жизнь, жить.', '生活', 'sheng1 huo2', 'жить'],
  ['或', 'Или, возможный вариант; 或者 в утверждении, 还是 чаще в альтернативном вопросе.', '或者', 'huo4 zhe3', 'или'],
  ['级', 'Уровень, класс или ступень; 年级 — школьная параллель.', '年级', 'nian2 ji2', 'класс обучения'],
  ['急', 'Срочный, торопиться; 着急 — волноваться, спешить.', '别着急', 'bie2 zhao2 ji2', 'не волнуйся'],
  ['绩', 'Результат труда; 成绩 — успеваемость или результат.', '成绩', 'cheng2 ji4', 'результаты'],
  ['加', 'Добавлять, увеличивать; 加上 — прибавить.', '加水', 'jia1 shui3', 'добавить воду'],
  ['检', 'Проверять и контролировать; 检查 — проверка.', '检查', 'jian3 cha2', 'проверять'],
  ['健', 'Здоровый, крепкий; 健康 — здоровье.', '健康', 'jian4 kang1', 'здоровье'],
  ['讲', 'Рассказывать, объяснять; 讲故事 — рассказывать историю.', '讲故事', 'jiang3 gu4 shi5', 'рассказывать истории'],
  ['角', 'jiǎo — угол, рог, денежная единица; jué — роль в 角色.', '角落', 'jiao3 luo4', 'угол'],
  ['饺', 'Компонент 饺子 — китайские пельмени; второй слог обычно нейтральный.', '饺子', 'jiao3 zi5', 'пельмени'],
  ['脚', 'Ступня, нога; 两只脚 — две ступни.', '脚疼', 'jiao3 teng2', 'болит ступня'],
  ['接', 'Принимать, встречать, соединять; 接电话 — отвечать на звонок.', '接电话', 'jie1 dian4 hua4', 'ответить на звонок'],
  ['街', 'Улица; 大街 — большая улица.', '街道', 'jie1 dao4', 'улица'],
  ['节', 'Узел, отрезок, праздник; 节日 — праздник, 一节课 — одно занятие.', '节日', 'jie2 ri4', 'праздник'],
  ['结', 'jié — связывать, завершать, результат; jiē — завязываться, плодоносить.', '结果', 'jie2 guo3', 'результат'],
  ['借', 'Брать взаймы или одалживать; направление уточняют участники сделки.', '借书', 'jie4 shu1', 'брать книгу взаймы'],
  ['斤', 'Китайская мера массы: в современном материковом Китае 500 граммов.', '一斤米', 'yi4 jin1 mi3', 'полкилограмма риса'],
  ['静', 'Тихий, неподвижный; 安静 — тихий, спокойно.', '安静', 'an1 jing4', 'тихо'],
  ['久', 'Долгое время; 很久 — долго, 多久 — как долго.', '多久', 'duo1 jiu3', 'как долго'],
  ['句', 'Счётное слово для предложений и реплик; 句子 — предложение.', '一句话', 'yi2 ju4 hua4', 'одна фраза'],
  ['卡', 'kǎ — карточка; qiǎ — застревать, блокировать.', '银行卡', 'yin2 hang2 ka3', 'банковская карта'],
  ['康', 'Здоровье, благополучие; 健康 — здоровье.', '健康', 'jian4 kang1', 'здоровье'],
  ['刻', 'Время: 一刻钟 — четверть часа; также вырезать, гравировать.', '一刻钟', 'yi2 ke4 zhong1', 'четверть часа'],
  ['空', 'kōng — пустой, воздух; kòng — свободное время в 有空.', '有空', 'you3 kong4', 'иметь свободное время'],
  ['哭', 'Плакать; 哭了 — заплакал.', '哭了', 'ku1 le5', 'заплакал'],
  ['筷', 'Компонент 筷子; пару считают 双.', '筷子', 'kuai4 zi5', 'палочки для еды'],
  ['蓝', 'Синий; 蓝色 — синий цвет, отличается от 篮 «корзина».', '蓝色', 'lan2 se4', 'синий цвет'],
  ['礼', 'Ритуал, вежливость или подарок; 礼物 — подарок.', '礼物', 'li3 wu4', 'подарок'],
  ['理', 'Порядок, принцип; 整理 — приводить в порядок, 理解 — понимать.', '理解', 'li3 jie3', 'понимать'],
  ['力', 'Сила, способность; 努力 — прилагать усилия.', '努力', 'nu3 li4', 'стараться'],
  ['脸', 'Лицо; 洗脸 — умываться.', '洗脸', 'xi3 lian3', 'умываться'],
  ['练', 'Тренироваться, упражняться; 练习 — упражнение или практика.', '练习', 'lian4 xi2', 'практиковаться'],
  ['凉', 'Прохладный, не обязательно холодный; 凉快 — приятно прохладный.', '凉快', 'liang2 kuai5', 'прохладно'],
  ['辆', 'Счётное слово для транспортных средств с колёсами.', '一辆车', 'yi2 liang4 che1', 'одна машина'],
  ['满', 'Полный, заполненный; 装满 — наполнить до предела.', '满了', 'man3 le5', 'полон'],
  ['末', 'Конец, завершающая часть; 周末 — выходные.', '周末', 'zhou1 mo4', 'выходные'],
  ['努', 'В 努力 обозначает приложение усилий, редко используется отдельно.', '努力学习', 'nu3 li4 xue2 xi2', 'усердно учиться'],
  ['爬', 'Ползти или карабкаться; 爬山 — подниматься в горы.', '爬山', 'pa2 shan1', 'ходить в горы'],
  ['怕', 'Бояться; 不怕 — не бояться, после 怕 можно назвать объект страха.', '不怕', 'bu2 pa4', 'не бояться'],
  ['片', 'Ломтик, лист, участок; счётное слово для тонких предметов.', '一片叶子', 'yi2 pian4 ye4 zi5', 'один лист'],
  ['平', 'Ровный, спокойный; 平时 — обычно, в повседневности.', '平时', 'ping2 shi2', 'обычно'],
  ['瓶', 'Бутылка; также счётное слово для содержимого бутылки.', '一瓶水', 'yi4 ping2 shui3', 'бутылка воды'],
  ['其', 'Книжное местоимение «его, тот»; 其他 — остальные.', '其他', 'qi2 ta1', 'другие'],
  ['骑', 'Ездить верхом или на велосипеде; не используется для управления автомобилем.', '骑车', 'qi2 che1', 'ехать на велосипеде'],
  ['且', 'Связка добавления; 而且 — и к тому же.', '而且', 'er2 qie3', 'к тому же'],
  ['轻', 'Лёгкий, несильный; противопоставляется 重 (zhòng).', '很轻', 'hen3 qing1', 'очень лёгкий'],
  ['清', 'Чистый, прозрачный, ясный; 清水 — чистая вода.', '清水', 'qing1 shui3', 'чистая вода'],
  ['秋', 'Осень; 秋天 — осеннее время года.', '秋天', 'qiu1 tian1', 'осень'],
  ['求', 'Просить, искать; 要求 — требование, просить / требовать.', '要求', 'yao1 qiu2', 'требование'],
  ['全', 'Весь, полностью; 全部 — всё целиком.', '全部', 'quan2 bu4', 'всё'],
  ['如', 'Как, подобно; 如果 — условный союз «если».', '如果下雨', 'ru2 guo3 xia4 yu3', 'если пойдёт дождь'],
  ['声', 'Звук, голос; 声音 — звук, а 一声 — один звук / возглас.', '声音', 'sheng1 yin1', 'звук'],
  ['实', 'Реальный, наполненный; 其实 — на самом деле, 实际 — действительность.', '其实', 'qi2 shi2', 'на самом деле'],
  ['适', 'Подходить, быть соответствующим; 合适 — подходящий.', '合适', 'he2 shi4', 'подходящий'],
  ['收', 'Получать, убирать, собирать; 收到 выражает успешное получение.', '收到信', 'shou1 dao4 xin4', 'получить письмо'],
  ['受', 'Получать воздействие, принимать; 接受 — принять, согласиться.', '接受', 'jie1 shou4', 'принимать'],
  ['数', 'shù — число; shǔ — считать.', '数字', 'shu4 zi4', 'цифра'],
  ['算', 'Считать, рассчитывать; 打算 — намереваться, планировать.', '打算', 'da3 suan4', 'планировать'],
  ['特', 'Особый; 特别 — особенно, особенный.', '特别好', 'te4 bie2 hao3', 'особенно хорошо'],
  ['提', 'Поднимать, нести, выдвигать; 提问 — задавать вопрос.', '提问', 'ti2 wen4', 'задавать вопрос'],
  ['挺', 'В разговорной позиции перед признаком — довольно, весьма; также выпрямлять.', '挺好', 'ting3 hao3', 'довольно хорошо'],
  ['腿', 'Нога в значении конечности, отличать от 脚 «ступня».', '腿疼', 'tui3 teng2', 'болит нога'],
  ['碗', 'Миска, пиала; счётное слово для порции в миске.', '一碗饭', 'yi4 wan3 fan4', 'миска риса'],
  ['闻', 'Слышать, нюхать; 新闻 — новости.', '新闻', 'xin1 wen2', 'новости'],
  ['务', 'Дело, служебная обязанность; 服务 — обслуживать, услуга.', '服务', 'fu2 wu4', 'обслуживание'],
  ['物', 'Предмет, объект; 动物 — животное, 礼物 — подарок.', '动物', 'dong4 wu4', 'животное'],
  ['夏', 'Лето; 夏天 — летнее время года.', '夏天', 'xia4 tian1', 'лето'],
  ['响', 'Звучать, громкий; 响了 — зазвонил.', '电话响了', 'dian4 hua4 xiang3 le5', 'телефон зазвонил'],
  ['向', 'В направлении к; 向左 — налево, также адресат в 向老师请教.', '向左', 'xiang4 zuo3', 'налево'],
  ['像', 'Быть похожим на; перед объектом сравнения, не путать с 象 в 大象.', '像妈妈', 'xiang4 ma1 ma5', 'похож на маму'],
  ['鞋', 'Обувь; 鞋子 — туфли, ботинки по контексту.', '鞋子', 'xie2 zi5', 'обувь'],
  ['须', 'Необходимость, в 必须 выражает обязательное действие.', '必须去', 'bi4 xu1 qu4', 'необходимо пойти'],
  ['选', 'Выбирать; 选择 — выбор, выбирать.', '选择', 'xuan3 ze2', 'выбирать'],
  ['言', 'Речь, слово, книжный компонент; 语言 — язык.', '语言', 'yu3 yan2', 'язык'],
  ['阳', 'Солнце, солнечная сторона; 太阳 — солнце, 阳光 — солнечный свет.', '阳光', 'yang2 guang1', 'солнечный свет'],
  ['养', 'Кормить, выращивать, содержать; 养猫 — держать кошку.', '养猫', 'yang3 mao1', 'держать кошку'],
  ['业', 'Деятельность, профессия; 作业 — учебное задание, 毕业 — окончить учебное заведение.', '作业', 'zuo4 ye4', 'задание'],
  ['音', 'Звук, произношение; 音乐 — музыка.', '音乐', 'yin1 yue4', 'музыка'],
  ['银', 'Серебро; 银行 — банк, не буквальная торговая лавка серебра.', '银行', 'yin2 hang2', 'банк'],
  ['应', 'yīng — следует; yìng — отвечать, соглашаться в 答应.', '应该', 'ying1 gai1', 'следует'],
  ['迎', 'Встречать, идти навстречу; 欢迎 — приветствовать.', '欢迎', 'huan1 ying2', 'добро пожаловать'],
  ['又', 'Повторение уже произошедшего действия или добавление признака, в отличие от будущего 再.', '又来了', 'you4 lai2 le5', 'снова пришёл'],
  ['于', 'Книжное служебное слово для места, времени или отношения; 关于 — касательно.', '关于', 'guan1 yu2', 'относительно'],
  ['育', 'Воспитывать, растить; 教育 — образование.', '教育', 'jiao4 yu4', 'образование'],
  ['园', 'Сад, парк или территория; 花园 — цветник, сад.', '花园', 'hua1 yuan2', 'сад'],
  ['愿', 'Желание и готовность; 愿意 — желать, быть готовым.', '愿意', 'yuan4 yi4', 'быть готовым'],
  ['越', 'Всё более в 越来越; также пересекать границу.', '越来越好', 'yue4 lai2 yue4 hao3', 'всё лучше'],
  ['咱', 'Разговорное «мы», часто включая собеседника; 咱们 — давай мы вместе.', '咱们走吧', 'zan2 men5 zou3 ba5', 'пойдём'],
  ['脏', 'zāng — грязный; zàng — внутренний орган в 心脏.', '很脏', 'hen3 zang1', 'грязный'],
  ['澡', 'В сочетании 洗澡 — принимать душ или ванну.', '洗澡', 'xi3 zao3', 'мыться'],
  ['照', 'Освещать, фотографировать; 照片 — фотография.', '照片', 'zhao4 pian4', 'фотография'],
  ['者', 'Суффикс лица по действию или роли, например 读者 — читатель.', '读者', 'du2 zhe3', 'читатель'],
  ['直', 'Прямой; 一直 — всё время, прямо вперёд по контексту.', '一直走', 'yi4 zhi2 zou3', 'идти прямо'],
  ['纸', 'Бумага; 一张纸 — лист бумаги.', '一张纸', 'yi4 zhang1 zhi3', 'лист бумаги'],
  ['主', 'Главный, хозяин; 主要 — основной.', '主要', 'zhu3 yao4', 'основной'],
  ['助', 'Помогать; 帮助 — помощь, помогать.', '帮助', 'bang1 zhu4', 'помогать'],
  ['嘴', 'Рот; 张嘴 — открыть рот, не путать с 口 как более широким компонентом.', '张嘴', 'zhang1 zui3', 'открыть рот'],
  ['把', 'Показатель конструкции «把 + объект + глагол»: объект выносится вперёд и получает воздействие. Часто требуется результат или 了.', '我把茶喝了', 'wo3 ba3 cha2 he1 le5', 'я выпил чай'],
  ['搬', 'Переносить тяжёлое или переезжать. В 搬家 — переезжать, менять жильё.', '搬家', 'ban1 jia1', 'переезжать'],
  ['被', 'Показатель пассивного залога: тот, кто терпит действие, стоит перед 被, а исполнитель — после него. В разговоре исполнителя часто опускают.', '书被他买了', 'shu1 bei4 ta1 mai3 le5', 'книгу купил он'],
  ['衬', 'Подкладка или рубашка; в современном языке чаще всего встречается в 衬衫 «рубашка».', '衬衫', 'chen4 shan1', 'рубашка'],
  ['城', 'Город или крепостная стена. 城市 — город как населённый пункт.', '城市', 'cheng2 shi4', 'город'],
  ['持', 'Держать в руках или поддерживать. Обычно входит в 坚持 «настаивать» и 支持 «поддерживать».', '坚持', 'jian1 chi2', 'настаивать, придерживаться'],
  ['初', 'Начало, начальный этап. В 初中 — младшая средняя школа, в 最初 — «вначале».', '最初', 'zui4 chu1', 'вначале, поначалу'],
  ['除', 'Удалять, исключать или делить. 除了 — «кроме, помимо», а в паре с 以外 образует «за исключением».', '除了', 'chu2 le5', 'кроме, помимо'],
  ['调', 'diào — тон, мелодия, настраивать; tiáo — регулировать, смешивать. В 声调 — тон языка.', '声调', 'sheng1 diao4', 'тон (в языке)'],
  ['概', 'Общий смысл или приблизительность. В 大概 — «примерно, вероятно».', '大概', 'da4 gai4', 'примерно, вероятно'],
  ['根', 'Корень растения или основа. В 根据 — «согласно, на основании», в 根本 — «в корне, вовсе».', '树根', 'shu4 gen1', 'корень дерева'],
  ['怪', 'Странный, чудной; также «винить». В 奇怪 — «странный», в 怪不得 — «неудивительно».', '奇怪', 'qi2 guai4', 'странный'],
  ['害', 'Вред, вредить. В 害怕 — «бояться», в 厉害 — «сильный, суровый».', '害怕', 'hai4 pa4', 'бояться'],
  ['化', 'Превращать, изменять; суффикс изменения состояния. В 变化 — «изменение, меняться».', '变化', 'bian4 hua4', 'изменение, меняться'],
  ['环', 'Кольцо, звено или окружение. В 环境 — «окружающая среда, обстановка».', '环境', 'huan2 jing4', 'окружающая среда'],
  ['婚', 'Брак, свадьба. 结婚 — вступать в брак, 婚礼 — свадебная церемония.', '结婚', 'jie2 hun1', 'жениться, выйти замуж'],
  ['极', 'Предельный, крайний или полюс. В 极了 — усилительное «чрезвычайно», в 北极 — Северный полюс.', '北极', 'bei3 ji2', 'Северный полюс'],
  ['坚', 'Твёрдый, прочный. В 坚持 — «настаивать, держаться», в 坚强 — «стойкий».', '坚持', 'jian1 chi2', 'настаивать'],
  ['简', 'Простой, краткий. В 简单 — «простой, несложный», в 简化 — «упрощать».', '简单', 'jian3 dan1', 'простой'],
  ['蕉', 'В современном языке главным образом компонент 香蕉 «банан»; отдельно почти не употребляется.', '香蕉', 'xiang1 jiao1', 'банан'],
  ['较', 'Сравнивать или сравнительно. В 比较 — «сравнительно, довольно»; перед признаком уточняет степень.', '比较', 'bi3 jiao4', 'сравнительно, довольно'],
  ['解', 'Развязывать, разъяснять, решать. В 了解 — «понимать, разбираться», в 解决 — «решать проблему».', '了解', 'liao3 jie3', 'понимать, разбираться'],
  ['界', 'Граница, предел или мир, сфера. В 世界 — «мир», 边界 — «граница».', '世界', 'shi4 jie4', 'мир'],
  ['境', 'Граница или обстановка. В 环境 — «окружающая среда», в 境内 — «в пределах страны».', '环境', 'huan2 jing4', 'окружающая среда'],
  ['旧', 'Старый, прежний, бывший в употреблении. 旧书 — старая книга, 旧朋友 — старый друг.', '旧书', 'jiu4 shu1', 'старая книга'],
  ['据', 'Основываться на чём-либо или согласно. В 根据 — «на основании, согласно», 证据 — «доказательство».', '根据', 'gen1 ju4', 'на основании, согласно'],
  ['决', 'Решать, определять. В 决定 — «решение, решать»; в 决心 — «решимость».', '决定', 'jue2 ding4', 'решение, решать'],
  ['李', 'Слива (дерево и плод); также распространённая фамилия Ли.', '李子', 'li3 zi5', 'слива'],
  ['历', 'История, календарь или проходить. В 历史 — «история», 日历 — «календарь».', '历史', 'li4 shi3', 'история'],
  ['冒', 'Рисковать или выступать наружу. В 感冒 — «простуда, простыть», 冒险 — «рисковать».', '感冒', 'gan3 mao4', 'простуда, простыть'],
  ['拍', 'Хлопать, бить ладонью или снимать на камеру. 拍照 — фотографировать, 拍手 — аплодировать.', '拍照', 'pai1 zhao4', 'фотографировать'],
  ['胖', 'Толстый, полный (о человеке). В описании обычно употребляется как сказуемое с 很.', '很胖', 'hen3 pang4', 'очень толстый'],
  ['啤', 'В начальной лексике преимущественно компонент 啤酒 «пиво»; отдельно почти не употребляется.', '啤酒', 'pi2 jiu3', 'пиво'],
  ['奇', 'Странный или удивительный. В 奇怪 — «странный», в 好奇 — «любопытный».', '奇怪', 'qi2 guai4', 'странный'],
  ['区', 'Район, зона, округ. 地区 — район или регион, 区别 — различие.', '地区', 'di4 qu1', 'район, регион'],
  ['裙', 'Юбка. Обычно употребляется в слове 裙子; для счёта используется 条.', '裙子', 'qun2 zi5', 'юбка'],
  ['容', 'Вмещать, позволять или внешность. В 容易 — «легко, простой», 内容 — «содержание».', '容易', 'rong2 yi4', 'легко, простой'],
  ['赛', 'Соревнование, состязаться. В 比赛 — «матч, соревнование», 赛跑 — «бег на скорость».', '比赛', 'bi3 sai4', 'соревнование, матч'],
  ['沙', 'Песок; также мелкие крупинки. В 沙子 — «песок», в 沙发 — заимствованное «диван».', '沙子', 'sha1 zi5', 'песок'],
  ['衫', 'Рубашка или кофта; обычно входит в 衬衫 «рубашка» и 衣衫 «одежда».', '衬衫', 'chen4 shan1', 'рубашка'],
  ['世', 'Мир, эпоха или поколение. В 世界 — «мир», в 世纪 — «век».', '世界', 'shi4 jie4', 'мир'],
  ['束', 'Связка или связывать. В 结束 — «заканчиваться», в 一束花 — «букет цветов».', '结束', 'jie2 shu4', 'заканчиваться'],
  ['双', 'Пара, двойной; перед счётным словом означает парный предмет. 一双鞋 — пара обуви.', '一双鞋', 'yi4 shuang1 xie2', 'пара обуви'],
  ['糖', 'Сахар или конфета. В 糖果 — «конфета», в 白糖 — «сахар-песок».', '糖果', 'tang2 guo3', 'конфета'],
  ['甜', 'Сладкий. Обычно сказуемое с 很: 很甜 — «очень сладкий».', '很甜', 'hen3 tian2', 'очень сладкий'],
  ['突', 'Внезапный, выступать. В 突然 — «внезапно», в 突出 — «выдающийся, выступать».', '突然', 'tu1 ran2', 'внезапно'],
  ['卫', 'Защищать, охранять. В 卫生 — «гигиена», в 保卫 — «защищать».', '卫生', 'wei4 sheng1', 'гигиена'],
  ['屋', 'Дом или комната. 屋子 — помещение, комната, 房屋 — строение.', '屋子', 'wu1 zi5', 'комната'],
  ['戏', 'Спектакль, представление или игра. В 游戏 — «игра», в 京剧 — «пекинская опера».', '游戏', 'you2 xi4', 'игра'],
  ['香', 'Ароматный, душистый; также запах. В 香水 — «духи», в 香蕉 — «банан».', '香水', 'xiang1 shui3', 'духи'],
  ['箱', 'Ящик, коробка или чемодан. 箱子 — коробка, 冰箱 — холодильник.', '箱子', 'xiang1 zi5', 'коробка, чемодан'],
  ['需', 'Нуждаться, требоваться. В 需要 — «нужно, требоваться», 必须 — «необходимо».', '需要', 'xu1 yao4', 'нужно, требоваться'],
  ['演', 'Исполнять роль, выступать. В 演员 — «актёр», в 表演 — «выступление».', '演员', 'yan3 yuan2', 'актёр'],
  ['羊', 'Овца, баран. В 羊肉 — «баранина», в 羊毛 — «овечья шерсть».', '羊肉', 'yang2 rou4', 'баранина'],
  ['议', 'Обсуждать, совещаться. В 会议 — «собрание», в 建议 — «предложение, советовать».', '会议', 'hui4 yi4', 'собрание, совещание'],
  ['易', 'Лёгкий, простой или меняться. В 容易 — «легко», в 交易 — «торговая сделка».', '容易', 'rong2 yi4', 'легко, простой'],
  ['邮', 'Почта, отправлять по почте. В 邮局 — «почтовое отделение», 邮票 — «почтовая марка».', '邮局', 'you2 ju2', 'почтовое отделение'],
  ['员', 'Сотрудник, член, участник. В 演员 — «актёр», в 服务员 — «официант, служащий».', '演员', 'yan3 yuan2', 'актёр'],
  ['展', 'Разворачивать, развивать или выставлять. В 展览 — «выставка», в 发展 — «развитие».', '展览', 'zhan3 lan3', 'выставка'],
  ['张', 'Растягивать, открывать; счётное слово для плоских предметов. 一张纸 — лист бумаги.', '一张纸', 'yi4 zhang1 zhi3', 'лист бумаги'],
  ['终', 'Конец, завершение. В 终于 — «наконец», в 最终 — «в конечном итоге».', '终于', 'zhong1 yu2', 'наконец'],
  ['种', 'zhòng — сажать, сеять; zhǒng — вид, сорт. 种花 — сажать цветы.', '种花', 'zhong4 hua1', 'сажать цветы'],
  ['注', 'Лить, вливать или обращать внимание. В 注意 — «обращать внимание», 关注 — «следить, уделять внимание».', '注意', 'zhu4 yi4', 'обращать внимание'],
  ['总', 'Общий, всё или всегда. В 总是 — «всегда», в 总共 — «всего, в сумме».', '总是', 'zong3 shi4', 'всегда'],
  ['阿', 'Префикс имён и родственных обращений; в 阿姨 — «тётя», также вежливое обращение к женщине.', '阿姨', 'a1 yi2', 'тётя'],
  ['矮', 'Низкий (о росте человека или предмета). Обычно сказуемое с 很.', '很矮', 'hen3 ai3', 'очень низкий'],
  ['冰', 'Лёд; холодный как лёд. В 冰箱 — «холодильник», в 冰水 — «ледяная вода».', '冰箱', 'bing1 xiang1', 'холодильник'],
  ['迟', 'Поздний, опаздывать. В 迟到 — «опоздать», в 推迟 — «откладывать».', '迟到', 'chi2 dao4', 'опоздать'],
  ['担', 'Нести на плече или брать на себя. В 担心 — «беспокоиться», в 负担 — «нагрузка».', '担心', 'dan1 xin1', 'беспокоиться'],
  ['锻', 'Ковать, закалять. В современном языке чаще всего в 锻炼 — «тренироваться».', '锻炼', 'duan4 lian4', 'тренироваться'],
  ['耳', 'Ухо; в разговоре обычно 耳朵. В 耳机 — «наушники».', '耳朵', 'er3 duo5', 'уши'],
  ['附', 'Прилагать, присоединять. В 附近 — «поблизости», в 附件 — «вложение».', '附近', 'fu4 jin4', 'поблизости'],
  ['瓜', 'Тыква, дыня или огурец; общее название тыквенных. В 西瓜 — «арбуз», 南瓜 — «тыква».', '西瓜', 'xi1 gua1', 'арбуз'],
  ['乎', 'Книжная частица вопроса; чаще всего встречается в 几乎 «почти» и 在乎 «дорожить».', '几乎', 'ji1 hu1', 'почти'],
  ['激', 'Возбуждать, усиливать. В 激动 — «взволнованный», в 激烈 — «ожесточённый».', '激动', 'ji1 dong4', 'взволнованный'],
  ['季', 'Сезон, время года; также квартал. 季节 — сезон, 春季 — весенний сезон.', '季节', 'ji4 jie2', 'сезон'],
  ['居', 'Жить, проживать или занимать место. В 邻居 — «сосед», в 居住 — «проживать».', '邻居', 'lin2 ju1', 'сосед'],
  ['矿', 'Рудник, шахта или минерал. В 矿山 — «рудник», в 矿泉水 — «минеральная вода».', '矿山', 'kuang4 shan1', 'рудник, шахта'],
  ['炼', 'Плавить, закалять, тренировать. В 锻炼 — «тренироваться», в 炼油 — «перерабатывать нефть».', '锻炼', 'duan4 lian4', 'тренироваться'],
  ['聊', 'Болтать, беседовать. 聊天 — «болтать, общаться», 无聊 — «скучный».', '聊天', 'liao2 tian1', 'болтать, общаться'],
  ['料', 'Материал, сырьё или предполагать. В 材料 — «материал», в 饮料 — «напиток».', '材料', 'cai2 liao4', 'материал'],
  ['码', 'Номер, код или счётное слово для вещей. В 号码 — «номер», в 密码 — «пароль».', '号码', 'hao4 ma3', 'номер (телефона и т.п.)'],
  ['盘', 'Тарелка, поднос или извилистый. 盘子 — тарелка; счётное слово для блюд и партий.', '盘子', 'pan2 zi5', 'тарелка'],
  ['趣', 'Интерес, увлечение. В 兴趣 — «интерес», в 有趣 — «интересный».', '兴趣', 'xing4 qu4', 'интерес'],
  ['泉', 'Источник, родник. В 泉水 — «родниковая вода», в 温泉 — «горячий источник».', '泉水', 'quan2 shui3', 'родниковая вода'],
  ['伞', 'Зонт, зонтик. 雨伞 — зонт от дождя; для счёта используется 把.', '雨伞', 'yu3 san3', 'зонт'],
  ['扫', 'Подметать, убирать; также сметать. В 打扫 — «убирать, подметать».', '打扫', 'da3 sao3', 'убирать, подметать'],
  ['烧', 'Жечь, гореть, нагревать. В 发烧 — «температура, жар», в 烧水 — «кипятить воду».', '发烧', 'fa1 shao1', 'температура, жар'],
  ['史', 'История, летопись. В 历史 — «история», в 史书 — «историческая хроника».', '历史', 'li4 shi3', 'история'],
  ['叔', 'Дядя по отцу, младший брат отца. В разговоре 叔叔, также вежливое обращение к мужчине.', '叔叔', 'shu1 shu5', 'дядя (младший брат отца)'],
  ['刷', 'Чистить щёткой, а также сама щётка. В 刷牙 — «чистить зубы», в 牙刷 — «зубная щётка».', '刷牙', 'shua1 ya2', 'чистить зубы'],
  ['梯', 'Лестница, ступени. В 楼梯 — «лестница», в 电梯 — «лифт».', '楼梯', 'lou2 ti1', 'лестница'],
  ['鲜', 'Свежий, яркий или вкусный. В 新鲜 — «свежий», в 海鲜 — «морепродукты».', '新鲜', 'xin1 xian1', 'свежий'],
  ['牙', 'Зуб, клык. В 刷牙 — «чистить зубы», в 牙齿 — «зубы».', '刷牙', 'shua1 ya2', 'чистить зубы'],
  ['姨', 'Тётя (сестра матери); в 阿姨 также вежливое обращение к женщине.', '阿姨', 'a1 yi2', 'тётя'],
  ['遇', 'Встречать, сталкиваться. В 遇到 — «встретить», в 遇到困难 — «столкнуться с трудностью».', '遇到', 'yu4 dao4', 'встретить, наткнуться'],
  ['择', 'Выбирать, отбирать. В 选择 — «выбирать», в 择日 — «выбрать день».', '选择', 'xuan3 ze2', 'выбирать'],
  ['宾', 'Гость, посетитель. В 宾馆 — «гостиница», в 客人 — «гость».', '宾馆', 'bin1 guan3', 'гостиница'],
  ['尝', 'Пробовать на вкус, пытаться. В 尝试 — «пробовать, пытаться».', '尝试', 'chang2 shi4', 'пытаться, пробовать'],
  ['聪', 'Умный, сообразительный. В 聪明 — «умный»; второй слог обычно нейтральный.', '聪明', 'cong1 ming5', 'умный'],
  ['丢', 'Терять, бросать. В 丢钱 — «потерять деньги», в 丢人 — «осрамиться».', '丢钱', 'diu1 qian2', 'потерять деньги'],
  ['朵', 'Цветок или счётное слово для цветов и облаков. 花朵 — «цветок».', '花朵', 'hua1 duo3', 'цветок'],
  ['糕', 'Пирожное, торт, печенье. В 蛋糕 — «торт, пирожное», в 年糕 — «новогодние рисовые лепёшки».', '蛋糕', 'dan4 gao1', 'торт, пирожное'],
  ['邻', 'Сосед, соседний. В 邻居 — «сосед», в 邻居家 — «у соседа».', '邻居', 'lin2 ju1', 'сосед'],
  ['瘦', 'Худой, тощий. Обычно сказуемое с 很: 很瘦 — «очень худой».', '很瘦', 'hen3 shou4', 'очень худой'],
  ['熊', 'Медведь. В 熊猫 — «панда», в 狗熊 — «медведь».', '熊猫', 'xiong2 mao1', 'панда'],
  ['饮', 'Пить, напиток. В 饮料 — «напиток», в 饮食 — «еда и напитки».', '饮料', 'yin3 liao4', 'напиток'],
  ['羽', 'Перо, крыло. В 羽毛 — «перо», в 羽毛球 — «бадминтон».', '羽毛', 'yu3 mao2', 'перо'],
  ['刮', 'Скоблить, скрести; о ветре — дуть. В 刮风 — «дует ветер», в 刮胡子 — «бриться».', '刮风', 'gua1 feng1', 'дует ветер'],
  ['铅', 'Свинец; в 铅笔 — «карандаш», в 铅球 — «ядро для толкания».', '铅笔', 'qian1 bi3', 'карандаш'],
  ['勺', 'Ложка, черпак. 勺子 — ложка; счётное слово 把.', '勺子', 'shao2 zi5', 'ложка'],
  ['凌', 'Лёд; также оскорблять, запугивать. В 凌晨 — «предрассветное время».', '凌晨', 'ling2 chen2', 'предрассветное время'],
  ['妈', 'Мать, мама; в разговорной речи часто 妈妈.', '妈妈', 'ma1 ma5', 'мама'],
  ['他', 'Он; для женщин — 她, для предметов и животных — 它.', '他们', 'ta1 men5', 'они'],
  ['她', 'Она; выбор 她 подчёркивает женский род на письме.', '她的', 'ta1 de5', 'её'],
  ['们', 'Суффикс множественного числа людей: 我们, 你们, 他们.', '我们', 'wo3 men5', 'мы'],
  ['请', 'Просить, приглашать; 请问 — вежливое начало вопроса.', '请问', 'qing3 wen4', 'позвольте спросить'],
  ['晴', 'Ясный (о погоде): 晴天 — ясный день.', '晴天', 'qing2 tian1', 'ясный день'],
  ['情', 'Чувство, настроение или обстоятельства; 心情 — настроение.', '心情', 'xin1 qing2', 'настроение'],
  ['花', 'Цветок; также «тратить» и «пёстрый» в переносных словах.', '花园', 'hua1 yuan2', 'сад'],
  ['草', 'Трава; в составе 草地 — луг, лужайка.', '草地', 'cao3 di4', 'луг'],
  ['饭', 'Еда, рис; 吃饭 — есть, 米饭 — варёный рис.', '吃饭', 'chi1 fan4', 'есть'],
  ['远', 'Далёкий; 远方 — далёкий край, даль.', '远方', 'yuan3 fang1', 'далёкий край'],
  ['近', 'Близкий; 附近 — поблизости, рядом.', '附近', 'fu4 jin4', 'поблизости'],
  ['冷', 'Холодный; 冷水 — холодная вода, 冷 бывает о погоде и вещах.', '冷水', 'leng3 shui3', 'холодная вода'],
  ['快', 'Быстрый, скорый; 快乐 — радость, весёлый.', '快乐', 'kuai4 le4', 'радость'],
  ['慢', 'Медленный, неспешный; 慢走 — идти не спеша.', '慢走', 'man4 zou3', 'идти не спеша'],
  ['校', 'Школа, учебное заведение; 学校 — школа.', '学校', 'xue2 xiao4', 'школа'],
  ['话', 'Речь, слова, разговор; 说话 — говорить.', '说话', 'shuo1 hua4', 'говорить'],
  ['语', 'Язык, речь; 汉语 — китайский язык, 语法 — грамматика.', '汉语', 'han4 yu3', 'китайский язык'],
  ['读', 'Читать (вслух), изучать; 读信 — читать письмо.', '读信', 'du2 xin4', 'читать письмо'],
  ['听', 'Слушать, слышать; 听歌 — слушать песни.', '听歌', 'ting1 ge1', 'слушать песни'],
  ['样', 'Вид, образец; 一样 — одинаковый, такой же.', '一样', 'yi2 yang4', 'одинаковый'],
  ['雪', 'Снег; 下雪 — идёт снег, 雪人 — снеговик.', '下雪', 'xia4 xue3', 'идёт снег'],
  ['热', 'Горячий, жаркий; 热水 — горячая вода, 热茶 — горячий чай.', '热水', 're4 shui3', 'горячая вода'],
  ['明', 'Светлый, ясный; 明天 — завтра, 明白 — понимать.', '明天', 'ming2 tian1', 'завтра'],
  ['从', 'От, из; 从前 — прежде, раньше.', '从前', 'cong2 qian2', 'прежде'],
  ['休', 'Отдыхать; 休息 — отдыхать, перерыв.', '休息', 'xiu1 xi5', 'отдыхать'],
  ['看', 'Смотреть, читать; 看书 — читать книгу, 看见 — увидеть.', '看书', 'kan4 shu1', 'читать книгу'],
  ['家', 'Дом, семья; 回家 — возвращаться домой, 家人 — члены семьи.', '回家', 'hui2 jia1', 'возвращаться домой'],
  ['男', 'Мужчина, мужской; 男人 — мужчина.', '男人', 'nan2 ren2', 'мужчина'],
  ['尖', 'Острый кончик; 笔尖 — кончик пера.', '笔尖', 'bi3 jian1', 'кончик пера'],
  ['日', 'Солнце, день; 生日 — день рождения, 日记 — дневник.', '生日', 'sheng1 ri4', 'день рождения'],
  ['火', 'Огонь; 火车 — поезд, 火山 — вулкан.', '火车', 'huo3 che1', 'поезд'],
  ['山', 'Гора; 高山 — высокая гора, 火山 — вулкан.', '高山', 'gao1 shan1', 'высокая гора'],
  ['心', 'Сердце, душа; 心情 — настроение, 小心 — осторожный.', '心情', 'xin1 qing2', 'настроение'],
  ['目', 'Глаз; 目的 — цель, 目标 — цель, ориентир.', '目的', 'mu4 di4', 'цель'],
  ['手', 'Рука; 洗手 — мыть руки, 手表 — наручные часы.', '洗手', 'xi3 shou3', 'мыть руки'],
  ['女', 'Женщина, женский; 女人 — женщина, 女儿 — дочь.', '女人', 'nv3 ren2', 'женщина'],
  ['子', 'Ребёнок, сын; также суффикс слов 孩子, 杯子.', '孩子', 'hai2 zi5', 'ребёнок'],
  ['雨', 'Дождь; 下雨 — идёт дождь, 雨伞 — зонт.', '下雨', 'xia4 yu3', 'идёт дождь'],
  ['上', 'Верх, подниматься; 上午 — до полудня, 上山 — подниматься в горы.', '上午', 'shang4 wu3', 'до полудня'],
  ['下', 'Низ, спускаться; 下午 — после полудня, 下雨 — идти (о дожде).', '下午', 'xia4 wu3', 'после полудня'],
  ['一', 'Один; перед счётным словом меняет тон: 一个, 一起.', '一起', 'yi4 qi3', 'вместе'],
  ['二', 'Два; 第二 — второй, 二十 — двадцать.', '第二', 'di4 er4', 'второй'],
  ['三', 'Три; 三月 — март, 三年 — три года.', '三月', 'san1 yue4', 'март'],
  ['灯', 'Лампа, фонарь; ключ 火 и фонетик 丁.', '灯笼', 'deng1 long5', 'фонарь'],
  ['桥', 'Мост; ключ 木 и фонетик 乔.', '石桥', 'shi2 qiao2', 'каменный мост'],
  ['路', 'Дорога, путь; ключ 足 и фонетик 各.', '走路', 'zou3 lu4', 'идти пешком'],
  ['信', 'Письмо; верить, доверять; 亻 и 言.', '写信', 'xie3 xin4', 'писать письмо'],
  ['你', 'Ты; вежливая форма 您, множественное 你们.', '你好', 'ni3 hao3', 'привет'],
  ['我', 'Я; множественное 我们, притяжательное 我的.', '我们', 'wo3 men5', 'мы'],
  ['门', 'Дверь, ворота; 开门 — открывать дверь, 门口 — вход.', '开门', 'kai1 men2', 'открывать дверь'],
  ['学', 'Учиться, изучать; 学习 — учиться, 学生 — ученик.', '学习', 'xue2 xi2', 'учиться'],
  ['买', 'Покупать; 买书 — покупать книгу, не путать с 卖.', '买书', 'mai3 shu1', 'купить книгу'],
  ['卖', 'Продавать; 卖茶 — продавать чай; в 卖 сверху добавлен 十.', '卖茶', 'mai4 cha2', 'продавать чай'],
  ['吃', 'Есть, кушать; 吃饭 — есть, 好吃 — вкусный.', '吃饭', 'chi1 fan4', 'есть'],
  ['鱼', 'Рыба; 金鱼 — золотая рыбка, 吃鱼 — есть рыбу.', '金鱼', 'jin1 yu2', 'золотая рыбка'],
  ['风', 'Ветер; 大风 — сильный ветер, 刮风 — дует ветер.', '大风', 'da4 feng1', 'сильный ветер'],
  ['高', 'Высокий; 高山 — высокая гора, 高兴 — радостный.', '高山', 'gao1 shan1', 'высокая гора'],
  ['比', 'Сравнивать; в 比字句 сравнивают двух лиц; 比赛 — соревнование.', '比赛', 'bi3 sai4', 'соревнование'],
  ['在', 'Находиться, в; 现在 — сейчас, 在家 — дома.', '现在', 'xian4 zai4', 'сейчас'],
]

const authoredNotes: Record<string, DictionaryNote | undefined> = { ...originalDictionaryNotes }

for (const [glyph, grammar, chinese, pinyin, translation] of usageNotes) {
  const prior = authoredNotes[glyph]
  const example = { chinese, pinyin, translation }
  const previousExamples = prior?.examples ?? []

  authoredNotes[glyph] = {
    ...prior,
    grammar: prior?.grammar ?? grammar,
    examples: previousExamples.some(item => item.chinese === chinese) ? previousExamples : [...previousExamples, example],
  }
}

/** Знаки с индивидуально описанным употреблением или структурой. */
export const curatedDictionaryNotes: Readonly<Record<string, DictionaryNote | undefined>> = authoredNotes

// Добавляем реальные примеры употребления. Структурный разбор остаётся за
// курируемыми заметками и resolveCharacterStructure, чтобы не подменять этимологию.
const noteCatalog: Record<string, DictionaryNote | undefined> = { ...curatedDictionaryNotes }
const examplesByGlyph = new Map<string, DictionaryExample[]>()
const charactersByGlyph = new Map(allCharacters.map(character => [character.char, character]))
const lexemesByForm = new Map(lexicon.map(word => [word.form, word]))

for (const example of [
  ...COLLOCATION_BANK.map(entry => ({ chinese: entry.word, pinyin: entry.pinyin, translation: entry.translation })),
  ...lexicon.filter(word => [...word.form].length > 2).map(word => ({ chinese: word.form, pinyin: word.pinyin, translation: word.gloss.lemma })),
]) {
  for (const glyph of new Set(example.chinese)) {
    const examples = examplesByGlyph.get(glyph) ?? []
    examples.push(example)
    examplesByGlyph.set(glyph, examples)
  }
}

for (const [glyph, examples] of examplesByGlyph) {
  const character = charactersByGlyph.get(glyph)

  if (!character)
    continue

  const prior = curatedDictionaryNotes[glyph]
  const lexeme = lexemesByForm.get(glyph)
  const unique = new Map<string, DictionaryExample>()

  for (const example of [...prior?.examples ?? [], ...examples]) {
    if (!unique.has(example.chinese))
      unique.set(example.chinese, example)
  }

  noteCatalog[glyph] = {
    ...prior,
    grammar: prior?.grammar ?? (lexeme
      ? `Самостоятельное употребление: «${lexeme.gloss.lemma}». В сочетаниях ниже значение уточняется соседними знаками.`
      : 'Изучай чтение и значение этого знака в составе приведённых слов; значение целого не всегда совпадает с буквальным переводом частей.'),
    examples: [...unique.values()].slice(0, 8),
  }
}

export const dictionaryNotes: Readonly<Record<string, DictionaryNote | undefined>> = noteCatalog
