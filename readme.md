
### 1. Итоговый Технологический Стек

Учебный каталог, формулы, сюжет и свитки описаны в [документации учебного прогресса](./docs/hsk-progression.md).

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
*   **3D/2.5D Рендер:** `Three.js` + `TresJS` (Декларативный Three.js для Vue. Ортографическая камера, GLSL-шейдеры магии туши).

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
│   │   ├── src/tier/     
│   │   ├── src/customers.json
│   │   └── index.ts      # Экспорт DTO и интерфейсов
│   │
│   ├── domain/           # 🧠 ЯДРО ИГРЫ (Pure TypeScript, DDD)
│   │   ├── alchemy/      # Bounded Context: Крафт и Графы
│   │   │   ├── entities/          # Сущности (CharacterNode, Scroll)
│   │   │   ├── value-objects/     # (HSKLevel, Elements)
│   │   │   └── services/          # Pure-логика (GraphValidator, CraftService)
│   │   │
│   │   ├── economy/      # Bounded Context: Торговля
│   │   │   └── services/          # TradeService
│   │   │
│   │   └── grammar/      # Bounded Context: Формулы
│   │
│   └── infrastructure/   # ⚙️ ИНФРАСТРУКТУРА
│       ├── database/     # Реализация репозиториев (Dexie.js)
│       └── workers/      # Web Workers + birpc (обертки над domain)
│
└── apps/                 # 🖥️ ПРИЛОЖЕНИЯ
    └── client/         # Vue + TresJS + Vite Приложение
        ├── vite.config.ts
        ├── src/
        │   ├── stores/   # Pinia (Вызывают логику из инфраструктуры/воркеров)
        │   ├── ui/       # HTML/CSS компоненты (Vue)
        │   │   ├── dialogs/
        │   │   └── inventory/
        │   ├── scene/    # WebGL компоненты (TresJS)
        │   │   ├── magic/
        │   │   │   └── InkShader.frag
        │   │   └── entities/
        │   │       └── ScrollMesh.vue
        │   └── App.vue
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
*   **O (Open/Closed):** Если вы добавите новую механику (например, "Tier 4: Божественные концепции"), вы просто расширяете JSON и добавляете новый класс-наследник в домен, не трогая существующий `CraftService`.
*   **D (Dependency Inversion):** Vue-приложение (Pinia) сохраняет игру не через прямое обращение к `IndexedDB`, а через абстрактный интерфейс `ISaveRepository`. Инфраструктурный слой предоставляет класс `DexieSaveRepository`, реализующий этот интерфейс.

#### 🎯 GRASP
*   **Controller:** Web Worker (`birpc`) выступает контроллером для тяжелых задач. Vue посылает команду -> Worker принимает, дергает `domain`, возвращает результат -> Vue обновляет UI.
*   **Information Expert:** Кто должен вычислять стоимость продажи скрафченного амулета? Тот класс, который обладает информацией о его составе (Tier + кол-во черт). Эта логика инкапсулируется внутри сущности `Amulet`.

---

### 4. Жизненный цикл действия (на примере Крафта)

Давайте проследим, как игрок крафтит иероглиф **森 (C-sen, Чаща)**:

1. **[UI / Presentation]:** Игрок перетаскивает `R-mu` и `C-lin` в интерфейсе `ScrollGrid.vue`.
2. **[Store / Application]:** Компонент вызывает `craftStore.requestCraft('C-sen', ['R-mu', 'C-lin'])` (Pinia).
3. **[RPC / Infrastructure]:** Pinia отправляет эти данные в Web Worker через метод `birpc`: `workerApi.calculateCraft()`.
4. **[Domain / Core]:** Внутри воркера вызывается чистая функция `AlchemyService.tryCraft()`.
    *   Она берет `tier2.json`.
    *   Проверяет направленный ациклический граф (DAG).
    *   Возвращает `Result.Ok(new Item('C-sen'))` или `Result.Fail('Не хватает компонентов')`.
5. **[RPC -> Store]:** Воркер возвращает результат в Pinia.
6. **[Store -> UI/Scene]:** Pinia обновляет стейт `inventory`.
    *   `Vue` реактивно обновляет UI (появляется иконка в инвентаре).
    *   `TresJS` замечает изменение стейта и запускает 3D-анимацию `InkShader` — эффект красивого слияния чернил на экране.
7. **[Infrastructure]:** Асинхронно вызывается `saveRepository.saveState()`, и новый инвентарь улетает в `Dexie.js` (IndexedDB).
