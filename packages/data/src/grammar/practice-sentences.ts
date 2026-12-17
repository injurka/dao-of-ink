import type { SpellFormulaId } from './constructions'

export interface PracticeSentence {
  formulaId: SpellFormulaId
  chinese: string
  pinyin: string
  translation: string
}

/**
 * Короткие фразы для амулетов. У каждой — собственное чтение и перевод,
 * а не автоматически склеенные словарные значения.
 */
const groups: Partial<Record<SpellFormulaId, string>> = {
  'F-svo': `
我买茶|wo3 mai3 cha2|Я покупаю чай
我喝水|wo3 he1 shui3|Я пью воду
你看书|ni3 kan4 shu1|Ты читаешь книгу
他吃鱼|ta1 chi1 yu2|Он ест рыбу
她买书|ta1 mai3 shu1|Она покупает книгу
你写字|ni3 xie3 zi4|Ты пишешь иероглифы
我卖米|wo3 mai4 mi3|Я продаю рис
他开门|ta1 kai1 men2|Он открывает дверь
她喝茶|ta1 he1 cha2|Она пьёт чай
我爱你|wo3 ai4 ni3|Я люблю тебя
`,
  'F-negation': `
我不喝茶|wo3 bu4 he1 cha2|Я не пью чай
你不买书|ni3 bu4 mai3 shu1|Ты не покупаешь книгу
他不吃鱼|ta1 bu4 chi1 yu2|Он не ест рыбу
她不喝酒|ta1 bu4 he1 jiu3|Она не пьёт алкоголь
我没买茶|wo3 mei2 mai3 cha2|Я не купил чай
他没去|ta1 mei2 qu4|Он не пошёл
你不忙|ni3 bu4 mang2|Ты не занят
我不累|wo3 bu4 lei4|Я не устал
`,
  'F-time': `
今天我看书|jin1 tian1 wo3 kan4 shu1|Сегодня я читаю книгу
明天你买茶|ming2 tian1 ni3 mai3 cha2|Завтра ты купишь чай
昨天他喝茶|zuo2 tian1 ta1 he1 cha2|Вчера он пил чай
晚上我看书|wan3 shang5 wo3 kan4 shu1|Вечером я читаю книгу
早上她喝水|zao3 shang5 ta1 he1 shui3|Утром она пьёт воду
现在我去|xian4 zai4 wo3 qu4|Сейчас я иду
每天我喝茶|mei3 tian1 wo3 he1 cha2|Каждый день я пью чай
下午他来|xia4 wu3 ta1 lai2|После обеда он придёт
`,
  'F-copula': `
你是学生|ni3 shi4 xue2 sheng5|Ты ученик
他是老师|ta1 shi4 lao3 shi1|Он учитель
她是医生|ta1 shi4 yi1 sheng1|Она врач
我是画家|wo3 shi4 hua4 jia1|Я художник
他是工人|ta1 shi4 gong1 ren2|Он рабочий
她是厨师|ta1 shi4 chu2 shi1|Она повар
我是农民|wo3 shi4 nong2 min2|Я крестьянин
这是笔|zhe4 shi4 bi3|Это кисть
`,
  'F-have': `
我有茶|wo3 you3 cha2|У меня есть чай
你有书|ni3 you3 shu1|У тебя есть книга
他有钱|ta1 you3 qian2|У него есть деньги
她有猫|ta1 you3 mao1|У неё есть кошка
我有朋友|wo3 you3 peng2 you5|У меня есть друзья
你有哥哥|ni3 you3 ge1 ge5|У тебя есть старший брат
他有杯子|ta1 you3 bei1 zi5|У него есть чашка
她有毛笔|ta1 you3 mao2 bi3|У неё есть кисть для письма
`,
  'F-measure': `
一杯茶|yi4 bei1 cha2|Чашка чая
两杯水|liang3 bei1 shui3|Два стакана воды
三本书|san1 ben3 shu1|Три книги
一个人|yi2 ge5 ren2|Один человек
两个朋友|liang3 ge5 peng2 you5|Два друга
三个苹果|san1 ge5 ping2 guo3|Три яблока
一本小说|yi4 ben3 xiao3 shuo1|Один роман
一杯牛奶|yi4 bei1 niu2 nai3|Стакан молока
`,
  'F-completed': `
我买了茶|wo3 mai3 le5 cha2|Я купил чай
你喝了水|ni3 he1 le5 shui3|Ты выпил воду
他吃了饭|ta1 chi1 le5 fan4|Он поел
她买了书|ta1 mai3 le5 shu1|Она купила книгу
我读了报纸|wo3 du2 le5 bao4 zhi3|Я прочитал газету
他喝了咖啡|ta1 he1 le5 ka1 fei1|Он выпил кофе
她买了苹果|ta1 mai3 le5 ping2 guo3|Она купила яблоки
我吃了饺子|wo3 chi1 le5 jiao3 zi5|Я съел пельмени
`,
  'F-wh-question': `
你喝什么|ni3 he1 shen2 me5|Что ты пьёшь?
他吃什么|ta1 chi1 shen2 me5|Что он ест?
她看什么|ta1 kan4 shen2 me5|Что она смотрит?
你写什么|ni3 xie3 shen2 me5|Что ты пишешь?
他买什么|ta1 mai3 shen2 me5|Что он покупает?
你读什么|ni3 du2 shen2 me5|Что ты читаешь?
老师买什么|lao3 shi1 mai3 shen2 me5|Что покупает учитель?
妈妈做什么|ma1 ma5 zuo4 shen2 me5|Что делает мама?
`,
  'F-question': `
你喝水吗|ni3 he1 shui3 ma5|Ты пьёшь воду?
他买书吗|ta1 mai3 shu1 ma5|Он покупает книгу?
她喝茶吗|ta1 he1 cha2 ma5|Она пьёт чай?
你吃鱼吗|ni3 chi1 yu2 ma5|Ты ешь рыбу?
他看书吗|ta1 kan4 shu1 ma5|Он читает книгу?
你买茶吗|ni3 mai3 cha2 ma5|Ты покупаешь чай?
她吃饭吗|ta1 chi1 fan4 ma5|Она ест?
你写字吗|ni3 xie3 zi4 ma5|Ты пишешь иероглифы?
`,
  'F-possession': `
你的茶|ni3 de5 cha2|Твой чай
他的水|ta1 de5 shui3|Его вода
她的书|ta1 de5 shu1|Её книга
我的门|wo3 de5 men2|Моя дверь
你的笔|ni3 de5 bi3|Твоя кисть
他的船|ta1 de5 chuan2|Его лодка
我的家|wo3 de5 jia1|Мой дом
她的猫|ta1 de5 mao1|Её кошка
`,
  'F-degree': `
水很冷|shui3 hen3 leng3|Вода холодная
茶很热|cha2 hen3 re4|Чай горячий
风很大|feng1 hen3 da4|Ветер сильный
山很高|shan1 hen3 gao1|Гора высокая
门很高|men2 hen3 gao1|Дверь высокая
书很新|shu1 hen3 xin1|Книга новая
糖很甜|tang2 hen3 tian2|Сахар сладкий
门很小|men2 hen3 xiao3|Дверь маленькая
`,
  'F-modal': `
我想喝茶|wo3 xiang3 he1 cha2|Я хочу выпить чаю
你要买书|ni3 yao4 mai3 shu1|Ты собираешься купить книгу
他想吃鱼|ta1 xiang3 chi1 yu2|Он хочет поесть рыбы
她要喝水|ta1 yao4 he1 shui3|Она хочет выпить воды
我想看书|wo3 xiang3 kan4 shu1|Я хочу почитать книгу
你要写字|ni3 yao4 xie3 zi4|Ты собираешься писать иероглифы
他会写字|ta1 hui4 xie3 zi4|Он умеет писать иероглифы
她能看书|ta1 neng2 kan4 shu1|Она может читать книгу
`,
  'F-progressive': `
我在喝茶|wo3 zai4 he1 cha2|Я сейчас пью чай
你在看书|ni3 zai4 kan4 shu1|Ты сейчас читаешь книгу
他在吃饭|ta1 zai4 chi1 fan4|Он сейчас ест
她在喝水|ta1 zai4 he1 shui3|Она сейчас пьёт воду
我在写字|wo3 zai4 xie3 zi4|Я сейчас пишу иероглифы
你在买书|ni3 zai4 mai3 shu1|Ты сейчас покупаешь книгу
他在卖鱼|ta1 zai4 mai4 yu2|Он сейчас продаёт рыбу
她在读书|ta1 zai4 du2 shu1|Она сейчас читает книгу
`,
  'F-comparison': `
我比你高|wo3 bi3 ni3 gao1|Я выше тебя
你比他高|ni3 bi3 ta1 gao1|Ты выше него
她比我高|ta1 bi3 wo3 gao1|Она выше меня
他比我忙|ta1 bi3 wo3 mang2|Он занят больше, чем я
我比她胖|wo3 bi3 ta1 pang4|Я полнее неё
你比我瘦|ni3 bi3 wo3 shou4|Ты стройнее меня
他比你快|ta1 bi3 ni3 kuai4|Он быстрее тебя
她比他小|ta1 bi3 ta1 xiao3|Она младше него
`,
  'F-cause': `
因为下雪所以我不去|yin1 wei4 xia4 xue3 suo3 yi3 wo3 bu2 qu4|Из-за снегопада я не пойду
因为下雨所以他不来|yin1 wei4 xia4 yu3 suo3 yi3 ta1 bu4 lai2|Из-за дождя он не придёт
因为下雪所以她不走|yin1 wei4 xia4 xue3 suo3 yi3 ta1 bu4 zou3|Из-за снегопада она не уйдёт
因为冷所以我不去|yin1 wei4 leng3 suo3 yi3 wo3 bu2 qu4|Из-за холода я не пойду
因为下雨所以你不去|yin1 wei4 xia4 yu3 suo3 yi3 ni3 bu2 qu4|Из-за дождя ты не пойдёшь
因为下雪所以他不来|yin1 wei4 xia4 xue3 suo3 yi3 ta1 bu4 lai2|Из-за снегопада он не придёт
因为冷所以她不来|yin1 wei4 leng3 suo3 yi3 ta1 bu4 lai2|Из-за холода она не придёт
因为下雨所以我不走|yin1 wei4 xia4 yu3 suo3 yi3 wo3 bu4 zou3|Из-за дождя я не уйду
`,
  'F-concession': `
虽然下雪但我还去|sui1 ran2 xia4 xue3 dan4 wo3 hai2 qu4|Хотя идёт снег, я всё равно пойду
虽然下雨但他还来|sui1 ran2 xia4 yu3 dan4 ta1 hai2 lai2|Хотя идёт дождь, он всё равно придёт
虽然冷但她还去|sui1 ran2 leng3 dan4 ta1 hai2 qu4|Хотя холодно, она всё равно пойдёт
虽然下雪但她还去|sui1 ran2 xia4 xue3 dan4 ta1 hai2 qu4|Хотя идёт снег, она всё равно пойдёт
虽然下雨但你还走|sui1 ran2 xia4 yu3 dan4 ni3 hai2 zou3|Хотя идёт дождь, ты всё равно уйдёшь
虽然冷但我还来|sui1 ran2 leng3 dan4 wo3 hai2 lai2|Хотя холодно, я всё равно приду
虽然下雨但她还来|sui1 ran2 xia4 yu3 dan4 ta1 hai2 lai2|Хотя идёт дождь, она всё равно придёт
虽然下雪但他还走|sui1 ran2 xia4 xue3 dan4 ta1 hai2 zou3|Хотя идёт снег, он всё равно уйдёт
`,
  'F-conditional': `
如果下雪我就不去|ru2 guo3 xia4 xue3 wo3 jiu4 bu2 qu4|Если пойдёт снег, я не пойду
如果下雨他就不来|ru2 guo3 xia4 yu3 ta1 jiu4 bu4 lai2|Если пойдёт дождь, он не придёт
如果下雪她就不走|ru2 guo3 xia4 xue3 ta1 jiu4 bu4 zou3|Если пойдёт снег, она не уйдёт
如果冷我就不去|ru2 guo3 leng3 wo3 jiu4 bu2 qu4|Если будет холодно, я не пойду
如果下雨我就不来|ru2 guo3 xia4 yu3 wo3 jiu4 bu4 lai2|Если пойдёт дождь, я не приду
如果下雪你就不来|ru2 guo3 xia4 xue3 ni3 jiu4 bu4 lai2|Если пойдёт снег, ты не придёшь
如果冷他就不走|ru2 guo3 leng3 ta1 jiu4 bu4 zou3|Если будет холодно, он не уйдёт
如果下雨她就不去|ru2 guo3 xia4 yu3 ta1 jiu4 bu2 qu4|Если пойдёт дождь, она не пойдёт
`,
  'F-svo-long-object': `
我喝绿茶|wo3 he1 lv4 cha2|Я пью зелёный чай
你买苹果|ni3 mai3 ping2 guo3|Ты покупаешь яблоки
他吃饺子|ta1 chi1 jiao3 zi5|Он ест пельмени
她买毛笔|ta1 mai3 mao2 bi3|Она покупает кисть для письма
我读小说|wo3 du2 xiao3 shuo1|Я читаю роман
他喝牛奶|ta1 he1 niu2 nai3|Он пьёт молоко
她买衣服|ta1 mai3 yi1 fu5|Она покупает одежду
你吃面条|ni3 chi1 mian4 tiao2|Ты ешь лапшу
`,
  'F-svo-long-agent': `
妈妈喝茶|ma1 ma5 he1 cha2|Мама пьёт чай
爸爸看书|ba4 ba5 kan4 shu1|Папа читает книгу
学生写字|xue2 sheng5 xie3 zi4|Ученик пишет иероглифы
厨师做饭|chu2 shi1 zuo4 fan4|Повар готовит еду
爷爷喝茶|ye2 ye5 he1 cha2|Дедушка пьёт чай
哥哥买苹果|ge1 ge5 mai3 ping2 guo3|Старший брат покупает яблоки
姐姐看书|jie3 jie5 kan4 shu1|Старшая сестра читает книгу
商人卖米|shang1 ren2 mai4 mi3|Купец продаёт рис
`,
  'F-svo-long-verb': `
我喜欢茶|wo3 xi3 huan5 cha2|Я люблю чай
他喜欢音乐|ta1 xi3 huan5 yin1 yue4|Он любит музыку
她喜欢花|ta1 xi3 huan5 hua1|Она любит цветы
老师检查作业|lao3 shi1 jian3 cha2 zuo4 ye4|Учитель проверяет задания
我检查答案|wo3 jian3 cha2 da2 an4|Я проверяю ответы
他寻找钥匙|ta1 xun2 zhao3 yao4 shi5|Он ищет ключи
她整理书包|ta1 zheng3 li3 shu1 bao1|Она приводит в порядок портфель
我完成作业|wo3 wan2 cheng2 zuo4 ye4|Я выполняю домашнее задание
`,
  'F-intransitive': `
我学习|wo3 xue2 xi2|Я учусь
他工作|ta1 gong1 zuo4|Он работает
她唱歌|ta1 chang4 ge1|Она поёт
你休息|ni3 xiu1 xi5|Ты отдыхаешь
妈妈回家|ma1 ma5 hui2 jia1|Мама возвращается домой
我睡觉|wo3 shui4 jiao4|Я сплю
他游泳|ta1 you2 yong3|Он плавает
她跳舞|ta1 tiao4 wu3|Она танцует
`,
  'F-location': `
我在学校|wo3 zai4 xue2 xiao4|Я в школе
他在家|ta1 zai4 jia1|Он дома
她在书店|ta1 zai4 shu1 dian4|Она в книжной лавке
你在公园|ni3 zai4 gong1 yuan2|Ты в парке
老师在教室|lao3 shi1 zai4 jiao4 shi4|Учитель в классе
妈妈在厨房|ma1 ma5 zai4 chu2 fang2|Мама на кухне
我在市场|wo3 zai4 shi4 chang3|Я на рынке
他在码头|ta1 zai4 ma3 tou2|Он на пристани
`,
  'F-destination': `
我去学校|wo3 qu4 xue2 xiao4|Я иду в школу
他去市场|ta1 qu4 shi4 chang3|Он идёт на рынок
她去公园|ta1 qu4 gong1 yuan2|Она идёт в парк
你去茶馆|ni3 qu4 cha2 guan3|Ты идёшь в чайную
老师去教室|lao3 shi1 qu4 jiao4 shi4|Учитель идёт в класс
我去医院|wo3 qu4 yi1 yuan4|Я иду в больницу
他去码头|ta1 qu4 ma3 tou2|Он идёт на пристань
她去书店|ta1 qu4 shu1 dian4|Она идёт в книжную лавку
`,
  'F-existential': `
书店有书|shu1 dian4 you3 shu1|В книжной лавке есть книги
厨房有碗|chu2 fang2 you3 wan3|На кухне есть миски
市场有苹果|shi4 chang3 you3 ping2 guo3|На рынке есть яблоки
教室有桌子|jiao4 shi4 you3 zhuo1 zi5|В классе есть столы
花园有树|hua1 yuan2 you3 shu4|В саду есть деревья
茶馆有茶|cha2 guan3 you3 cha2|В чайной есть чай
房间有灯|fang2 jian1 you3 deng1|В комнате есть лампа
公园有花|gong1 yuan2 you3 hua1|В парке есть цветы
`,
  'F-no-have': `
你没有书|ni3 mei2 you3 shu1|У тебя нет книги
他没有茶|ta1 mei2 you3 cha2|У него нет чая
她没有帽子|ta1 mei2 you3 mao4 zi5|У неё нет шапки
我没有水|wo3 mei2 you3 shui3|У меня нет воды
他没有钱包|ta1 mei2 you3 qian2 bao1|У него нет кошелька
她没有雨伞|ta1 mei2 you3 yu3 san3|У неё нет зонта
你没有毛笔|ni3 mei2 you3 mao2 bi3|У тебя нет кисти
我没有杯子|wo3 mei2 you3 bei1 zi5|У меня нет чашки
`,
  'F-frequency': `
我常常看书|wo3 chang2 chang2 kan4 shu1|Я часто читаю книги
他经常喝茶|ta1 jing1 chang2 he1 cha2|Он часто пьёт чай
她经常吃苹果|ta1 jing1 chang2 chi1 ping2 guo3|Она часто ест яблоки
你总是买书|ni3 zong3 shi4 mai3 shu1|Ты всегда покупаешь книги
妈妈常常喝水|ma1 ma5 chang2 chang2 he1 shui3|Мама часто пьёт воду
我经常读小说|wo3 jing1 chang2 du2 xiao3 shuo1|Я часто читаю романы
他总是喝咖啡|ta1 zong3 shi4 he1 ka1 fei1|Он всегда пьёт кофе
她常常听音乐|ta1 chang2 chang2 ting1 yin1 yue4|Она часто слушает музыку
`,
  'F-experience': `
我喝过红茶|wo3 he1 guo5 hong2 cha2|Я пробовал чёрный чай
他吃过面条|ta1 chi1 guo5 mian4 tiao2|Он пробовал лапшу
她看过电影|ta1 kan4 guo5 dian4 ying3|Она смотрела фильм
你喝过豆浆|ni3 he1 guo5 dou4 jiang1|Ты пробовал соевое молоко
我读过小说|wo3 du2 guo5 xiao3 shuo1|Я читал романы
他吃过月饼|ta1 chi1 guo5 yue4 bing3|Он пробовал лунные пряники
她买过毛笔|ta1 mai3 guo5 mao2 bi3|Она покупала кисть для письма
我喝过果汁|wo3 he1 guo5 guo3 zhi1|Я пробовал фруктовый сок
`,
  'F-never-experience': `
我没喝过红茶|wo3 mei2 he1 guo5 hong2 cha2|Я никогда не пробовал чёрный чай
他没吃过月饼|ta1 mei2 chi1 guo5 yue4 bing3|Он никогда не пробовал лунные пряники
她没看过电影|ta1 mei2 kan4 guo5 dian4 ying3|Она не смотрела фильмов
你没喝过豆浆|ni3 mei2 he1 guo5 dou4 jiang1|Ты не пробовал соевое молоко
我没读过小说|wo3 mei2 du2 guo5 xiao3 shuo1|Я никогда не читал романов
他没吃过饺子|ta1 mei2 chi1 guo5 jiao3 zi5|Он не пробовал пельмени
她没买过毛笔|ta1 mei2 mai3 guo5 mao2 bi3|Она никогда не покупала кисть
我没喝过咖啡|wo3 mei2 he1 guo5 ka1 fei1|Я никогда не пробовал кофе
`,
  'F-long-question': `
你喝绿茶吗|ni3 he1 lv4 cha2 ma5|Ты пьёшь зелёный чай?
他吃饺子吗|ta1 chi1 jiao3 zi5 ma5|Он ест пельмени?
她买苹果吗|ta1 mai3 ping2 guo3 ma5|Она покупает яблоки?
你看电影吗|ni3 kan4 dian4 ying3 ma5|Ты смотришь фильмы?
你喜欢音乐吗|ni3 xi3 huan5 yin1 yue4 ma5|Ты любишь музыку?
妈妈买衣服吗|ma1 ma5 mai3 yi1 fu5 ma5|Мама покупает одежду?
他读小说吗|ta1 du2 xiao3 shuo1 ma5|Он читает романы?
你喝牛奶吗|ni3 he1 niu2 nai3 ma5|Ты пьёшь молоко?
`,
  'F-modal-intransitive': `
我想睡觉|wo3 xiang3 shui4 jiao4|Я хочу спать
他要回家|ta1 yao4 hui2 jia1|Он собирается домой
她会游泳|ta1 hui4 you2 yong3|Она умеет плавать
你能休息|ni3 neng2 xiu1 xi5|Ты можешь отдохнуть
我想学习|wo3 xiang3 xue2 xi2|Я хочу учиться
他要出发|ta1 yao4 chu1 fa1|Он собирается отправиться
她会唱歌|ta1 hui4 chang4 ge1|Она умеет петь
我想散步|wo3 xiang3 san4 bu4|Я хочу прогуляться
`,
  'F-long-degree': `
房子很大|fang2 zi5 hen3 da4|Дом большой
天气很冷|tian1 qi4 hen3 leng3|Погода холодная
老师很忙|lao3 shi1 hen3 mang2|Учитель занят
茶水很热|cha2 shui3 hen3 re4|Чай горячий
苹果很甜|ping2 guo3 hen3 tian2|Яблоко сладкое
茶杯很小|cha2 bei1 hen3 xiao3|Чашка маленькая
花朵很美|hua1 duo3 hen3 mei3|Цветы красивые
山谷很深|shan1 gu3 hen3 shen1|Долина глубокая
`,
  'F-long-possession': `
你的毛笔|ni3 de5 mao2 bi3|Твоя кисть для письма
他的茶杯|ta1 de5 cha2 bei1|Его чашка
她的帽子|ta1 de5 mao4 zi5|Её шапка
我的铅笔|wo3 de5 qian1 bi3|Мой карандаш
你的雨伞|ni3 de5 yu3 san3|Твой зонт
他的桌子|ta1 de5 zhuo1 zi5|Его стол
她的衣服|ta1 de5 yi1 fu5|Её одежда
我的书包|wo3 de5 shu1 bao1|Мой портфель
`,
  'F-already-completed': `
他已经回家了|ta1 yi3 jing1 hui2 jia1 le5|Он уже вернулся домой
她已经睡觉了|ta1 yi3 jing1 shui4 jiao4 le5|Она уже легла спать
我已经吃饭了|wo3 yi3 jing1 chi1 fan4 le5|Я уже поел
你已经起床了|ni3 yi3 jing1 qi3 chuang2 le5|Ты уже встал
他已经走了|ta1 yi3 jing1 zou3 le5|Он уже ушёл
妈妈已经回家了|ma1 ma5 yi3 jing1 hui2 jia1 le5|Мама уже вернулась домой
他已经出发了|ta1 yi3 jing1 chu1 fa1 le5|Он уже отправился
她已经来了|ta1 yi3 jing1 lai2 le5|Она уже пришла
`,
  'F-ba': `
我把书看了|wo3 ba3 shu1 kan4 le5|Я прочитал книгу
他把水喝了|ta1 ba3 shui3 he1 le5|Он выпил воду
她把饭吃了|ta1 ba3 fan4 chi1 le5|Она поела
我把门开了|wo3 ba3 men2 kai1 le5|Я открыл дверь
他把鱼吃了|ta1 ba3 yu2 chi1 le5|Он съел рыбу
我把书卖了|wo3 ba3 shu1 mai4 le5|Я продал книгу
她把茶喝了|ta1 ba3 cha2 he1 le5|Она выпила чай
我把鱼吃了|wo3 ba3 yu2 chi1 le5|Я съел рыбу
`,
  'F-bei': `
茶被我喝了|cha2 bei4 wo3 he1 le5|Чай выпил я
水被她喝了|shui3 bei4 ta1 he1 le5|Воду выпила она
饭被他吃了|fan4 bei4 ta1 chi1 le5|Еду съел он
书被我看了|shu1 bei4 wo3 kan4 le5|Книгу прочитал я
鱼被她吃了|yu2 bei4 ta1 chi1 le5|Рыбу съела она
门被我开了|men2 bei4 wo3 kai1 le5|Дверь открыл я
茶被她喝了|cha2 bei4 ta1 he1 le5|Чай выпила она
书被他看了|shu1 bei4 ta1 kan4 le5|Книгу прочитал он
`,
  'F-manner-de': `
她说得很好|ta1 shuo1 de5 hen3 hao3|Она говорит очень хорошо
他跑得很快|ta1 pao3 de5 hen3 kuai4|Он бегает очень быстро
她吃得很慢|ta1 chi1 de5 hen3 man4|Она ест очень медленно
你看得很快|ni3 kan4 de5 hen3 kuai4|Ты читаешь очень быстро
他写得很慢|ta1 xie3 de5 hen3 man4|Он пишет очень медленно
我喝得很快|wo3 he1 de5 hen3 kuai4|Я пью очень быстро
她写得很快|ta1 xie3 de5 hen3 kuai4|Она пишет очень быстро
他喝得很慢|ta1 he1 de5 hen3 man4|Он пьёт очень медленно
`,
  'F-resultative': `
我喝完茶|wo3 he1 wan2 cha2|Я выпил чай
他吃完鱼|ta1 chi1 wan2 yu2|Он съел рыбу
她读完书|ta1 du2 wan2 shu1|Она прочитала книгу
我写完书|wo3 xie3 wan2 shu1|Я написал книгу
他做完饭|ta1 zuo4 wan2 fan4|Он приготовил еду
她喝完水|ta1 he1 wan2 shui3|Она выпила воду
我吃完饺子|wo3 chi1 wan2 jiao3 zi5|Я съел пельмени
我读完书|wo3 du2 wan2 shu1|Я прочитал книгу
`,
  'F-yueyue': `
天气越来越热|tian1 qi4 yue4 lai2 yue4 re4|Погода становится всё жарче
茶越来越热|cha2 yue4 lai2 yue4 re4|Чай становится всё горячее
茶越来越冷|cha2 yue4 lai2 yue4 leng3|Чай становится всё холоднее
房子越来越大|fang2 zi5 yue4 lai2 yue4 da4|Дом становится всё больше
苹果越来越甜|ping2 guo3 yue4 lai2 yue4 tian2|Яблоко становится всё слаще
他越来越好|ta1 yue4 lai2 yue4 hao3|Он становится всё лучше
花朵越来越美|hua1 duo3 yue4 lai2 yue4 mei3|Цветы становятся всё красивее
水越来越冷|shui3 yue4 lai2 yue4 leng3|Вода становится всё холоднее
`,
  'F-from-to': `
从书店到市场|cong2 shu1 dian4 dao4 shi4 chang3|От книжного магазина до рынка
从公园到学校|cong2 gong1 yuan2 dao4 xue2 xiao4|От парка до школы
从学校到医院|cong2 xue2 xiao4 dao4 yi1 yuan4|От школы до больницы
从茶馆到书店|cong2 cha2 guan3 dao4 shu1 dian4|От чайной до книжного магазина
从医院到公园|cong2 yi1 yuan4 dao4 gong1 yuan2|От больницы до парка
从公园到市场|cong2 gong1 yuan2 dao4 shi4 chang3|От парка до рынка
从学校到公园|cong2 xue2 xiao4 dao4 gong1 yuan2|От школы до парка
从医院到市场|cong2 yi1 yuan4 dao4 shi4 chang3|От больницы до рынка
`,
  'F-interest': `
你对音乐感兴趣|ni3 dui4 yin1 yue4 gan3 xing4 qu4|Тебя интересует музыка
他对中文感兴趣|ta1 dui4 zhong1 wen2 gan3 xing4 qu4|Его интересует китайский язык
她对文化感兴趣|ta1 dui4 wen2 hua4 gan3 xing4 qu4|Её интересует культура
我对历史感兴趣|wo3 dui4 li4 shi3 gan3 xing4 qu4|Меня интересует история
你对电影感兴趣|ni3 dui4 dian4 ying3 gan3 xing4 qu4|Тебя интересует кино
他对书法感兴趣|ta1 dui4 shu1 fa3 gan3 xing4 qu4|Его интересует каллиграфия
我对书感兴趣|wo3 dui4 shu1 gan3 xing4 qu4|Меня интересует книга
他对音乐感兴趣|ta1 dui4 yin1 yue4 gan3 xing4 qu4|Его интересует музыка
`,
  'F-xianzai': `
你先买书再读书|ni3 xian1 mai3 shu1 zai4 du2 shu1|Ты сначала покупаешь книгу, затем читаешь её
他先喝水再吃鱼|ta1 xian1 he1 shui3 zai4 chi1 yu2|Он сначала пьёт воду, затем ест рыбу
她先看书再喝茶|ta1 xian1 kan4 shu1 zai4 he1 cha2|Она сначала читает книгу, затем пьёт чай
他先卖米再买茶|ta1 xian1 mai4 mi3 zai4 mai3 cha2|Он сначала продаёт рис, затем покупает чай
你先买茶再喝茶|ni3 xian1 mai3 cha2 zai4 he1 cha2|Ты сначала покупаешь чай, затем пьёшь его
她先吃鱼再喝水|ta1 xian1 chi1 yu2 zai4 he1 shui3|Она сначала ест рыбу, затем пьёт воду
我先买书再读书|wo3 xian1 mai3 shu1 zai4 du2 shu1|Я сначала покупаю книгу, затем читаю её
他先吃饭再喝茶|ta1 xian1 chi1 fan4 zai4 he1 cha2|Он сначала ест, затем пьёт чай
`,
  'F-yibian': `
他一边看书一边喝茶|ta1 yi4 bian1 kan4 shu1 yi4 bian1 he1 cha2|Он читает книгу и одновременно пьёт чай
她一边吃鱼一边看书|ta1 yi4 bian1 chi1 yu2 yi4 bian1 kan4 shu1|Она ест рыбу и одновременно читает книгу
你一边喝水一边看书|ni3 yi4 bian1 he1 shui3 yi4 bian1 kan4 shu1|Ты пьёшь воду и одновременно читаешь книгу
我一边吃鱼一边喝茶|wo3 yi4 bian1 chi1 yu2 yi4 bian1 he1 cha2|Я ем рыбу и одновременно пью чай
她一边看书一边喝水|ta1 yi4 bian1 kan4 shu1 yi4 bian1 he1 shui3|Она читает книгу и одновременно пьёт воду
你一边喝茶一边吃鱼|ni3 yi4 bian1 he1 cha2 yi4 bian1 chi1 yu2|Ты пьёшь чай и одновременно ешь рыбу
他一边喝水一边吃鱼|ta1 yi4 bian1 he1 shui3 yi4 bian1 chi1 yu2|Он пьёт воду и одновременно ест рыбу
我一边看书一边喝茶|wo3 yi4 bian1 kan4 shu1 yi4 bian1 he1 cha2|Я читаю книгу и одновременно пью чай
`,
  'F-chule': `
除了水以外我还喝茶|chu2 le5 shui3 yi3 wai4 wo3 hai2 he1 cha2|Помимо воды, я ещё пью чай
除了书以外我还买米|chu2 le5 shu1 yi3 wai4 wo3 hai2 mai3 mi3|Помимо книги, я ещё покупаю рис
除了鱼以外我还吃肉|chu2 le5 yu2 yi3 wai4 wo3 hai2 chi1 rou4|Помимо рыбы, я ещё ем мясо
除了米以外我还吃鱼|chu2 le5 mi3 yi3 wai4 wo3 hai2 chi1 yu2|Помимо риса, я ещё ем рыбу
除了饭以外他还喝茶|chu2 le5 fan4 yi3 wai4 ta1 hai2 he1 cha2|Помимо еды, он ещё пьёт чай
除了书以外他还卖米|chu2 le5 shu1 yi3 wai4 ta1 hai2 mai4 mi3|Помимо книги, он ещё продаёт рис
除了水以外她还买茶|chu2 le5 shui3 yi3 wai4 ta1 hai2 mai3 cha2|Помимо воды, она ещё покупает чай
除了茶以外我还喝水|chu2 le5 cha2 yi3 wai4 wo3 hai2 he1 shui3|Помимо чая, я ещё пью воду
`,
  'F-again': `
你再买书|ni3 zai4 mai3 shu1|Ты снова покупаешь книгу
他再看书|ta1 zai4 kan4 shu1|Он снова читает книгу
她再喝水|ta1 zai4 he1 shui3|Она снова пьёт воду
我再吃鱼|wo3 zai4 chi1 yu2|Я снова ем рыбу
你再写书|ni3 zai4 xie3 shu1|Ты снова пишешь книгу
他再买米|ta1 zai4 mai3 mi3|Он снова покупает рис
她再买茶|ta1 zai4 mai3 cha2|Она снова покупает чай
我再喝茶|wo3 zai4 he1 cha2|Я снова пью чай
`,
  'F-again-past': `
我又买书了|wo3 you4 mai3 shu1 le5|Я снова купил книгу
她又喝水了|ta1 you4 he1 shui3 le5|Она снова выпила воду
他又看书了|ta1 you4 kan4 shu1 le5|Он снова прочитал книгу
你又买茶了|ni3 you4 mai3 cha2 le5|Ты снова купил чай
我又吃鱼了|wo3 you4 chi1 yu2 le5|Я снова съел рыбу
她又写书了|ta1 you4 xie3 shu1 le5|Она снова написала книгу
他又卖米了|ta1 you4 mai4 mi3 le5|Он снова продал рис
我又喝茶了|wo3 you4 he1 cha2 le5|Я снова выпил чай
`,
  'F-budan': `
我不但买书而且看书|wo3 bu2 dan4 mai3 shu1 er2 qie3 kan4 shu1|Я не только покупаю книгу, но и читаю её
她不但喝水而且喝茶|ta1 bu2 dan4 he1 shui3 er2 qie3 he1 cha2|Она не только пьёт воду, но и пьёт чай
你不但吃鱼而且吃肉|ni3 bu2 dan4 chi1 yu2 er2 qie3 chi1 rou4|Ты не только ешь рыбу, но и ешь мясо
他不但喝茶而且吃鱼|ta1 bu2 dan4 he1 cha2 er2 qie3 chi1 yu2|Он не только пьёт чай, но и ест рыбу
她不但看书而且写字|ta1 bu2 dan4 kan4 shu1 er2 qie3 xie3 zi4|Она не только читает книгу, но и пишет иероглифы
我不但买茶而且卖茶|wo3 bu2 dan4 mai3 cha2 er2 qie3 mai4 cha2|Я не только покупаю чай, но и продаю чай
你不但买书而且卖书|ni3 bu2 dan4 mai3 shu1 er2 qie3 mai4 shu1|Ты не только покупаешь книгу, но и продаёшь книгу
他不但买书而且卖书|ta1 bu2 dan4 mai3 shu1 er2 qie3 mai4 shu1|Он не только покупает книгу, но и продаёт книгу
`,
}

export const practiceSentences: readonly PracticeSentence[] = Object.entries(groups).flatMap(([formulaId, lines]) =>
  lines.trim().split('\n').map((line) => {
    const [chinese, pinyin, translation] = line.split('|')

    if (!chinese || !pinyin || !translation)
      throw new Error(`Invalid practice sentence: ${line}`)

    return { formulaId: formulaId as SpellFormulaId, chinese, pinyin, translation }
  }))
