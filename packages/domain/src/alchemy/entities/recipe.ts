import type { Character } from './character'

export interface Recipe {
  readonly componentAId: string
  readonly componentBId: string
  readonly result: Character
}

export function recipeMatches(recipe: Recipe, a: string, b: string): boolean {
  return (
    (recipe.componentAId === a && recipe.componentBId === b)
    || (recipe.componentAId === b && recipe.componentBId === a)
  )
}
