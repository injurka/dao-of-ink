---
name: dao-of-ink-testing
description: Выбирай и запускай проверки Dao of Ink при написании тестов или разборе сбоев `bun test`.
metadata:
  source: https://github.com/antfu/skills/tree/0ecc25a/skills/vitest
---

# Тесты Dao of Ink

- Проект использует встроенный тест-раннер **Bun** (`bun test`). Все пакеты имеют скрипт `"test": "bun test --pass-with-no-tests"` (в `packages/domain` и других воркспейсах), оркестрируемый через Turborepo (`"dependsOn": ["^build"]`).
- Основные unit-тесты лежат рядом с тестируемым кодом в `packages/domain/src/**/*.test.ts` (например, `alchemy/services/craft-service.test.ts`, `economy/services/trade-service.test.ts`, `writing/services/character-recognizer.test.ts`, `research/services/research-service.test.ts`, `inventory/inventory-service.test.ts`).
- Для прогона всех тестов монорепозитория из корня запусти `bun run test`.
- Для одного пакета запусти `bun run --cwd packages/domain test` (или `bunx turbo run test --filter=@dao-of-ink/domain`).
- Для одного конкретного тест-файла запусти `bun test <путь-до-файла>` (например, `bun test packages/domain/src/alchemy/services/craft-service.test.ts`).
- Для доменных тестов не используй браузерные API (`window`, `document`, IndexedDB) и не мокай лишнее — `packages/domain` это чистый TypeScript.
