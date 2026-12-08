import type { CharacterData } from '@dao-of-ink/data'
import type {
  AlchemyMode,
  AlchemyRecipeOverview,
  SynthesisStep,
  TableAnalysis,
} from '@dao-of-ink/domain'
import type { AlchemyWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters } from '@dao-of-ink/data'
import { countCharacters } from '@dao-of-ink/domain'
import AlchemyWorker from '@dao-of-ink/infrastructure/src/workers/alchemy-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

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

export const useAlchemyStore = defineStore('alchemy', () => {
  const worker = new AlchemyWorker()
  const inventory = useInventoryStore()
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
  const tableAnalysis = ref<TableAnalysis | null>(null)
  const recipes = ref<AlchemyRecipeOverview[]>([])
  const lastOutcome = ref<AlchemyOutcome | null>(null)
  const journal = ref<AlchemyJournalEntry[]>([])
  const isCrafting = ref(false)
  const lastCraftedIngredients = ref<string[]>([])

  let slotSeq = 0
  let journalSeq = 0
  let analysisRevision = 0
  let recipesRevision = 0
  let sessionRevision = 0

  const selectedRecipe = computed(() => {
    if (!selectedRecipeId.value)
      return null

    return recipes.value.find(r => r.character.id === selectedRecipeId.value) ?? null
  })

  const availableCharacters = computed(() => inventory.entries.filter(item => item.available > 0))

  function availableForAlchemy(): Record<string, number> {
    const map: Record<string, number> = {}

    for (const item of allCharacters) {
      const free = inventory.availableQuantity(item.id, RESERVATION_OWNER)

      if (free > 0)
        map[item.id] = free
    }

    return map
  }

  function syncReservation() {
    if (tableSlots.value.length === 0) {
      inventory.release(RESERVATION_OWNER)

      return
    }

    const needed = countCharacters(tableSlots.value.map(slot => slot.id))
    inventory.reserve(RESERVATION_OWNER, needed)
  }

  async function refreshAnalysis() {
    const currentRev = ++analysisRevision
    const ids = tableSlots.value.map(slot => slot.id)
    const unlocked = [...inventory.unlockedCharacters]
    const analysis = await rpc.analyzeTable(ids, unlocked)

    if (currentRev !== analysisRevision)
      return

    tableAnalysis.value = analysis
  }

  async function refreshRecipes() {
    const currentRev = ++recipesRevision
    const unlocked = [...inventory.unlockedCharacters]
    const available = availableForAlchemy()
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

  watch(() => [inventory.quantities, inventory.unlockedCharacters, inventory.isLoaded], () => {
    if (!inventory.isLoaded)
      return

    reconcileTableWithInventory()
    void refreshRecipes()
    void refreshAnalysis()
  }, { deep: true, immediate: true })

  watch(() => tableSlots.value.map(s => s.id).join(','), () => {
    syncReservation()
    void refreshAnalysis()
  }, { immediate: true })

  function setMode(nextMode: AlchemyMode) {
    mode.value = nextMode
    lastOutcome.value = null

    if (nextMode !== 'experiment' && !selectedRecipeId.value) {
      const firstUnlocked = recipes.value.find(r => r.isUnlocked)

      if (firstUnlocked)
        selectedRecipeId.value = firstUnlocked.character.id
    }
  }

  function selectRecipe(id: string | null) {
    if (id && !recipes.value.some(r => r.character.id === id && r.isUnlocked))
      return

    selectedRecipeId.value = id
  }

  function addToTable(id: string): boolean {
    if (isCrafting.value || tableSlots.value.length >= MAX_TABLE_SLOTS)
      return false

    const info = catalogById.get(id)

    if (!info)
      return false

    if (inventory.availableQuantity(id) <= 0)
      return false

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

    tableSlots.value = tableSlots.value.filter(slot => slot.uid !== uid)
    lastOutcome.value = null
  }

  function clearTable() {
    if (isCrafting.value)
      return

    tableSlots.value = []
    inventory.release(RESERVATION_OWNER)
    lastOutcome.value = null
  }

  function resetSession() {
    sessionRevision++
    clearTable()
    mode.value = 'experiment'
    selectedRecipeId.value = null
    journal.value = []
    lastCraftedIngredients.value = []
  }

  async function loadRecipeToTable(targetId: string, preferComposite = false): Promise<{ ok: boolean, message?: string }> {
    if (isCrafting.value)
      return { ok: false, message: 'Слияние уже выполняется' }

    const request = sessionRevision
    await inventory.load()
    const available = availableForAlchemy()
    const plan = await rpc.planSynthesis(targetId, available, preferComposite)

    if (request !== sessionRevision)
      return { ok: false }

    if (!plan)
      return { ok: false, message: 'Рецепт не найден' }

    if (!plan.feasible) {
      const missingText = Object.entries(plan.missing)
        .map(([id, count]) => `${catalogById.get(id)?.char ?? id} ×${count}`)
        .join(', ')

      lastOutcome.value = {
        status: 'failed',
        message: `Не хватает табличек для синтеза: ${missingText}. Пополните запас в каллиграфии.`,
        timestamp: Date.now(),
      }

      return { ok: false, message: lastOutcome.value.message }
    }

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
    selectedRecipeId.value = targetId
    lastOutcome.value = null

    return { ok: true }
  }

  async function fuse(): Promise<AlchemyOutcome> {
    if (isCrafting.value) {
      return {
        status: 'failed',
        message: 'Крафт уже выполняется',
        timestamp: Date.now(),
      }
    }

    isCrafting.value = true

    try {
      await inventory.load()

      const ingredients = tableSlots.value.map(slot => slot.id)
      const wasUnlockedBefore = new Set(inventory.unlockedCharacters)
      const result = await rpc.synthesize(ingredients)

      if (!result.success) {
        const failedOutcome: AlchemyOutcome = {
          status: 'failed',
          message: result.error,
          timestamp: Date.now(),
        }

        lastOutcome.value = failedOutcome

        return failedOutcome
      }

      const exchanged = await inventory.exchange(ingredients, result.result.id, RESERVATION_OWNER)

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
      void refreshRecipes()
      void refreshAnalysis()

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
    tableAnalysis,
    recipes,
    availableCharacters,
    lastOutcome,
    journal,
    isCrafting,
    lastCraftedIngredients,
    setMode,
    selectRecipe,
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
