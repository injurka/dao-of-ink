import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data'

export type AlchemyMode = 'experiment' | 'assembly'

export interface SynthesisStep {
  inputs: string[]
  output: CharacterData
}

export type CraftResult
  = | { success: true, result: CharacterData }
    | { success: false, error: string }

export type SynthesisResult
  = | { success: true, result: CharacterData, steps: SynthesisStep[], isComposite: boolean }
    | { success: false, error: string, nearMatchCount: number }

export type TableResonanceStatus
  = | 'empty'
    | 'incomplete'
    | 'exact-known'
    | 'exact-unknown'
    | 'composite-known'
    | 'composite-unknown'
    | 'partial-match'
    | 'discordant'

export interface TableAnalysis {
  status: TableResonanceStatus
  match: CharacterData | null
  isKnown: boolean
  isComposite: boolean
  steps: SynthesisStep[]
  possibleCompletionsCount: number
  resonanceIntensity: number
  hint: string
}

export interface RecipeTreeNode {
  character: CharacterData
  owned: number
  children: RecipeTreeNode[]
}

export interface SynthesisPlan {
  target: CharacterData
  feasible: boolean
  ingredients: string[]
  steps: SynthesisStep[]
  missing: Record<string, number>
  isComposite: boolean
}

export interface AlchemyRecipeOverview {
  character: CharacterData
  isUnlocked: boolean
  owned: number
  directPlan: SynthesisPlan
  compositePlan: SynthesisPlan
  tree: RecipeTreeNode
}

const MAX_COMPOSITE_INPUTS = 8

function countIds(ids: string[]): Record<string, number> {
  const counts: Record<string, number> = {}

  for (const id of ids) {
    counts[id] = (counts[id] ?? 0) + 1
  }

  return counts
}

function multisetKey(ids: string[]): string {
  return [...ids].sort().join('|')
}

function isSubMultiset(subset: Record<string, number>, superset: Record<string, number>): boolean {
  for (const [id, need] of Object.entries(subset)) {
    if ((superset[id] ?? 0) < need)
      return false
  }

  return true
}

function subtractMultiset(pool: string[], toRemove: string[]): string[] | null {
  const next = [...pool]

  for (const id of toRemove) {
    const idx = next.indexOf(id)

    if (idx === -1)
      return null

    next.splice(idx, 1)
  }

  return next
}

function expandToPrimitives(targetId: string, byId: Map<string, CharacterData>, visited = new Set<string>()): string[] {
  const char = byId.get(targetId)

  if (!char || char.components.length === 0 || visited.has(targetId))
    return [targetId]

  const nextVisited = new Set(visited)
  nextVisited.add(targetId)

  return char.components.flatMap(compId => expandToPrimitives(compId, byId, nextVisited))
}

function craftableRecipes(recipes: CharacterData[]): CharacterData[] {
  return recipes.filter(c => c.components && c.components.length >= 2)
}

function countPossibleCompletions(components: string[], recipes: CharacterData[]): number {
  if (components.length === 0)
    return 0

  const byId = new Map(recipes.map(c => [c.id, c]))
  const inputCounts = countIds(components)
  const matchedIds = new Set<string>()

  for (const recipe of craftableRecipes(recipes)) {
    const directCounts = countIds(recipe.components)

    if (isSubMultiset(inputCounts, directCounts) && recipe.components.length > components.length) {
      matchedIds.add(recipe.id)
      continue
    }

    const primitiveCounts = countIds(expandToPrimitives(recipe.id, byId))

    if (isSubMultiset(inputCounts, primitiveCounts) && Object.values(primitiveCounts).reduce((a, b) => a + b, 0) > components.length) {
      matchedIds.add(recipe.id)
    }
  }

  return matchedIds.size
}

