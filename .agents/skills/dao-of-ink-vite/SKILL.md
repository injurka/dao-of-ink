---
name: dao-of-ink-vite
description: Выбирай конфиг и проверку при изменении сборки Vite (`apps/client`, `apps/progression-viewer`) или упаковки Electron (`apps/desktop`) в Dao of Ink.
metadata:
  source: https://github.com/antfu/skills/tree/0ecc25a/skills/vite
---

# Сборка Vite и Electron в Dao of Ink

| Цель | Конфигурация | Команда из корня |
| --- | --- | --- |
| Dev-сервер клиента | `apps/client/vite.config.ts` | `bun run dev:client` |
| Production-сборка клиента | `apps/client/vite.config.ts` | `bun run build:client` |
| Dev-режим Electron | `apps/desktop/package.json` (`esbuild` + `electron`) | `bun run dev:desktop` |
| Production-сборка Electron | `apps/desktop/package.json` (`electron-builder`) | `bun run build:desktop` |
| Dev-сервер просмотрщика прогрессии | `apps/progression-viewer/vite.config.ts` | `bun run dev:progression-viewer` (порт 5180) |
| Production-сборка просмотрщика прогрессии | `apps/progression-viewer/vite.config.ts` | `bun run build:progression-viewer` |

## Особенности сборки `apps/progression-viewer`

- Отдельный Vite-конфиг с `base: './'` и плагином `vue()`, без UnoCSS, AutoImport и Components: компоненты и стили подключаются явно (`main.ts` → `./style.css`).
- `public/fonts` — символическая ссылка на `apps/client/public/fonts`: шрифты не дублируются в репозитории. При сборке вне монорепозитория ссылку нужно заменить копией `split/`.
- Сценарии симуляции и учебного маршрута проверяются тестом `apps/progression-viewer/src/scenario.test.ts` (`bun run --cwd apps/progression-viewer test`).

## Особенности сборки `apps/client`

- В [vite.config.ts](../../../apps/client/vite.config.ts) задан `base: './'` и плагин `relativePathsPlugin()`, который в `closeBundle()` переписывает абсолютные пути `/assets/` и `/fonts/` в `dist/index.html` на относительные `./assets/` и `./fonts/` — это критично для корректной загрузки из `file://` внутри Electron.
- Подключены плагины:
  - `vue()` (`@vitejs/plugin-vue`).
  - `UnoCSS()` (`apps/client/uno.config.ts`).
  - `AutoImport` (`vue`, `pinia`, `src/02.shared/stores`, `src/04.features/*/model` → `auto-imports.d.ts`).
  - `Components` (`src/01.kit`, `src/05.widgets`, `src/06.screens` → `components.d.ts`).
- Алиасы: `~` → `apps/client/src`, `~public` → `apps/client/public`.
- Web Workers импортируются с суффиксом `?worker` напрямую из `@dao-of-ink/infrastructure/src/workers/*` и связываются через `birpc`. При изменении конфигурации Vite или `tsconfig.json` проверяй, что worker-бандлинг и относительные ассеты (`public/`, `textures/`, `fonts/`) работают как в dev, так и после `bun run build:client`.
- В `apps/desktop` основной процесс и preload собираются через `esbuild` в `dist-electron/*.cjs`, а фронтенд берётся из `../client/dist/**/*` для `electron-builder` (результат в `apps/desktop/release/`).
