
### 1. Итоговый Технологический Стек

Учебный каталог, формулы, сюжет и свитки описаны в [документации учебного прогресса](./docs/hsk-progression.md).

Граф глав и симуляция очереди лавки доступны в [просмотрщике прогрессии](./apps/progression-viewer/readme.md). Запуск из корня проекта — `bun run dev:progression-viewer`.

#### ⚡ База и Инструментарий (Bun Ecosystem)
*   **Runtime & Пакетный менеджер:** `Bun` (вместо Node.js и pnpm/npm).
*   **Монорепозиторий:** Нативные `Bun Workspaces` (работают аналогично pnpm workspaces).
*   **Оркестрация задач:** `Turborepo` (для кеширования сборки и удобного запуска команд во всех пакетах).
*   **Тестирование:** Встроенный `bun test` (заменяет Vitest/Jest, работает мгновенно, идеально для TDD/DDD).
*   **Язык:** `TypeScript` (Strict Mode).

#### 🎨 Presentation Layer (Фронтенд и Графика)
*   **Сборщик UI:** `Vite` (вызывается через Bun, необходим для экосистемы Vue).
*   **UI Фреймворк:** `Vue 3` (Composition API).
*   **Стилизация:** `TailwindCSS` (для интерфейсов, инвентаря, диалогов).
*   **Графика:** `PixiJS` (фоновая сцена на GLSL-шейдерах и слой эффектов; 3D-сцена на Three.js удалена).

#### 🧠 Application & Infrastructure Layer (Логика и Данные)
*   **Управление состоянием (Store):** `Pinia` (Связующее звено между UI и Доменом).
*   **Многопоточность (RPC):** `birpc` (Современная альтернатива Comlink для общения с Web Workers).
*   **Локальная База Данных:** `Dexie.js` (Обертка над IndexedDB для сохранения прогресса, инвентаря, открытых узлов Дао).

---

### 2. Архитектура Монорепозитория (Clean Architecture)

Структура разделена так, чтобы **Ядро (Domain)** ничего не знало о Vue, WebGL или IndexedDB. 

```text
dao-of-ink/
├── package.json          # Корневой (определяет Bun workspaces)
├── bunfig.toml           # Настройки Bun
├── turbo.json            # Настройки кеширования Turborepo
│
├── packages/             # 📦 ПЕРЕИСПОЛЬЗУЕМЫЕ МОДУЛИ (Без UI)
│   ├── data/             # Статические данные (Ваш JSON)
│   │   ├── src/characters/  # Каталог знаков и списки HSK
│   │   ├── src/shop/        # Гости, заказы, товары и выплаты
│   │   └── src/index.ts     # Публичные данные и типы
│   │
│   ├── domain/           # 🧠 ЯДРО ИГРЫ (Pure TypeScript, DDD)
│   │   ├── research/     # Bounded Context: Постижение свитков
│   │   │   └── services/          # Pure-логика (ResearchService)
│   │   │
│   │   ├── writing/      # Каллиграфия, распознавание и SRS
│   │   ├── book/         # Трактат Дао и прогрессия HSK
│   │   ├── economy/      # Bounded Context: Торговля, кампания и фазы дня
│   │   │   └── services/          # TradeService
│   │   │
│   │   └── grammar/      # Bounded Context: Формулы амулетов
│   │
│   └── infrastructure/   # ⚙️ ИНФРАСТРУКТУРА
│       ├── database/     # Реализация репозиториев (Dexie.js)
│       └── workers/      # Web Workers + birpc (обертки над domain)
│
└── apps/                 # 🖥️ ПРИЛОЖЕНИЯ
    ├── client/         # Vue + PixiJS + Vite Приложение
        ├── vite.config.ts
        ├── src/
        │   ├── 01.kit/       # UI-атомы и вся WebGL-графика (kit-vfx, kit-scene-background)
        │   │   └── kit-scene-background/
        │   │       ├── lib/      # use-pixi-app, use-qi-fog, create-qi-fog-mesh
        │   │       ├── model/    # qi-fog-palettes
        │   │       ├── shaders/  # qi-shader.frag, qi-shader.vert
        │   │       └── ui/       # kit-scene-background.vue
        │   ├── 02.shared/    # утилиты, композаблы, глобальные сторы
        │   ├── 04.features/  # вертикальные срезы фич
        │   ├── 05.widgets/   # крупные UI-блоки
        │   ├── 06.screens/   # экраны-рабочие столы
        │   └── app.vue
    ├── desktop/        # Electron-обёртка клиента (esbuild + electron-builder)
    └── progression-viewer/ # Визуализатор прогрессии и очереди лавки (Vue + Vite)
```