function buildPoeticRefusal(components: string[], recipes: CharacterData[], nearMatchCount: number): string {
  const unique = new Set(components)

  if (nearMatchCount > 0)
    return 'Ци откликается, но узор не завершён — добавьте ещё знак для завершения композиции.'

  if (unique.has('R-huo') && unique.has('R-shui'))
    return 'Огонь и Вода гасят друг друга в тушенице — эти стихии не сливаются в единый иероглиф.'

  if (unique.has('R-huo') && unique.has('R-mu') && components.filter(id => id === 'R-mu').length === 1)
    return 'Одного дерева мало для великого пламени — соберите рощу (林) и соедините её с огнём.'

  if (unique.has('R-jin') && unique.has('R-mu'))
    return 'Металл рубит дерево, но не рождает нового знака в этом свитке.'

  const byId = new Map(recipes.map(c => [c.id, c]))
  const names = [...unique]
    .slice(0, 3)
    .map(id => byId.get(id)?.char ?? id)
    .join(' + ')

  return `Сочетание ${names} не образует знака из словарей Империи.`
}

/**
 * Пытается скрафтить новый иероглиф из переданных компонентов (точное совпадение одного шага).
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

/**
 * Полный синтез алхимии: поддерживает как прямое слияние (1 шаг),
 * так и многоступенчатые сложные композиции по DAG-графу (например, 木+木+火 → 林+火 → 焚).
 */
export function resolveAlchemySynthesis(components: string[], recipes: CharacterData[] = allCharacters): SynthesisResult {
  if (!components || components.length < 2) {
    return {
      success: false,
      error: 'Поместите в круг алхимии минимум 2 таблички.',
      nearMatchCount: countPossibleCompletions(components ?? [], recipes),
    }
  }

  const direct = tryCraftAlchemy(components, recipes)

  if (direct.success) {
    return {
      success: true,
      result: direct.result,
      steps: [{ inputs: [...components], output: direct.result }],
      isComposite: false,
    }
  }

  if (components.length > MAX_COMPOSITE_INPUTS) {
    return {
      success: false,
      error: 'Слишком много энергий в одном круге — используйте не более 8 табличек.',
      nearMatchCount: 0,
    }
  }

  const craftable = craftableRecipes(recipes)
  const failedStates = new Set<string>()

  function search(pool: string[]): { result: CharacterData, steps: SynthesisStep[] } | null {
    const key = multisetKey(pool)

    if (failedStates.has(key))
      return null

    const singleStep = tryCraftAlchemy(pool, craftable)

    if (singleStep.success) {
      return {
        result: singleStep.result,
        steps: [{ inputs: [...pool], output: singleStep.result }],
      }
    }

    if (pool.length <= 2) {
      failedStates.add(key)

      return null
    }

    const poolCounts = countIds(pool)

    for (const recipe of craftable) {
      if (recipe.components.length >= pool.length)
        continue

      const needCounts = countIds(recipe.components)

      if (!isSubMultiset(needCounts, poolCounts))
        continue

      const remaining = subtractMultiset(pool, recipe.components)

      if (!remaining)
        continue

      const nextPool = [...remaining, recipe.id]
      const solved = search(nextPool)

      if (solved) {
        return {
          result: solved.result,
          steps: [{ inputs: [...recipe.components], output: recipe }, ...solved.steps],
        }
      }
    }

    failedStates.add(key)

    return null
  }

  const composite = search(components)

  if (composite) {
    return {
      success: true,
      result: composite.result,
      steps: composite.steps,
      isComposite: composite.steps.length > 1,
    }
  }

  const nearMatchCount = countPossibleCompletions(components, recipes)

  return {
    success: false,
    error: buildPoeticRefusal(components, recipes, nearMatchCount),
    nearMatchCount,
  }
}

/**
 * Оценивает текущее состояние алхимического круга до запуска слияния (живой резонанс).
 */
