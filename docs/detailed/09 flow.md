# Архитектура Данных и Игровые Механики "Dao of Ink"

Диаграммы ниже описывают начальные страницы и базовые механики. Полный каталог и правила добавления контента изложены в [документации учебного прогресса](../hsk-progression.md).

## 1. Прогрессия Иероглифов и Направленный Ациклический Граф (DAG Crafting)

```mermaid
graph LR
    %% Стили для разных уровней (Tiers)
    classDef primitive fill:#8B5A2B,stroke:#d4af37,stroke-width:2px,color:#fff;
    classDef t1 fill:#556B2F,stroke:#d4af37,stroke-width:2px,color:#fff;
    classDef t2 fill:#2F4F4F,stroke:#d4af37,stroke-width:2px,color:#fff;
    classDef t3 fill:#4B0082,stroke:#d4af37,stroke-width:2px,color:#fff;

    %% УРОВЕНЬ 0: Базовые Примитивы (Tier 0)
    subgraph Tier0["🟤 Tier 0: Базовые Примитивы"]
        R_mu(["<b>木</b> (R-mu)<br>mu4 • 4 черты<br>Дерево<br>noun"]):::primitive
        R_huo(["<b>火</b> (R-huo)<br>huo3 • 4 черты<br>Огонь<br>noun"]):::primitive
        R_mu_eye(["<b>目</b> (R-mu-eye)<br>mu4 • 5 черт<br>Глаз<br>noun"]):::primitive
        R_xin(["<b>心</b> (R-xin)<br>xin1 • 4 черты<br>Сердце<br>noun"]):::primitive
        R_shi(["<b>士</b> (R-shi)<br>shi4 • 3 черты<br>Воин<br>noun"]):::primitive
        R_kou(["<b>口</b> (R-kou)<br>kou3 • 3 черты<br>Рот<br>noun"]):::primitive
    end

    %% УРОВЕНЬ 1: Простые Композиты (Tier 1)
    subgraph Tier1["🟢 Tier 1: Простые Композиты"]
        C_lin[["<b>林</b> (C-lin)<br>lin2 • 8 черт<br>Лес<br>noun"]]:::t1
        C_xiang[["<b>相</b> (C-xiang)<br>xiang1 • 9 черт<br>Взаимность<br>adj, adv"]]:::t1
        C_ji[["<b>吉</b> (C-ji)<br>ji2 • 6 черт<br>Удача<br>adj, noun"]]:::t1
    end

    %% УРОВЕНЬ 2: Сложные Композиты (Tier 2)
    subgraph Tier2["🔵 Tier 2: Сложные Композиты"]
        C_fen{"<b>焚</b> (C-fen)<br>fen2 • 12 черт<br>Сжигать<br>verb"}:::t2
        C_sen{"<b>森</b> (C-sen)<br>sen1 • 12 черт<br>Чаща<br>noun, adj"}:::t2
        C_xiang_think{"<b>想</b> (C-xiang-think)<br>xiang3 • 13 черт<br>Думать / Желать<br>verb"}:::t2
        C_zhe{"<b>喆</b> (C-zhe)<br>zhe2 • 12 черт<br>Мудрость<br>adj, noun"}:::t2
    end

    %% УРОВЕНЬ 3: Глубокие Концепции (Tier 3)
    subgraph Tier3["🟣 Tier 3: Глубокие Концепции"]
        C_xi{{"<b>囍</b> (C-xi)<br>xi3 • 24 черты<br>Двойное счастье<br>noun, adj"}}:::t3
    end

    %% СВЯЗИ ДЛЯ TIER 1 (База + База = T1)
    R_mu -->|R-mu x2| C_lin
    
    R_mu --> C_xiang
    R_mu_eye --> C_xiang
    
    R_shi --> C_ji
    R_kou --> C_ji

    %% СВЯЗИ ДЛЯ TIER 2 (T1 + База = T2)
    C_lin --> C_fen
    R_huo --> C_fen

    C_lin --> C_sen
    R_mu --> C_sen

    C_xiang --> C_xiang_think
    R_xin --> C_xiang_think

    %% СВЯЗИ ДЛЯ TIER 2 (T1 + T1 = T2)
    C_ji -->|C-ji x2| C_zhe

    %% СВЯЗИ ДЛЯ TIER 3 (T2 + T2 = T3)
    C_zhe -->|C-zhe x2| C_xi
```

### 1.1. Алхимический стол и многоступенчатый DAG-синтез

Домен выполняет прямой и многоступенчатый синтез. Клиент получает результаты и планы рецептов через Web Worker `alchemy-worker.ts`.

1. **Эксперимент.** При нажатии «Соединить» `resolveAlchemySynthesis` проверяет точный рецепт и при необходимости рекурсивно объединяет группы табличек. При успехе игрок видит знак и шаги синтеза.
2. **Сборка.** Для открытого рецепта `planSmartSynthesis` использует готовые промежуточные знаки из запасов. При нехватке планировщик раскладывает промежуточные знаки на компоненты. Клиент показывает исходные таблички и шаги до запуска ритуала.
3. **Резервирование инвентаря.** Таблички в круге резервируются через `inventoryStore.reserve('alchemy', ...)`. При успехе исходные таблички атомарно обмениваются на итоговый знак через `inventoryStore.exchange(ingredients, result.id, 'alchemy')`.

