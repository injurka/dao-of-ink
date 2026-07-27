---
name: project-architecture
description: Структура проекта Dao of Ink. Применяется всегда для всех файлов в монорепозитории.
---

# Архитектура Dao of Ink (Monorepo Clean Architecture)

Проект использует подход Clean Architecture, Domain-Driven Design (DDD) и разбит на изолированные пакеты через Bun Workspaces и Turborepo.

## 1. Базовые принципы
- **Kebab-case:** Все файлы и папки должны именоваться в kebab-case (например, `trade-service.ts`, `scroll-mesh.vue`).
- **Строгая направленность зависимостей:** `apps/client` -> `packages/infrastructure` -> `packages/domain`. 
- Папка `domain` НЕ ДОЛЖНА знать про Vue, UI, Dexie, IndexedDB, Web Workers или любую другую внешнюю библиотеку. Это чистый TypeScript.
- **DIP (Dependency Inversion):** Внешние зависимости реализуются через интерфейсы (например, интерфейс хранилища лежит в `domain`, а его реализация `dexie-save-repository` в `infrastructure`).

## 2. Структура монорепозитория
- `packages/domain`: Ядро игры. Содержит Bounded Contexts (alchemy, economy, grammar). Сущности, Value Objects, и бизнес-логику (сервисы).
- `packages/infrastructure`: Техническая реализация. БД (Dexie.js), Web Workers (birpc для RPC-вызовов).
- `packages/data`: Статические файлы баланса и JSON конфигурации (например, уровни, цены, tier).
- `apps/client`: Frontend слой. Написан на Vue 3 (Composition API), использует TresJS (Three.js) для 3D графики, Pinia для сторов и TailwindCSS для стилей.

## 3. Взаимодействие слоев
UI компоненты из Vue вызывают действия в Pinia. Pinia, в свою очередь, обращается либо напрямую к Domain, либо к тяжелой логике через RPC воркеры в Infrastructure. Результат сохраняется через репозитории в Dexie.

## 4. Обязательная документация по слоям (CRITICAL)
Если ты собираешься вносить изменения в любой из слоев пакета (`domain`, `infrastructure` или `data`), ты **ОБЯЗАН** предварительно прочитать (через инструмент чтения файлов) локальный `readme.md` этого слоя:
- Для изменения логики ядра: читай `packages/domain/readme.md`
- Для изменения БД, Workers или Сети: читай `packages/infrastructure/readme.md`
- Для изменения баланса и DTO: читай `packages/data/readme.md`
- Для работы с UI, компонентами Vue и 3D-сценой: читай `apps/client/readme.md`
Это гарантирует, что архитектура не будет случайно нарушена.