export function analyzeAlchemyTable(components: string[], unlockedIds: string[], recipes: CharacterData[] = allCharacters): TableAnalysis {
  if (!components || components.length === 0) {
    return {
      status: 'empty',
      match: null,
      isKnown: false,
      isComposite: false,
      steps: [],
      possibleCompletionsCount: 0,
      resonanceIntensity: 0,
      hint: 'Перетащите таблички с полки в алхимический круг или нажмите на них.',
    }
  }

  const completions = countPossibleCompletions(components, recipes)

  if (components.length === 1) {
    return {
      status: 'incomplete',
      match: null,
      isKnown: false,
      isComposite: false,
      steps: [],
      possibleCompletionsCount: completions,
      resonanceIntensity: completions > 0 ? 0.35 : 0.12,
      hint: completions > 0
        ? `Знак откликается — возможны сочетания (${completions}). Добавьте ещё табличку.`
        : 'Добавьте ещё табличку, чтобы проверить слияние.',
    }
  }

  const synthesis = resolveAlchemySynthesis(components, recipes)

  if (synthesis.success) {
    const isKnown = unlockedIds.includes(synthesis.result.id)

    if (synthesis.isComposite) {
      return {
        status: isKnown ? 'composite-known' : 'composite-unknown',
        match: synthesis.result,
        isKnown,
        isComposite: true,
        steps: synthesis.steps,
        possibleCompletionsCount: completions,
        resonanceIntensity: 1,
        hint: isKnown
          ? `Сложная композиция в ${synthesis.steps.length} шага: родится «${synthesis.result.translation}».`
          : `Мощный резонанс (${synthesis.steps.length} шага) — пробуждается неведомый знак!`,
      }
    }

    return {
      status: isKnown ? 'exact-known' : 'exact-unknown',
      match: synthesis.result,
      isKnown,
      isComposite: false,
      steps: synthesis.steps,
      possibleCompletionsCount: completions,
      resonanceIntensity: 0.95,
      hint: isKnown
        ? `Гармония достигнута: можно создать «${synthesis.result.translation}».`
        : 'Энергии сливаются в неведомый знак — запечатайте слияние!',
    }
  }

  if (completions > 0) {
    return {
      status: 'partial-match',
      match: null,
      isKnown: false,
      isComposite: false,
      steps: [],
      possibleCompletionsCount: completions,
      resonanceIntensity: 0.55,
      hint: `Чувствуется отклик сложной композиции (${completions}) — добавьте недостающий знак.`,
    }
  }

  return {
    status: 'discordant',
    match: null,
    isKnown: false,
    isComposite: false,
    steps: [],
    possibleCompletionsCount: 0,
    resonanceIntensity: 0.15,
    hint: synthesis.error,
  }
}

/**
 * Строит рекурсивное DAG-дерево рецепта для заданного иероглифа.
 */
export function buildRecipeTree(targetId: string, availableQuantities: Record<string, number>, recipes: CharacterData[] = allCharacters): RecipeTreeNode | null {
  const byId = new Map(recipes.map(c => [c.id, c]))

  return buildRecipeTreeFromCatalog(targetId, availableQuantities, byId)
}

function buildRecipeTreeFromCatalog(targetId: string, availableQuantities: Record<string, number>, byId: ReadonlyMap<string, CharacterData>): RecipeTreeNode | null {
  function build(id: string, visited: Set<string>): RecipeTreeNode | null {
    const character = byId.get(id)

    if (!character)
      return null

    if (character.components.length === 0 || visited.has(id)) {
      return {
        character,
        owned: availableQuantities[id] ?? 0,
        children: [],
      }
    }

    const nextVisited = new Set(visited)
    nextVisited.add(id)
    const children: RecipeTreeNode[] = []

    for (const compId of character.components) {
      const child = build(compId, nextVisited)

      if (child)
        children.push(child)
    }

    return {
      character,
      owned: availableQuantities[id] ?? 0,
      children,
    }
  }

  return build(targetId, new Set())
}

/**
 * План прямого крафта (1 шаг) для целевого иероглифа на основе доступного инвентаря.
 */
