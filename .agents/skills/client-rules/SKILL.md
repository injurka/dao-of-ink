---
name: client-rules
description: Выбирай слой и точку сборки при добавлении UI-компонента, 3D/VFX-элемента, фичи или экрана в apps/client Dao of Ink.
---

# Размещение кода в клиенте (`apps/client`)

Следуй правилам [документации клиента](../../../apps/client/readme.md). Соседние файлы показывают принятые точки входа и структуру модулей. Все файлы и папки именуются строго в `kebab-case`.

## Слои `apps/client/src/`

- `01.kit/` — переиспользуемые UI-компоненты без игровой бизнес-логики (`kit-icon-btn`, `kit-scrollbar`, `kit-vfx`, `kit-workbench-layout` и т.д.). Здесь же — вся WebGL-графика: `kit-vfx` (эффекты поверх UI) и `kit-scene-background` (фоновая сцена на GLSL-шейдерах: `lib/`, `model/`, `shaders/`, `ui/`). Компоненты внутри `01.kit` автоматически регистрируются через `unplugin-vue-components`.
- `02.shared/` — общие утилиты (`lib/`), композитные функции (`composables/`) и глобальные сторы (`stores/`, например `ui.store.ts`).
- `03.*` — слоя нет (зарезервирован под будущие игровые сущности). Сцену и графику не возвращать сюда: `01.kit` уже держит pixi-движки, а `02.shared` от них зависит, поэтому слой ниже `kit` для графики обязателен.
- `04.features/` — вертикальные срезы фич (`alchemy`, `inventory`, `research`, `shop`, `writing`, `dev-tools`). Папка `model/` содержит Pinia-сторы и типы фичи; сторы из `04.features/*/model` и `02.shared/stores` подключены к `unplugin-auto-import`.
- `05.widgets/` — крупные композитные UI-блоки, объединяющие фичи и `01.kit` (`screen-navigation`, `research-board`, `resource-hud`, `dev-menu`). Компоненты из `05.widgets` также автоимпортируются в шаблоны.
- `06.screens/` — рабочие столы/экраны игры (`shop`, `alchemy`, `writing`, `scroll`), подключаемые в `src/app.vue` через `useUiStore()`.

## Правила интеграции и стилей

- **Никаких прямых тяжёлых вычислений домена или работы с IndexedDB из Vue-компонентов:** UI вызывает actions в Pinia-сторах, а сторы общаются с `packages/infrastructure` (Web Workers через `birpc` и репозитории Dexie). Импорты из `@dao-of-ink/domain` и `@dao-of-ink/data` допустимы для типов/DTO и лёгких чистых хелперов.
- **Стилизация:** используй UnoCSS (`presetWind4`, `presetAttributify`, шорткаты в `apps/client/uno.config.ts`) и иконки `@iconify-json/mdi` через классы `i-mdi-...` (`presetIcons`). Кастомный CSS пиши только для сложных анимаций, шрифтов/переменных или глобальных правил.
- **Алиасы:** `~/` указывает на `apps/client/src/`, `~public/` — на `apps/client/public/`.
