---
name: vue-expert
description: Автоматически применяется для работы с проектами на Vue 3 + Vite. Применяется для всех файлов в apps/client/
---

# Vue 3, TresJS & PixiJS Development

## Правила
1. Всегда используй `<script setup lang="ts">` и Composition API. Избегай Options API (никаких `export default { data() {} }`).
2. **Типизация:** Максимально строгий TypeScript, запрещено использовать `any` (и `as any`).
3. **Экраны вместо роутера:** В `apps/client` нет `vue-router`. Экраны (`shop`, `game`, `writing`, `scroll`) лежат в `src/06.screens/` и переключаются через `useUiStore()` (`src/02.shared/stores/ui.store.ts`) в `src/app.vue`.
4. **Состояние:** Для глобального состояния используй Pinia. Бизнес-логику выноси в `packages/domain` и воркеры `packages/infrastructure`, сторы Pinia должны оставаться тонкими. Не забывай освобождать ресурсы воркеров (`rpc.$close()`, `worker.terminate()`) в `onScopeDispose`.
5. **Структура доменных типов:**
   - Не объявляй крупные доменные/фичевые интерфейсы инлайн внутри `.vue`, если они используются за пределами одного файла. Выноси их в `model/types.ts` (или `types.ts`) внутри соответствующей фичи/модуля (`04.features/<feature>/model/`).
6. **Объявление Props:**
   - Выделяй пропсы в отдельный интерфейс `interface Props` над вызовом `defineProps<Props>()` (или `withDefaults(defineProps<Props>(), { ... })`), не инлайнь большие объектные типы прямо в `defineProps<{ ... }>()`.
7. **Template Refs:**
   - Для ссылок на DOM-элементы и дочерние компоненты в шаблоне используй `useTemplateRef` из `'vue'` вместо обычного `ref`.
8. **Нейминг и Auto-Import:**
   - Все имена файлов и папок строго в `kebab-case` (например, `scroll-mesh.vue`), использование в шаблоне — в PascalCase (`<ScrollMesh />`).
   - В `apps/client/vite.config.ts` настроены `AutoImport` (`vue`, `pinia`, `src/02.shared/stores`, `src/04.features/*/model`) и `Components` (`src/01.kit`, `src/05.widgets`, `src/06.screens`).
   - Порядок объявлений внутри `<script setup>` проверяется правилом ESLint `vue-setup-order/order` (`import` → `types` → `defineProps` → `composable` → `ref` → `computed` → `watch` → `function` → `provide` → `unknown` → `onMounted`).
9. **Стилизация:** Используй UnoCSS (`presetWind4`, `presetAttributify`, `presetIcons` с `i-mdi-...`, шорткаты в `uno.config.ts`). Избегай кастомного CSS без необходимости (кроме шейдеров и сложных анимаций).

## Работа с графикой (PixiJS)
- Вся WebGL-графика клиента — PixiJS v8: фоновая сцена экрана (`kit-scene-background`, GLSL-шейдеры) и эффекты поверх интерфейса (`kit-vfx`, см. `pixijs-*` скиллы). TresJS/Three.js в проекте больше нет.
- Шейдеры (GLSL для туши/эффектов) выноси в отдельные файлы `.frag` и `.vert` рядом с эффектом: `src/01.kit/kit-scene-background/shaders/` или `src/01.kit/kit-material-effects/shaders/`.
- Для 2D VFX-эффектов поверх экрана используй систему `kit-vfx` на базе `pixi.js` v8 (см. соответствующие `pixijs-*` скиллы).

## Работа с документацией (MCP)
- Если сомневаешься в синтаксисе Vue 3, Pinia или VueUse, **не выдумывай код!** Сначала обратись к MCP-серверу `vue-docs`, прочитай официальную документацию и только потом пиши реализацию.
- Для готовых реактивных утилит сначала проверяй наличие решения в `@vueuse/core`.
