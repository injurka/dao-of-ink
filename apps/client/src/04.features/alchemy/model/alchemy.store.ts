import type { CharacterData } from '@dao-of-ink/data'
import type {
  AlchemyMode,
  AlchemyRecipeOverview,
  SynthesisPlan,
  SynthesisResult,
  SynthesisStep,
} from '@dao-of-ink/domain'
import type { AlchemyWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters } from '@dao-of-ink/data'
import { countCharacters } from '@dao-of-ink/domain'
import AlchemyWorker from '@dao-of-ink/infrastructure/src/workers/alchemy-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'

export interface AlchemyTableSlot {
  uid: string
  id: string
  char: string
  pinyin: string
  translation: string
  tier: number
}

export interface AlchemyOutcome {
  status: 'crafted' | 'failed'
  result?: CharacterData
  isNewDiscovery?: boolean
  isComposite?: boolean
  steps?: SynthesisStep[]
  message: string
  timestamp: number
}

export interface AlchemyJournalEntry {
  id: number
  timestamp: string
  result: CharacterData
  inputs: string[]
  steps: SynthesisStep[]
  isNewDiscovery: boolean
  isComposite: boolean
}

const RESERVATION_OWNER = 'alchemy'
const MAX_TABLE_SLOTS = 8
const MAX_JOURNAL_ENTRIES = 20

function formatTime(date: Date): string {
  return date.toTimeString().slice(0, 8)
}

function matchesIngredients(plan: SynthesisPlan, ids: string[]): boolean {
  const counts = countCharacters(ids)

  return plan.ingredients.length === ids.length
    && Object.entries(countCharacters(plan.ingredients)).every(([id, count]) => counts[id] === count)
}