---

### 3. Как соблюдаются паттерны и принципы?

#### 🏗️ Clean Architecture (Правило Зависимостей)
Зависимости направлены только внутрь.
*   `apps/client` импортирует `packages/infrastructure` и `packages/domain`.
*   `packages/infrastructure` импортирует `packages/domain`.
*   **`packages/domain` не импортирует НИЧЕГО извне.** Это чистый TypeScript. Его можно протестировать за миллисекунды с помощью `bun test`, не поднимая браузер.

#### 🏛️ DDD (Domain-Driven Design)
*   **Ubiquitous Language:** В коде используются термины из геймдизайна (`MysteryScroll`, `RadicalGroup`, `Reputation`).
*   **Aggregates (Агрегаты):** Инвентарь игрока не меняется напрямую из UI. `TradeService` (Домен) проверяет возможность транзакции, списывает "медь" и выдает "амулет" в рамках одной атомарной операции.

#### 🧱 SOLID
*   **S (Single Responsibility):** Компонент `ScrollMesh.vue` отвечает *только* за отрисовку свитка в 3D. Логика проверки, правильный ли иероглиф нарисован, находится в `GraphValidator.ts`.
*   **O (Open/Closed):** Если вы добавите новую главу или уровень знаков, вы расширяете JSON-каталог и правила домена, не переписывая существующую логику UI и воркеров.
*   **D (Dependency Inversion):** Vue-приложение (Pinia) сохраняет игру не через прямое обращение к `IndexedDB`, а через абстрактный интерфейс `InventoryRepository`. Инфраструктурный слой предоставляет реализацию на `Dexie.js`.

#### 🎯 GRASP
*   **Controller:** Web Worker (`birpc`) выступает контроллером для тяжёлых задач. Vue посылает команду -> Worker принимает, вызывает `domain`, возвращает результат -> Vue обновляет UI.
*   **Information Expert:** Стоимость и грамматическая валидность амулета рассчитываются в домене внутри сервисов `grammar` и `economy` по его формуле и составу знаков.

---

### 4. Жизненный цикл действия (на примере Постижения Свитка)

Давайте проследим, как игрок раскрывает иероглиф **森 (C-sen, Чаща)**:

1. **[UI / Presentation]:** Игрок на экране `scroll-desktop.vue` выкладывает на гексы стола таблички (`R-mu`, `C-lin`) вокруг центрального знака.
2. **[Store / Application]:** Компонент обращается к `researchStore.handleNodeDrop(...)` (Pinia), который резервирует таблички через `inventoryStore`.
3. **[RPC / Infrastructure]:** Pinia отправляет сетку узлов в Web Worker через `birpc`: `rpc.evaluate(nodes, minDistinct)`.
4. **[Domain / Core]:** Внутри воркера вызывается чистая функция `ResearchService.evaluate()`, проверяющая связность якорей и фантомного центра, после чего открытый знак `C-sen` сохраняется через `inventoryStore.completeScroll(...)`.
5. **[Infrastructure]:** Асинхронно вызывается `inventoryRepository.saveState()`, и обновлённый инвентарь сохраняется в `Dexie.js` (IndexedDB).