---

## 2. Древо Групп Радикалов (Трактат Дао / `radical-group.json`)

```mermaid
graph LR
    %% Стили для UI-эстетики игры
    classDef rootNode fill:#1a1a1a,stroke:#d4af37,stroke-width:3px,color:#fff,font-size:16px;
    classDef groupNode fill:#3E2723,stroke:#d4af37,stroke-width:1px,color:#FFF8DC,font-size:13px;

    Root(("Трактат Дао<br/>(5 ветвей)")):::rootNode

    %% Определения узлов с ID из radical-group.json
    TG_nature["<b>⛰️ Природа и стихии</b> (TG-nature)<br/><i>Первичные силы мироздания: небесные светила,<br/>ландшафты, погодные явления, вода, огонь и земля.</i>"]:::groupNode
    
    TG_human["<b>👤 Человек и тело</b> (TG-human)<br/><i>Средоточие смертной жизни. Люди, их статусы,<br/>позы, органы чувств и плоть.</i>"]:::groupNode
    
    TG_flora["<b>🎋 Живая природа</b> (TG-flora)<br/><i>Всё, что растёт из земли и дышит: деревья и чащи,<br/>травы и злаки, звери, птицы и рыбы.</i>"]:::groupNode
    
    TG_home["<b>⛩️ Дом, быт и ремёсла</b> (TG-home)<br/><i>Жилище и очаг: врата и кров, пища и утварь,<br/>ткани и книжное слово.</i>"]:::groupNode
    
    TG_abstract["<b>☯️ Абстракции, дух и действия</b> (TG-abstract)<br/><i>Тонкие материи и концепции. Речь, звук,<br/>ритуалы гадания, числа, болезни и движение.</i>"]:::groupNode

    %% Связи
    Root --> TG_nature
    Root --> TG_human
    Root --> TG_flora
    Root --> TG_home
    Root --> TG_abstract
```

---

## 3. Механика Расшифровки Таинственных Свитков (`mystery-scrolls.json`)

```mermaid
graph TD
    classDef scroll fill:#4A148C,stroke:#E040FB,stroke-width:2px,color:#fff;
    classDef anchor fill:#1B5E20,stroke:#81C784,stroke-width:1px,color:#fff;
    classDef target fill:#0D47A1,stroke:#64B5F6,stroke-width:2px,color:#fff;
    classDef grid fill:#212121,stroke:#757575,stroke-dasharray: 5 5,color:#fff;

    Scroll["<b>📜 Таинственный Свиток</b><br>ID: scroll-sen<br>Дар на 2-й день или покупка за 30 меди"]:::scroll
    
    Hint["<b>💬 Подсказка</b><br><i>'Шепот свитков говорит о густой чаще...'</i>"]:::scroll

    subgraph Grid["🧩 Сетка Расшифровки (радиус 3)"]
        Anchor1["<b>Якорь 1</b>: 木 (R-mu)"]:::anchor
        Anchor2["<b>Якорь 2</b>: 林 (C-lin)"]:::anchor
    end

    Target["<b>✨ Целевой Иероглиф</b><br>森 (C-sen)<br>Тайга / Чаща"]:::target

    Scroll --> Hint
    Scroll --> Grid
    Anchor1 --> Target
    Anchor2 --> Target
```

---

## 4. Грамматические Категории и Режим Амулетов (`formulas.json`)

```mermaid
graph TD
    classDef mainFormula fill:#2E7D32,stroke:#A5D6A7,stroke-width:2px,color:#fff;
    classDef posNoun fill:#4CAF50,stroke:#2E7D32,color:#fff;
    classDef posVerb fill:#F44336,stroke:#B71C1C,color:#fff;
    classDef posModal fill:#E91E63,stroke:#880E4F,color:#fff;
    classDef posAdj fill:#FF9800,stroke:#E65100,color:#fff;
    classDef posPart fill:#607D8B,stroke:#263238,color:#fff;

    FormulaSVO["<b>🔮 Трафарет Заклинания SVO</b><br>Субъект + Глагол + Объект"]:::mainFormula

    subgraph GrammaticalTags["🏷️ Грамматические Теги (partOfSpeech)"]
        Noun["<b>Существительное (noun)</b><br>名词 (ming2ci2) • 木, 林, 茶, 心"]:::posNoun
        Verb["<b>Глагол (verb)</b><br>动词 (dong4ci2) • 焚, 喝, 爱, 看"]:::posVerb
        Modal["<b>Модальный глагол (modal_verb)</b><br>能愿动词 (neng2yuan4 dong4ci2) • 想, 要, 能"]:::posModal
        Adj["<b>Прилагательное (adjective)</b><br>形容词 (xing2rong2ci2) • 吉, 喆, 好, 大"]:::posAdj
        Particle["<b>Частица (particle)</b><br>助词 (zhu4ci2) • 的, 了, 吗"]:::posPart
    end

    Noun -->|Роль: S / O| FormulaSVO
    Modal -->|Роль: V| FormulaSVO
    Verb -->|Роль: V| FormulaSVO
    Adj -->|Модификатор| Noun
```

