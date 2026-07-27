import type { Character } from '../entities/character'
import type { Recipe } from '../entities/recipe'
import { Result } from '../../shared/result'
import { recipeMatches } from '../entities/recipe'

/**
 * Pure logic for crafting items in the alchemy domain.
 * Does not depend on external systems.
 */
export function tryCraft(recipes: Recipe[], componentAId: string, componentBId: string): Result<Character, string> {
  const recipe = recipes.find(r => recipeMatches(r, componentAId, componentBId))

  if (!recipe) {
    return Result.fail(`Рецепт для комбинации ${componentAId} и ${componentBId} не найден.`)
  }

  return Result.ok(recipe.result)
}
