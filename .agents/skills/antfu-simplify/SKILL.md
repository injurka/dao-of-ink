---
name: antfu-simplify
description: Упрощай текущий diff Dao of Ink по просьбе пользователя убрать из него лишнюю сложность с сохранением поведения.
metadata:
  source: https://github.com/antfu/skills/tree/0ecc25a/skills/antfu-simplify
---

# Упростить текущий diff

1. Определи границы задачи по целевой ветке PR или базовому коммиту и проверь staged и unstaged изменения. Сохрани пользовательские правки вне задачи.
2. Найди, что можно убрать или заменить существующим кодом без потери поведения. Для каждой кандидатуры спроси, какой сценарий сломается при удалении. Сохраняй границы слоёв монорепозитория (`packages/domain`, `packages/infrastructure`, `packages/data`, `apps/client`, `apps/desktop`) и FSD-слоёв клиента (`01.kit`–`06.screens`).
3. Проверяй содержательные упрощения целевыми тестами (`bun test` / `bun run test`) и проверками затронутого workspace (`bun run lint`, `bun run typecheck`). Перечитай итоговый diff и кратко укажи, что убрал и как проверил.
