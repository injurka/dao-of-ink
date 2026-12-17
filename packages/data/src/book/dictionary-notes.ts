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
const curatedDictionaryNotes: Readonly<Record<string, DictionaryNote | undefined>> = {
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
    grammar: 'В чтении hǎo означает «хороший» или «хорошо». В вопросе 好吗 помогает предложить что-то и спросить, согласен ли собеседник.',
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
      note: 'Слева ключ льда 冫 («холод»), справа фонетик 令 (lìng) близок по звучанию к lěng.',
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
      note: 'Ключ дерева 木 слева (раньше означал деревянные балки/частокол), фонетик 交 (jiāo) справа даёт чтение xiào.',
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
      note: 'Слева ключ речи 讠 («язык, речь»), справа фонетик 吾 (wú) задаёт чтение yǔ.',
      parts: ['讠', '吾'],
      semantic: { glyph: '讠', meaning: 'речь, слова' },
      phonetic: { glyph: '吾', pinyin: 'wu2' },
    },
  },
  读: {
    structure: {
      kind: 'phonosemantic',
      note: 'Слева ключ речи 讠 («читать вслух, произносить»), справа компонент 卖 (mài) — упрощённый фонетик.',
      parts: ['讠', '卖'],
      semantic: { glyph: '讠', meaning: 'речь, чтение' },
      phonetic: { glyph: '卖', pinyin: 'mai4' },
    },
  },
  听: {
    structure: {
      kind: 'phonosemantic',
      note: 'В упрощённой форме слева 口 «рот/ухо в диалоге», справа 斤 (jīn) служит фонетиком.',
      parts: ['口', '斤'],
      semantic: { glyph: '口', meaning: 'восприятие речи' },
      phonetic: { glyph: '斤', pinyin: 'jin1' },
    },
  },
  样: {
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 木 «дерево» слева (деревянный образец/форма), фонетик 羊 (yáng) справа даёт чтение yàng.',
      parts: ['木', '羊'],
      semantic: { glyph: '木', meaning: 'деревянный образец' },
      phonetic: { glyph: '羊', pinyin: 'yang2' },
    },
  },
  雪: {
    structure: {
      kind: 'phonosemantic',
      note: 'Сверху ключ дождя/непогоды 雨, снизу 彐 (исторически фонетик и образ снежинок, которые можно смести рукой).',
      parts: ['雨', '彐'],
      semantic: { glyph: '雨', meaning: 'дождь, осадки' },
      phonetic: { glyph: '彐', pinyin: 'ji4' },
    },
  },
  热: {
    structure: {
      kind: 'phonosemantic',
      note: 'Снизу четыре точки огня 灬 задают смысл «жар, горячий», сверху 执 (zhí) выступает фонетиком.',
      parts: ['执', '灬'],
      semantic: { glyph: '灬', meaning: 'огонь, жар' },
      phonetic: { glyph: '执', pinyin: 'zhi2' },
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
      note: 'Солнце 日 над шагом/прямизной 疋 (искажённой внизу): «смотреть прямо при свете солнца → правильный, истинный, быть».',
      parts: ['日', '疋'],
    },
    examples: [{ chinese: '这是书', pinyin: 'zhe4 shi4 shu1', translation: 'это книга' }],
  },
  这: {
    grammar: 'Указательное местоимение «это, этот». В паре с 边/里 образует «здесь».',
    structure: {
      kind: 'phonosemantic',
      note: 'Движение 辶 указывает на «ближнее направление», а 文 выступает старым фонетиком.',
      semantic: { glyph: '辶', meaning: 'путь, движение рядом' },
      phonetic: { glyph: '文', pinyin: 'wen2 → zhe4' },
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
      note: 'Слева элемент рядов/войска, справа 巾 «полотнище, знамя наставника».',
      parts: ['巾'],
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
      kind: 'compound-ideograph',
      note: 'Две связки нефритовых пластин рядом — «близкие, равные товарищи».',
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
      kind: 'pictograph',
      note: 'Изображение парных весов с двумя равными чашами — «пара, два».',
    },
    examples: [{ chinese: '两杯茶', pinyin: 'liang3 bei1 cha2', translation: 'две чашки чая' }],
  },
  杯: {
    grammar: 'Существительное «чашка, стакан» и счётное слово для напитков (一杯茶, 两杯水).',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 木 «дерево» (ранние чаши вырезали из дерева) и фонетик 不 (bù → bēi).',
      semantic: { glyph: '木', meaning: 'дерево (материал чаши)' },
      phonetic: { glyph: '不', pinyin: 'bu4 → bei1' },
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
    examples: [{ chinese: '朋友', pinyin: 'yi2 ge5 peng2 you5', translation: 'один друг' }],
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
      note: 'Ключ 亻 «человек» и фонетик 十 (shí → shén); исходно значило «десяток воинов».',
      semantic: { glyph: '亻', meaning: 'человек' },
      phonetic: { glyph: '十', pinyin: 'shi2 → shen2' },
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
      note: 'Ключ 足 «нога, ступня» + фонетик 各 (gè → lù): то, по чему ступает нога.',
      semantic: { glyph: '足', meaning: 'нога, шаг' },
      phonetic: { glyph: '各', pinyin: 'ge4 → lu4' },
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
      note: 'Ключ 亻 «человек» и правая часть 尔 (ěr → nǐ).',
      semantic: { glyph: '亻', meaning: 'человек' },
      phonetic: { glyph: '尔', pinyin: 'er3 → ni3' },
    },
  },
  我: {
    grammar: 'Личное местоимение «я». Во множественном числе — 我们 «мы».',
    structure: {
      kind: 'pictograph',
      note: 'Изображение зубчатого копья — древний знак перешёл в местоимение «я».',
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
      note: 'Ребёнок 子 под крышей — «учение под кровом наставника».',
      parts: ['子'],
    },
  },
  买: {
    grammar: '«Покупать». Остерегайтесь путаницы с 卖 «продавать» (в 卖 сверху добавлен 十 — вынос товара).',
    structure: {
      kind: 'pictograph',
      note: 'Упрощённая сеть над древней раковиной 贝 — «приобретать за деньги».',
    },
  },
  卖: {
    grammar: '«Продавать».',
    structure: {
      kind: 'compound-ideograph',
      note: 'Основа 买 «торговля» с верхним элементом 十/出 — «выносить на продажу».',
      parts: ['十', '买'],
    },
  },
  吃: {
    grammar: '«Есть, кушать» (吃饭, 吃苹果).',
    structure: {
      kind: 'phonosemantic',
      note: 'Ключ 口 «рот» + фонетик 乞 (qǐ → chī).',
      semantic: { glyph: '口', meaning: 'рот, приём пищи' },
      phonetic: { glyph: '乞', pinyin: 'qi3 → chi1' },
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
      kind: 'compound-ideograph',
      note: 'Росток и земля 土 — «укорениться, находиться на месте».',
      parts: ['土'],
    },
  },
}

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