---

## 5. Цикл Исполнения Заказов Клиентов (`customers.json`)

```mermaid
sequenceDiagram
    autonumber
    actor Customer as 👨‍🌾 Крестьянин Ли (NPC-farmer-01)
    participant Shop as ⛩️ Лавка Алхимика (Игрок)
    participant DB as 📜 База Данных (JSON)

    Customer->>Shop: Приходит в лавку (minReputation >= 0)
    Customer->>Shop: Диалог: "Деревня страдает от лесного пожара! Нужна магия!"
    Note over Customer,Shop: Требования:<br>1. requiredMeaningTags: ["water", "protection"]<br>или 2. acceptedItemIds: ["R-shui", "C-dan"]
    
    alt У игрока есть подходящий предмет (R-shui / C-dan)
        Shop->>Customer: Передает предмет из инвентаря
        Customer->>Shop: Оплата & Награда (15 меди, +5 репутации)
    else Составление нового Амулета / Вызов дождя
        Shop->>DB: Алхимия: Крафт символов Воды (R-shui)
        DB-->>Shop: Создан символ / Амулет
        Shop->>Customer: Передает созданный амулет
        Customer->>Shop: Оплата & Награда (15 меди, +5 репутации)
    end
```

### 5.1. Архитектура Лавки (`trade-service.ts`, `shop-worker.ts`, `shop.store.ts`)

* **Данные (`packages/data`):** `customers.json` (14 обычных и особых гостей от 0 до 55+ репутации), `merchant-offers.json` (8 товаров странствующего монаха с дневным лимитом), `shop-orders.json` (6 многокомпонентных контрактов на доске заказов).
* **Домен (`packages/domain/src/economy/services/trade-service.ts`):**
  * `generateDailyVisitors(day, reputation, catalog, offersCatalog)` — детерминированная очередь посетителей дня (`ShopVisitor`: покупатели `customer` и заходящий прямо в общую очередь за прилавком Странствующий монах `merchant` со своей дневной подборкой товаров из `pickDailyMerchantOffers`; в 1-й день очередь всегда открывает Крестьянин Ли).
  * `evaluateCustomerOffer(customer, character)` — 4-уровневая оценка (`perfect` +35%, `accepted`, `creative` по семантическим тегам, `rejected`).
  * `getShopRank(reputation)` — прогрессия званий Дао (4 ступени).
  * `listShopOrders` и `listMerchantOffers` — расчёт доступности контрактов и товаров.
* **Хранилище и резервирование:** Dexie `version(6)` хранит `reputation`, `day`, `tutorialStep`, `discoveredScreens` и `completedOrderIds`; табличка на прилавке резервируется через `inventoryStore.reserve('shop-counter', ...)` и списывается атомарно (`sellCharacter`, `fulfillOrder`, `purchaseMerchantOffer`).

---

## 6. Постановочный первый день и постепенное открытие разделов

* **Цепочка дня 1 (`tutorialStep`: `craft → write → sell → done`):**
  1. `craft` — открыта только **Алхимия**; на полке `木×2` и `水×1`. Игрок изучает значение и озвучку знаков, соединяет `木 + 木 → 林`.
  2. `write` — открывается **Каллиграфия** в режиме свободного письма с выбранным образцом `林` и трафаретом; попытки не тратят тушь. После успеха на полке `林×2`.
  3. `sell` — открывается **Лавка** с одним гостем (`NPC-farmer-day1`, Крестьянин Ли просит знак Леса `林`). После продажи один `林` остаётся на полке, смена завершается итогом дня 1.
* **Постепенное открытие остальных разделов и подсказок:**
  * **Верхняя панель (`ResourceHud`)** — на шаге `craft` показывает только фазу дня, на `write` добавляет тушь, на `sell` — медь и Дао; на 2-й день появляется одноразовое пояснение панели (`seenHints`: `'day2-hud'`), а клик по счётчикам в любой момент открывает справку.
  * **Книга Дао** — после первого перехода по кнопке «В словарь» (`discoveredScreens` получает `'book'`).
  * **Письмо по памяти (SRS)** — со 2-го дня (`day >= 2` и `tutorialStep === 'done'`); при первом входе в Каллиграфию режим автоматически переключается в «Память» и показывает одноразовую подсказку у кнопки (`'writing-memory'`). Свободное письмо ограничено уже открытыми знаками и не выдаёт таблички незнакомых иероглифов.
  * **Свитки** — после получения первого свитка (на 2-й день странствующий монах дарит `Свиток Чащи` `scroll-sen` за 0 меди).
  * **Амулеты** — после получения первой грамматической формулы (`ownedFormulaIds`).
