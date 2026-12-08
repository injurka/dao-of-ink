---
name: dao-of-ink-eslint
description: Разбирай правила ESLint, @antfu/eslint-config, форматтеры и автофикс vue-setup-order в Dao of Ink.
metadata:
  source: https://github.com/antfu/skills/tree/0ecc25a/skills/antfu
---

# ESLint в Dao of Ink

- Конфигурация ESLint единая для всего монорепозитория и находится в корневом [eslint.config.ts](../../../eslint.config.ts). Она использует `@antfu/eslint-config` (v9, `vue: true`, `formatters: true`, `node: false`) и `eslint-plugin-vue-setup-order`.
- Ключевые кастомные правила:
  - `style/padding-line-between-statements` — обязательные пустые строки после блока импортов, вокруг `if`/`for`/`while`/`switch`/`try` и перед `return`.
  - `vue/max-attributes-per-line`, `vue/first-attribute-linebreak`, `vue/html-closing-bracket-newline`.
  - `style/function-paren-newline` (`minItems: 4`), `style/object-curly-newline` (`minProperties: 5`).
  - `vue-setup-order/order` для `**/*.vue`: `import` → `types` → `defineProps` → `composable` → `ref` → `computed` → `watch` → `function` → `provide` → `unknown` → `onMounted` (с пустыми строками между группами).
- Для диагностики запускай `bunx --no-install eslint --print-config <путь>` из корня или нужного workspace. Для проверки и автофикса одного пакета используй `bun run --cwd apps/client lint` (или `bun run lint` для всех пакетов через Turborepo).
- Для порядка объявлений в `<script setup>` проверь `patchedDependencies` в корневом [package.json](../../../package.json) и патч [eslint-plugin-vue-setup-order@1.1.1.patch](../../../patches/eslint-plugin-vue-setup-order@1.1.1.patch) (совместимость с ESLint v10 `context.filename`). При изменении патча проверяй автофикс и повторный прогон ESLint на `.vue`-файлах.
