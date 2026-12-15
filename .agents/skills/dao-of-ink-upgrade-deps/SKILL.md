---
name: dao-of-ink-upgrade-deps
description: Обновляй зависимости в Bun workspaces Dao of Ink и проверяй патчи, версии TypeScript и совместимость Web/Electron сборок.
metadata:
  source: https://github.com/antfu/skills/tree/0ecc25a/skills/antfu-upgrade-deps
---

# Обновление зависимостей Dao of Ink

- Определи затронутые workspace (`apps/client`, `apps/desktop`, `apps/progression-viewer`, `packages/data`, `packages/domain`, `packages/infrastructure`) и разрешённые версии по манифестам, корневому `bun.lock` и задаче. Для major-обновлений проверь официальный migration guide и ищи только затронутые API. Сохраняй остальные пакеты вне обновления.
- Перед обновлением проверяй:
  - `patchedDependencies` в корневом [package.json](../../../package.json): при обновлении `eslint-plugin-vue-setup-order` проверь совместимость патча [eslint-plugin-vue-setup-order@1.1.1.patch](../../../patches/eslint-plugin-vue-setup-order@1.1.1.patch) с `eslint` v10.
  - Единообразие версии `typescript` во всех `package.json` монорепозитория.
  - Совместимость графического и UI-стека в `apps/client`: `vue`, `vue-tsc`, `pinia`, `pixi.js`, `unocss`, `vite`.
  - Совместимость локальных пакетов, связанных через `"workspace:*"` (`@dao-of-ink/data`, `@dao-of-ink/domain`, `@dao-of-ink/infrastructure`, `@dao-of-ink/client`).
- Используй только **Bun** (`bun install`, `bun add`, `bun update`) и проверяй diff корневого `bun.lock`.
- После обновления обязательно запускай:
  - `bun run lint`
  - `bun run typecheck`
  - `bun run test`
  - `bun run build:client` (и при затрагивании десктопа или Electron-зависимостей — `bun run build:desktop`, при затрагивании просмотрщика прогрессии — `bun run build:progression-viewer`).
