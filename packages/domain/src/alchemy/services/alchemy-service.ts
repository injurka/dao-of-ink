import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data'

export type CraftResult
  = | { success: true, result: CharacterData }
    | { success: false, error: string }

/**
 * Пытается скрафтить новый иероглиф из переданных компонентов.
 * @param components Массив ID компонентов (например, ['R-mu', 'R-mu'])
 * @param recipes Опциональный список рецептов
 */
export function tryCraftAlchemy(components: string[], recipes: CharacterData[] = allCharacters): CraftResult {
  if (!components || components.length < 2) {
    return { success: false, error: 'Для скрещивания нужно минимум 2 элемента' }
  }

  // Сортируем компоненты для независимости от порядка
  const sortedInput = [...components].sort()

  for (const char of recipes) {
    // Пропускаем базовые радикалы, у которых нет компонентов
    if (!char.components || char.components.length === 0)
      continue

    if (char.components.length !== sortedInput.length)
      continue

    const sortedRecipe = [...char.components].sort()
    const isMatch = sortedRecipe.every((val, index) => val === sortedInput[index])

    if (isMatch) {
      return { success: true, result: char }
    }
  }

  return { success: false, error: 'Такого иероглифа нет в словарях Империи' }
}
