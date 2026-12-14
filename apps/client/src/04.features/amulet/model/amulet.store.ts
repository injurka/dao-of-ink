import type { CharacterData } from '@dao-of-ink/data'
import type { AmuletValidationResult, CraftedAmulet, SlotGuide, SpellFormulaId } from '@dao-of-ink/domain'
import { allCharacters, lexicon } from '@dao-of-ink/data'
import { buildFormulaGuide, countCharacters, createCraftedAmulet, FIRST_AMULET_CHARACTERS, getLexemeCharacters, getSpellFormulaById, MAX_AMULET_SLOTS, slotGuide, slotMaxWidth, slotMinWidth, SPELL_FORMULAS, validateAmuletLayout } from '@dao-of-ink/domain'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

type Draft = (CharacterData | null)[]

const RESERVATION_OWNER = 'amulet'
const catalogById = new Map(allCharacters.map(character => [character.id, character]))

export const useAmuletStore = defineStore('amulet', () => {
  const inventory = useInventoryStore()
  const selectedFormulaId = ref<SpellFormulaId | null>()
  const draft = ref<Draft>([])
  const isSealing = ref(false)
  const lastSealedAmulet = ref<CraftedAmulet | null>(null)
  const freePreview = ref<AmuletValidationResult | null>(null)

  const selectedFormula = computed(() => selectedFormulaId.value ? getSpellFormulaById(selectedFormulaId.value) : null)
  const stencilCells = computed(() => selectedFormula.value?.slots.flatMap(slot =>
    Array.from({ length: slotMaxWidth(slot) }, (_, offset) => ({ slot, offset }))) ?? [])
  const maxSlots = computed(() => selectedFormula.value ? stencilCells.value.length : MAX_AMULET_SLOTS)
  const slots = computed(() => Array.from({ length: maxSlots.value }, (_, index) => draft.value[index] ?? null))
  const canSeal = computed(() => {
    if (selectedFormulaId.value === undefined || freePreview.value?.valid || lastSealedAmulet.value)
      return false

    if (inventory.progressionStep?.id === 'ch0-step08')
      return selectedFormulaId.value === 'F-svo' && FIRST_AMULET_CHARACTERS.every((id, index) => slots.value[index]?.id === id)

    if (selectedFormula.value) {
      return stencilCells.value.every(({ slot, offset }, index) => {
        if (offset >= slotMinWidth(slot))
          return !slots.value[index] || Boolean(slots.value[index - 1])

        return Boolean(slots.value[index] || slot.optional)
      })
    }

    const last = slots.value.findLastIndex(Boolean)

    return last >= 2 && slots.value.slice(0, last + 1).every(Boolean)
  })
  const visualTier = computed(() => {
    const ids = lastSealedAmulet.value?.characterIds ?? getCharacterIds(slots.value)

    return Math.min(3, Math.max(0, ...ids.map(id => catalogById.get(id)?.tier ?? 0)))
  })
  const ownedFormulas = computed(() => SPELL_FORMULAS.filter(formula => inventory.ownedFormulaIds.includes(formula.id)))
  const phraseGuides = computed(() => {
    const formulas = inventory.isCampaignComplete ? SPELL_FORMULAS : ownedFormulas.value

    return formulas.map(formula => buildFormulaGuide(formula, {
      knownCharacterIds: inventory.isCampaignComplete ? undefined : inventory.unlockedCharacters,
      phraseLimit: 2,
    }))
  })
  const phraseLexicon = computed(() => {
    if (inventory.isCampaignComplete)
      return lexicon

    const known = new Set(inventory.unlockedCharacters)

    return lexicon.filter(word => getLexemeCharacters(word, known))
  })
  const slotGuides = computed<SlotGuide[]>(() => {
    const formula = selectedFormula.value

    if (!formula)
      return []

    const draftIds = slots.value.map(character => character?.id ?? null)

    return formula.slots.map((_, index) =>
      slotGuide(
        formula,
        index,
        draftIds,
        inventory.unlockedCharacters,
      ))
  })

  function getCharacterIds(characters: Draft) {
    return characters.flatMap(character => character ? [character.id] : [])
  }

  function setDraft(next: Draft) {
    const ids = getCharacterIds(next)

    if (!ids.length)
      inventory.release(RESERVATION_OWNER)
    else if (!inventory.reserve(RESERVATION_OWNER, countCharacters(ids)))
      return false

    draft.value = next
    freePreview.value = null

    return true
  }

  watch(() => inventory.quantities, () => {
    if (isSealing.value || !draft.value.length)
      return

    const used: Record<string, number> = {}

    setDraft(draft.value.map((character) => {
      if (!character)
        return null

      const { id } = character
      const count = (used[id] ?? 0) + 1

      if (count > inventory.availableQuantity(id, RESERVATION_OWNER))
        return null

      used[id] = count

      return character
    }))
  }, { deep: true })

  watch(() => inventory.ownedFormulaIds, (owned) => {
    if (selectedFormulaId.value && !owned.includes(selectedFormulaId.value))
      resetSession()
  })

  function selectFormula(formulaId: SpellFormulaId | null) {
    if (isSealing.value || (formulaId !== null && !inventory.ownedFormulaIds.includes(formulaId)))
      return false

    if (selectedFormulaId.value !== formulaId || lastSealedAmulet.value) {
      selectedFormulaId.value = formulaId
      clearScroll()
    }

    return true
  }

  function placeCharacter(characterId: string, index: number, from?: number) {
    const character = catalogById.get(characterId)

    if (!character || isSealing.value || lastSealedAmulet.value || selectedFormulaId.value === undefined || index < 0 || index >= maxSlots.value)
      return false

    const next = slots.value.slice()

    if (from !== undefined) {
      if (next[from]?.id !== characterId)
        return false

      next[from] = next[index]
    }

    next[index] = character

    return setDraft(next)
  }

  function removeCharacter(index: number) {
    if (isSealing.value || !slots.value[index])
      return false

    const next = slots.value.slice()
    next[index] = null

    return setDraft(next)
  }

  function clearScroll() {
    if (isSealing.value)
      return

    setDraft([])
    lastSealedAmulet.value = null
    freePreview.value = null
  }

  async function checkFreePhrase(): Promise<AmuletValidationResult | null> {
    if (selectedFormulaId.value !== null || !canSeal.value || isSealing.value)
      return null

    const validation = validateAmuletLayout(
      slots.value.map(character => character?.id ?? null),
      null,
      allCharacters,
      inventory.isCampaignComplete ? undefined : inventory.ownedFormulaIds,
      { mode: 'free' },
    )

    if (validation.valid && validation.matchedFormula) {
      isSealing.value = true

      try {
        await inventory.recordPhrase({
          text: validation.text,
          pinyin: validation.pinyin,
          translation: validation.translation,
          formulaId: validation.matchedFormula.id,
          formulaTitle: validation.matchedFormula.title,
          characterIds: getCharacterIds(slots.value),
          source: 'free',
        })
      }
      finally {
        isSealing.value = false
      }
    }

    freePreview.value = validation

    return validation
  }

  async function sealAmulet(): Promise<CraftedAmulet | { burned: true, feedback: string } | null> {
    if (isSealing.value || !canSeal.value || selectedFormulaId.value === null)
      return null

    const validation = validateAmuletLayout(
      slots.value.map(character => character?.id ?? null),
      selectedFormulaId.value ?? null,
      allCharacters,
      inventory.ownedFormulaIds,
      { layout: 'stencil' },
    )

    const ingredients = getCharacterIds(slots.value)
    const crafted = createCraftedAmulet(
      validation,
      ingredients,
      inventory.day,
      `AMU-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    )

    isSealing.value = true

    try {
      if (!crafted) {
        if (!inventory.consumeAvailableCharacters(ingredients, RESERVATION_OWNER))
          return null

        setDraft([])
        await inventory.save()

        return {
          burned: true,
          feedback: validation.sageFeedback || 'Фраза не запечаталась. Таблички сгорели.',
        }
      }

      if (!await inventory.craftAmulet(crafted, ingredients, RESERVATION_OWNER))
        return null

      lastSealedAmulet.value = crafted

      return crafted
    }
    finally {
      if (crafted && inventory.craftedAmulets.some(item => item.id === crafted.id))
        setDraft([])

      isSealing.value = false

      if (selectedFormulaId.value && !inventory.ownedFormulaIds.includes(selectedFormulaId.value))
        resetSession()
    }
  }

  function resetSession() {
    if (isSealing.value)
      return

    clearScroll()
    selectedFormulaId.value = undefined
  }

  onScopeDispose(() => inventory.release(RESERVATION_OWNER))

  return {
    selectedFormulaId,
    selectedFormula,
    maxSlots,
    slots,
    stencilCells,
    slotGuides,
    freePreview,
    canSeal,
    visualTier,
    ownedFormulas,
    phraseGuides,
    phraseLexicon,
    isSealing,
    lastSealedAmulet,
    selectFormula,
    placeCharacter,
    removeCharacter,
    clearScroll,
    checkFreePhrase,
    sealAmulet,
    resetSession,
  }
})