export const useAlchemyStore = defineStore('alchemy', () => {
  const worker = new AlchemyWorker()
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()
  const catalogById = new Map(allCharacters.map(c => [c.id, c]))

  const rpc = createBirpc<AlchemyWorkerAPI>({}, {
    post: data => worker.postMessage(data),
    on: data => worker.addEventListener('message', e => data(e.data)),
  })

  onScopeDispose(() => {
    rpc.$close()
    worker.terminate()
    inventory.release(RESERVATION_OWNER)
  })

  const mode = ref<AlchemyMode>('experiment')
  const tableSlots = ref<AlchemyTableSlot[]>([])
  const selectedRecipeId = ref<string | null>(null)
  const loadedPlan = shallowRef<SynthesisPlan | null>(null)
  const recipes = ref<AlchemyRecipeOverview[]>([])
  const lastOutcome = ref<AlchemyOutcome | null>(null)
  const journal = ref<AlchemyJournalEntry[]>([])
  const isCrafting = ref(false)
  const lastCraftedIngredients = ref<string[]>([])

  let slotSeq = 0
  let journalSeq = 0
  let recipeLoadRevision = 0
  let recipesRevision = 0
  let sessionRevision = 0

  const selectedRecipe = computed(() => {
    if (!selectedRecipeId.value)
      return null

    return recipes.value.find(r => r.character.id === selectedRecipeId.value) ?? null
  })

  const assemblyPlan = computed(() => {
    const recipe = selectedRecipe.value

    if (mode.value !== 'assembly' || !recipe?.isUnlocked)
      return null

    if (loadedPlan.value?.target.id === recipe.character.id
      && matchesIngredients(loadedPlan.value, tableSlots.value.map(slot => slot.id))) {
      return loadedPlan.value
    }

    return recipe.compositePlan
  })

  const isAssemblyPlanOnTable = computed(() => {
    const plan = assemblyPlan.value

    return !!plan?.feasible && matchesIngredients(plan, tableSlots.value.map(slot => slot.id))
  })

  const availableCharacters = computed(() => inventory.entries.filter(item => item.available > 0))

  const availableForAlchemy = computed<Record<string, number>>((previous) => {
    const map: Record<string, number> = {}

    for (const item of allCharacters) {
      const free = inventory.availableQuantity(item.id, RESERVATION_OWNER)

      if (free > 0)
        map[item.id] = free
    }

    // Reservations for this table do not change what the planner can use.
    if (previous && Object.keys(previous).length === Object.keys(map).length
      && Object.entries(map).every(([id, count]) => previous[id] === count)) {
      return previous
    }

    return map
  })

  function syncReservation() {
    if (tableSlots.value.length === 0) {
      inventory.release(RESERVATION_OWNER)

      return
    }

    const needed = countCharacters(tableSlots.value.map(slot => slot.id))
    inventory.reserve(RESERVATION_OWNER, needed)
  }

  async function refreshRecipes() {
    const currentRev = ++recipesRevision
    const unlocked = [...inventory.unlockedCharacters]
    const available = availableForAlchemy.value
    const overview = await rpc.listRecipes(unlocked, available)

    if (currentRev !== recipesRevision)
      return

    recipes.value = overview

    if (selectedRecipeId.value && !overview.some(r => r.character.id === selectedRecipeId.value && r.isUnlocked))
      selectedRecipeId.value = null
  }

  function reconcileTableWithInventory() {
    const used: Record<string, number> = {}
    const kept: AlchemyTableSlot[] = []

    for (const slot of tableSlots.value) {
      const maxFree = inventory.availableQuantity(slot.id, RESERVATION_OWNER)
      const count = used[slot.id] ?? 0

      if (count < maxFree) {
        used[slot.id] = count + 1
        kept.push(slot)
      }
    }

    if (kept.length !== tableSlots.value.length)
      tableSlots.value = kept

    syncReservation()
  }

  watch(() => [inventory.quantities, inventory.isLoaded], () => {
    if (!inventory.isLoaded)
      return

    reconcileTableWithInventory()
  }, { deep: true, immediate: true })

  watch([availableForAlchemy, () => [...inventory.unlockedCharacters], () => inventory.isLoaded], () => {
    if (inventory.isLoaded)
      void refreshRecipes()
  }, { immediate: true })

  watch(() => tableSlots.value.map(s => s.id).join(','), () => {
    syncReservation()
  }, { immediate: true })

  function setMode(nextMode: AlchemyMode) {
    if (isCrafting.value || mode.value === nextMode)
      return

    recipeLoadRevision++
    mode.value = nextMode
    lastOutcome.value = null
  }

  function addToTable(id: string): boolean {
    if (isCrafting.value || tableSlots.value.length >= MAX_TABLE_SLOTS)
      return false

    const info = catalogById.get(id)

    if (!info)
      return false

    if (inventory.availableQuantity(id) <= 0)
      return false

    recipeLoadRevision++
    slotSeq += 1
    tableSlots.value = [
      ...tableSlots.value,
      {
        uid: `slot-${slotSeq}`,
        id: info.id,
        char: info.char,
        pinyin: info.pinyin,
        translation: info.translation,
        tier: info.tier,
      },
    ]
    lastOutcome.value = null

    return true
  }

  function removeFromTable(uid: string) {
    if (isCrafting.value)
      return

    recipeLoadRevision++
    tableSlots.value = tableSlots.value.filter(slot => slot.uid !== uid)
    lastOutcome.value = null
  }

  function clearTable() {
    if (isCrafting.value)
      return

    resetTable()
  }

  function resetTable() {
    recipeLoadRevision++
    loadedPlan.value = null
    tableSlots.value = []
    inventory.release(RESERVATION_OWNER)
    lastOutcome.value = null
  }

  function resetSession() {
    sessionRevision++
    resetTable()
    mode.value = 'experiment'
    selectedRecipeId.value = null
    journal.value = []
    lastCraftedIngredients.value = []
  }

  async function loadRecipeToTable(targetId: string): Promise<boolean> {
    if (isCrafting.value || !recipes.value.some(recipe => recipe.character.id === targetId && recipe.isUnlocked))
      return false

    setMode('assembly')
    selectedRecipeId.value = targetId
    lastOutcome.value = null
    const request = ++recipeLoadRevision
    await inventory.load()
    const plan = await rpc.planSynthesis(targetId, availableForAlchemy.value, true)

    if (request !== recipeLoadRevision || isCrafting.value || !plan?.feasible)
      return false

    if (!inventory.reserve(RESERVATION_OWNER, countCharacters(plan.ingredients)))
      return false

    const nextSlots: AlchemyTableSlot[] = []

    for (const compId of plan.ingredients) {
      const info = catalogById.get(compId)

      if (!info)
        continue

      slotSeq += 1
      nextSlots.push({
        uid: `slot-${slotSeq}`,
        id: info.id,
        char: info.char,
        pinyin: info.pinyin,
        translation: info.translation,
        tier: info.tier,
      })
    }

    tableSlots.value = nextSlots
    loadedPlan.value = plan

    return true
  }

  async function fuse(presentIntermediateSteps: (steps: SynthesisStep[], slots: AlchemyTableSlot[]) => Promise<void>): Promise<AlchemyOutcome | undefined> {
    if (isCrafting.value || tableSlots.value.length < 2)
      return

    const session = sessionRevision
    const slots = tableSlots.value
    const plan = isAssemblyPlanOnTable.value ? assemblyPlan.value : null
    isCrafting.value = true
    lastOutcome.value = null

    try {
      await inventory.load()

      const ingredients = slots.map(slot => slot.id)
      const wasUnlockedBefore = new Set(inventory.unlockedCharacters)
      const result: SynthesisResult = plan
        ? { success: true, result: plan.target, steps: plan.steps, isComposite: plan.isComposite }
        : await rpc.synthesize(ingredients)

      if (session !== sessionRevision)
        return

      if (!result.success) {
        const failedOutcome: AlchemyOutcome = {
          status: 'failed',
          message: mode.value === 'experiment' ? 'Знаки не соединились.' : result.error,
          timestamp: Date.now(),
        }

        lastOutcome.value = failedOutcome

        return failedOutcome
      }

      if (result.isComposite)
        await presentIntermediateSteps(result.steps.slice(0, -1), slots)

      if (session !== sessionRevision)
        return

      const exchanged = await inventory.exchange(ingredients, result.result.id, RESERVATION_OWNER)

      if (session !== sessionRevision)
        return

      if (!exchanged) {
        const failedOutcome: AlchemyOutcome = {
          status: 'failed',
          message: 'Недостаточно свободных экземпляров иероглифов в инвентаре.',
          timestamp: Date.now(),
        }

        lastOutcome.value = failedOutcome

        return failedOutcome
      }

      const isNewDiscovery = !wasUnlockedBefore.has(result.result.id)
      lastCraftedIngredients.value = ingredients
      tableSlots.value = []

      journalSeq += 1
      journal.value = [
        {
          id: journalSeq,
          timestamp: formatTime(new Date()),
          result: result.result,
          inputs: ingredients,
          steps: result.steps,
          isNewDiscovery,
          isComposite: result.isComposite,
        },
        ...journal.value,
      ].slice(0, MAX_JOURNAL_ENTRIES)

      const successOutcome: AlchemyOutcome = {
        status: 'crafted',
        result: result.result,
        isNewDiscovery,
        isComposite: result.isComposite,
        steps: result.steps,
        message: isNewDiscovery
          ? `Открыт новый знак «${result.result.char}» — ${result.result.translation}!`
          : `Создан знак «${result.result.char}» — ${result.result.translation}.`,
        timestamp: Date.now(),
      }

      lastOutcome.value = successOutcome
      await onboarding.onCharacterCrafted(result.result.id)

      return successOutcome
    }
    finally {
      isCrafting.value = false
    }
  }

  async function repeatLastCraft(): Promise<boolean> {
    if (isCrafting.value || lastCraftedIngredients.value.length < 2)
      return false

    clearTable()

    for (const id of lastCraftedIngredients.value) {
      if (!addToTable(id)) {
        clearTable()

        return false
      }
    }

    return true
  }

  function clearOutcome() {
    lastOutcome.value = null
  }

  return {
    mode,
    tableSlots,
    selectedRecipeId,
    selectedRecipe,
    assemblyPlan,
    isAssemblyPlanOnTable,
    recipes,
    availableCharacters,
    lastOutcome,
    journal,
    isCrafting,
    lastCraftedIngredients,
    setMode,
    addToTable,
    removeFromTable,
    clearTable,
    resetSession,
    loadRecipeToTable,
    fuse,
    repeatLastCraft,
    clearOutcome,
  }
})
