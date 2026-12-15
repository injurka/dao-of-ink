---
name: project-architecture
description: Структура проекта Dao of Ink. Применяется всегда для всех файлов в монорепозитории.
---

# Архитектура Dao of Ink (Monorepo Clean Architecture)

Проект использует подход Clean Architecture, Domain-Driven Design (DDD) и разбит на изолированные пакеты через Bun Workspaces и Turborepo.

## 1. Базовые принципы
- **Kebab-case:** Все файлы и папки должны именоваться в kebab-case (например, `trade-service.ts`, `scroll-mesh.vue`).
- **Строгая направленность зависимостей:** `apps/desktop` -> `apps/client` -> `packages/infrastructure` -> `packages/domain` -> `packages/data`.
- Папка `packages/domain` НЕ ДОЛЖНА знать про Vue, UI, Dexie, IndexedDB, Web Workers, Electron или любую другую внешнюю библиотеку. Это чистый TypeScript.
- **DIP (Dependency Inversion):** Внешние зависимости реализуются через интерфейсы (например, интерфейс хранилища объявляется и реализуется через фабрики `packages/infrastructure`, а домен остаётся чистым).

## 2. Структура монорепозитория
- `packages/domain`: Ядро игры. Содержит Bounded Contexts (`alchemy`, `economy`, `grammar`, `inventory`, `research`, `writing`, `shared`). Сущности, Value Objects и доменные сервисы.
- `packages/infrastructure`: Техническая реализация. БД (Dexie.js в `database/`), Web Workers (`birpc` для RPC-вызовов в `workers/`).
- `packages/data`: Статические файлы баланса, иероглифов, штрихов и JSON-конфигурации (`tier/`, `strokes/`, `customers.json`, `formulas.json` и т.д.).
- `apps/client`: Frontend слой. Написан на Vue 3 (Composition API), использует PixiJS для графики: сцена экрана на GLSL-шейдерах и слой эффектов живут в `01.kit` (`kit-scene-background`, `kit-vfx`), Pinia для сторов и UnoCSS для стилей.
- `apps/desktop`: Electron-приложение (`esbuild` для main/preload и `electron-builder`), упаковывающее сборку `apps/client`.
- `apps/progression-viewer`: визуализатор прогрессии, глав и очереди лавки (Vue 3 + Vite, отдельный пакет `@dao-of-ink/progression-viewer`). Читает `@dao-of-ink/data` и `@dao-of-ink/domain` напрямую, без Pinia и `packages/infrastructure`; в сборку клиента не входит.

## 3. Взаимодействие слоев
UI компоненты из Vue вызывают действия в Pinia. Pinia, в свою очередь, обращается к тяжелой логике через `birpc` RPC-воркеры в `packages/infrastructure` и сохраняет состояние через репозитории Dexie.

## 4. Стандарты кодирования и типизация
- **Запрет `any`:** Использование типа `any` (включая приведение `as any`) строго запрещено во всём проекте. Вместо этого используй `unknown` (с type guards) или точные интерфейсы/типы.

## 5. Обязательная документация по слоям (CRITICAL)
Если ты собираешься вносить изменения в любой из слоев пакета (`domain`, `infrastructure`, `data`, `client`, `desktop`, `progression-viewer`), ты **ОБЯЗАН** предварительно прочитать локальный `readme.md` этого слоя:
- Для изменения логики ядра: читай `packages/domain/readme.md`
- Для изменения БД, Workers или Сети: читай `packages/infrastructure/readme.md`
- Для изменения баланса и DTO: читай `packages/data/readme.md`
- Для работы с UI, компонентами Vue и 3D-сценой: читай `apps/client/readme.md`
- Для изменений Electron-обёртки: читай `apps/desktop/readme.md`
- Для правок визуализатора прогрессии и лавки: читай `apps/progression-viewer/readme.md`

## 6. Обязательные проверки перед завершением работы
1. Запусти `bun run lint` (выполняет `eslint . --fix` во всех пакетах через Turborepo).
2. Запусти `bun run typecheck` (проверяет типы и `.vue`-шаблоны через `tsc` и `vue-tsc`).
3. Запусти `bun run test` (прогоняет `bun test`).
4. Если есть ошибки типов, линтера или тестов — исправь их самостоятельно до финального ответа.
