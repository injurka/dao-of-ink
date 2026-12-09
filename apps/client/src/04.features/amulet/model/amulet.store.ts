import type { CharacterData } from '@dao-of-ink/data'
import type { AmuletValidationResult, CraftedAmulet, SpellFormulaId } from '@dao-of-ink/domain'
import { allCharacters } from '@dao-of-ink/data'
import { countCharacters, createCraftedAmulet, getSpellFormulaById, MAX_AMULET_SLOTS, SPELL_FORMULAS, validateAmuletSentence } from '@dao-of-ink/domain'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

export interface AmuletSlotItem {
  slotId: number
  character: CharacterData
}

const RESERVATION_OWNER = 'amulet'

export const useAmuletStore = defineStore('amulet', () => {
  const inventory = useInventoryStore()
  const catalogById = new Map(allCharacters.map(c => [c.id, c]))

  const selectedFormulaId = ref<SpellFormulaId | null>()
  const slots = ref<AmuletSlotItem[]>([])
  const isSealing = ref(false)
  const lastSealedAmulet = ref<CraftedAmulet | null>(null)

  let slotSeq = 0

  onScopeDispose(() => {
    inventory.release(RESERVATION_OWNER)
  })

  const selectedFormula = computed(() => {
    return selectedFormulaId.value ? getSpellFormulaById(selectedFormulaId.value) ?? null : null
  })

  const maxSlots = computed(() => {
    return selectedFormula.value?.slots.length ?? MAX_AMULET_SLOTS
  })

  const slotCharacterIds = computed(() => slots.value.map(slot => slot.character.id))

  const validation = computed<AmuletValidationResult>(() => {
    return validateAmuletSentence(slotCharacterIds.value, selectedFormulaId.value ?? null, allCharacters)
  })

  const ownedFormulas = computed(() => {
    return SPELL_FORMULAS.filter(formula => inventory.ownedFormulaIds.includes(formula.id))
  })

  function syncReservation() {
    if (slots.value.length === 0) {
      inventory.release(RESERVATION_OWNER)

      return
    }

    inventory.reserve(RESERVATION_OWNER, countCharacters(slotCharacterIds.value))
  }

  watch(() => inventory.quantities, () => {
    if (slots.value.length === 0)
      return

    const used: Record<string, number> = {}
    const kept: AmuletSlotItem[] = []

    for (const item of slots.value) {
      const id = item.character.id
      const avail = inventory.availableQuantity(id, RESERVATION_OWNER)

      if ((used[id] ?? 0) < avail) {
        used[id] = (used[id] ?? 0) + 1
        kept.push(item)
      }
    }

    if (kept.length !== slots.value.length)
      slots.value = kept

    syncReservation()
  }, { deep: true })

  watch(() => inventory.ownedFormulaIds, (owned) => {
    if (selectedFormulaId.value && !owned.includes(selectedFormulaId.value))
      resetSession()
  })

  function selectFormula(formulaId: SpellFormulaId | null) {
    if (isSealing.value || selectedFormulaId.value === formulaId)
      return

    if (formulaId !== null && !inventory.ownedFormulaIds.includes(formulaId))
      return

    selectedFormulaId.value = formulaId
    lastSealedAmulet.value = null

    if (slots.value.length > maxSlots.value) {
      slots.value = slots.value.slice(0, maxSlots.value)
      syncReservation()
    }
  }

  function addCharacterToScroll(characterId: string): boolean {
    if (selectedFormulaId.value === undefined || isSealing.value || slots.value.length >= maxSlots.value)
      return false

    const character = catalogById.get(characterId)

    if (!character)
      return false

    const nextIds = [...slotCharacterIds.value, characterId]

    if (!inventory.reserve(RESERVATION_OWNER, countCharacters(nextIds)))
      return false

    slotSeq += 1
    slots.value = [...slots.value, { slotId: slotSeq, character }]
    lastSealedAmulet.value = null

    return true
  }

  function removeSlot(slotId: number) {
    if (isSealing.value)
      return

    slots.value = slots.value.filter(item => item.slotId !== slotId)
    syncReservation()
  }

  function clearScroll() {
    slots.value = []
    inventory.release(RESERVATION_OWNER)
    lastSealedAmulet.value = null
  }

  async function sealAmulet(): Promise<CraftedAmulet | null> {
    if (isSealing.value || !validation.value.valid)
      return null

    isSealing.value = true

    try {
      const uniqueId = `AMU-${Date.now()}-${Math.floor(Math.random() * 10000)}`
      const amulet = createCraftedAmulet(
        validation.value,
        slotCharacterIds.value,
        inventory.day,
        uniqueId,
      )

      if (!amulet)
        return null

      const ok = await inventory.craftAmulet(amulet, slotCharacterIds.value, RESERVATION_OWNER)

      if (!ok)
        return null

      slots.value = []
      lastSealedAmulet.value = amulet

      return amulet
    }
    finally {
      isSealing.value = false
    }
  }

  function resetSession() {
    clearScroll()
    selectedFormulaId.value = undefined
  }

  return {
    selectedFormulaId,
    selectedFormula,
    maxSlots,
    slots,
    validation,
    ownedFormulas,
    isSealing,
    lastSealedAmulet,
    selectFormula,
    addCharacterToScroll,
    removeSlot,
    clearScroll,
    sealAmulet,
    resetSession,
  }
})