export function planDirectSynthesis(targetId: string, availableQuantities: Record<string, number>, recipes: CharacterData[] = allCharacters): SynthesisPlan | null {
  return planDirectRecipe(recipes.findLast(character => character.id === targetId), availableQuantities)
}

function planDirectRecipe(target: CharacterData | undefined, availableQuantities: Record<string, number>): SynthesisPlan | null {
  if (!target || target.components.length < 2)
    return null

  const needed = countIds(target.components)
  const missing: Record<string, number> = {}

  for (const [id, need] of Object.entries(needed)) {
    const have = availableQuantities[id] ?? 0

    if (have < need)
      missing[id] = need - have
  }

  const feasible = Object.keys(missing).length === 0

  return {
    target,
    feasible,
    ingredients: [...target.components],
    steps: [{ inputs: [...target.components], output: target }],
    missing,
    isComposite: false,
  }
}

/**
 * Умный план многоступенчатого синтеза: использует промежуточные знаки, если они есть в запасе,
 * а недостающие автоматически раскладывает до более ранних компонентов DAG-графа.
 */
export function planSmartSynthesis(targetId: string, availableQuantities: Record<string, number>, recipes: CharacterData[] = allCharacters): SynthesisPlan | null {
  const byId = new Map(recipes.map(c => [c.id, c]))

  return planSmartRecipe(targetId, availableQuantities, byId)
}

function planSmartRecipe(targetId: string, availableQuantities: Record<string, number>, byId: ReadonlyMap<string, CharacterData>): SynthesisPlan | null {
  const target = byId.get(targetId)

  if (!target || target.components.length < 2)
    return null

  const stock: Record<string, number> = { ...availableQuantities }
  const ingredients: string[] = []
  const steps: SynthesisStep[] = []
  const missing: Record<string, number> = {}

  function fulfillComponent(id: string, visited: Set<string>) {
    if ((stock[id] ?? 0) > 0) {
      stock[id] -= 1
      ingredients.push(id)

      return
    }

    const node = byId.get(id)

    if (!node || node.components.length < 2 || visited.has(id)) {
      missing[id] = (missing[id] ?? 0) + 1

      return
    }

    const nextVisited = new Set(visited)
    nextVisited.add(id)

    for (const childId of node.components) {
      fulfillComponent(childId, nextVisited)
    }

    steps.push({ inputs: [...node.components], output: node })
  }

  const rootVisited = new Set([targetId])

  for (const compId of target.components) {
    fulfillComponent(compId, rootVisited)
  }

  steps.push({ inputs: [...target.components], output: target })

  const feasible = Object.keys(missing).length === 0 && ingredients.length <= MAX_COMPOSITE_INPUTS

  return {
    target,
    feasible,
    ingredients,
    steps,
    missing,
    isComposite: steps.length > 1,
  }
}

/**
 * Возвращает полный структурированный справочник всех алхимических рецептов (Tier 1..3),
 * обогащённый статусом открытия, планами прямого и сложного синтеза и деревом DAG.
 */
export function listAlchemyRecipes(unlockedIds: string[], availableQuantities: Record<string, number>, recipes: CharacterData[] = allCharacters): AlchemyRecipeOverview[] {
  const unlockedSet = new Set(unlockedIds)
  const byId = new Map(recipes.map(character => [character.id, character]))

  return craftableRecipes(recipes)
    .sort((a, b) => a.tier - b.tier || a.strokeCount - b.strokeCount || a.id.localeCompare(b.id))
    .map((character) => {
      const directPlan = planDirectRecipe(byId.get(character.id), availableQuantities)!
      const compositePlan = planSmartRecipe(character.id, availableQuantities, byId)!
      const tree = buildRecipeTreeFromCatalog(character.id, availableQuantities, byId)!

      return {
        character,
        isUnlocked: unlockedSet.has(character.id),
        owned: availableQuantities[character.id] ?? 0,
        directPlan,
        compositePlan,
        tree,
      }
    })
}
