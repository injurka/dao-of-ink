import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import type { GridConnection, PuzzleNode } from '@dao-of-ink/domain'
import type { ResearchWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters } from '@dao-of-ink/data'
import { countCharacters } from '@dao-of-ink/domain'
import ResearchWorker from '@dao-of-ink/infrastructure/src/workers/research-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

export const useResearchStore = defineStore('research', () => {
  const inventory = useInventoryStore()

  const reservationOwner = 'research'

  const worker = new ResearchWorker()

  const rpc = createBirpc<ResearchWorkerAPI>({}, {
    post: data => worker.postMessage(data),
    on: data => worker.addEventListener('message', event => data(event.data)),
  })

  onScopeDispose(() => {
    rpc.$close()

    worker.terminate()

    inventory.release(reservationOwner)
  })

  const characters = new Map(allCharacters.flatMap(item => [[item.id, item], [item.char, item]] as const))

  const availableScrolls = computed(() => allCharacters.filter(item => item.tier > 0 && item.components.length >= 2 && item.components.every(id => inventory.unlockedCharacters.includes(characters.get(id)?.id ?? id))))

  const availableCharacters = computed(() => inventory.entries.filter(item => item.available > 0))

  const hexSize = ref(38)

  const boardRadius = ref(3)

  const activeTargetChar = ref<CharacterData | null>(null)

  const activeWord = computed(() => activeTargetChar.value ? `${activeTargetChar.value.translation} 「${activeTargetChar.value.char}」` : null)

  const activeGrid = ref<PuzzleNode[]>([])

  const gridConnections = ref<GridConnection[]>([])

  const selectedTablet = ref<string | null>('火')

  const isFinished = ref(false)

  const completedScrollIds = ref<string[]>([])

  const hoveredNodeId = ref<string | null>(null)

  const isLoading = ref(false)

  const isEvaluating = ref(false)

  const error = ref<string | null>(null)

  let revision = 0

  function placedIds(nodes = activeGrid.value) {
    return nodes.filter(node => node.type === 'empty' && node.character).map(node => characters.get(node.character!)!.id)
  }

  watch(() => inventory.quantities, () => {
    if (isFinished.value)
      return

    const used: Record<string, number> = {}

    let changed = false

    for (const node of activeGrid.value) {
      if (node.type !== 'empty' || !node.character)
        continue

      const id = characters.get(node.character)?.id

      if (!id || (used[id] ?? 0) >= inventory.availableQuantity(id, reservationOwner)) {
        node.character = undefined

        changed = true
      }
      else {
        used[id] = (used[id] ?? 0) + 1
      }
    }

    inventory.reserve(reservationOwner, used)

    if (changed)
      void evaluate()
  })

  watch(availableCharacters, (items) => {
    if (!items.some(item => item.char === selectedTablet.value))
      selectedTablet.value = null
  })

  function clearGrid() {
    inventory.release(reservationOwner)

    revision++

    activeTargetChar.value = null

    activeGrid.value = []

    gridConnections.value = []

    isFinished.value = false

    hoveredNodeId.value = null

    isLoading.value = false

    isEvaluating.value = false

    error.value = null
  }

  function resetSession() {
    clearGrid()
    completedScrollIds.value = []
    selectedTablet.value = null
  }

  async function loadCharacterScroll(character: CharacterData) {
    clearGrid()

    const request = revision

    isLoading.value = true

    try {
      const board = await rpc.createBoard(character.id)

      if (request !== revision)
        return

      activeTargetChar.value = character

      activeGrid.value = board.nodes

      boardRadius.value = board.radius

      hexSize.value = board.hexSize
    }
    catch (cause) {
      if (request === revision)
        error.value = cause instanceof Error ? cause.message : 'Не удалось открыть свиток'
    }
    finally {
      if (request === revision)
        isLoading.value = false
    }
  }

  async function loadRandomScroll() {
    await inventory.load()

    const candidates = availableScrolls.value.filter(item => item.id !== activeTargetChar.value?.id)

    const target = candidates[Math.floor(Math.random() * candidates.length)] ?? availableScrolls.value[0]

    return target ? loadCharacterScroll(target) : Promise.resolve()
  }

  function loadScroll(scroll: MysteryScrollData) {
    const character = characters.get(scroll.targetCharacterId)

    return character ? loadCharacterScroll(character) : Promise.resolve()
  }

  async function evaluate() {
    const request = ++revision

    const nodes = activeGrid.value.map(node => ({ ...node }))

    isEvaluating.value = true

    try {
      const result = await rpc.evaluate(nodes)

      if (request !== revision)
        return

      gridConnections.value = result.connections

      error.value = null

      const target = activeTargetChar.value

      if (result.isFinished && target) {
        isFinished.value = true

        const committed = await inventory.exchange(placedIds(nodes), target.id, reservationOwner)

        if (committed && !completedScrollIds.value.includes(target.id))
          completedScrollIds.value.push(target.id)

        if (request !== revision)
          return

        if (!committed) {
          isFinished.value = false

          error.value = 'Недостаточно экземпляров для завершения свитка'
        }
      }
    }
    catch (cause) {
      if (request === revision)
        error.value = cause instanceof Error ? cause.message : 'Не удалось проверить связи'
    }
    finally {
      if (request === revision)
        isEvaluating.value = false
    }
  }

  function handleNodeDrop(symbol: string, node: PuzzleNode) {
    const current = activeGrid.value.find(item => item.id === node.id)

    const character = characters.get(symbol)

    if (!current || current.type !== 'empty' || isFinished.value || isLoading.value || !inventory.isLoaded || !character)
      return null

    const next = activeGrid.value.map(item => item.id === current.id ? { ...item, character: character.char } : item)

    if (!inventory.reserve(reservationOwner, countCharacters(placedIds(next))))
      return null

    current.character = character.char

    void evaluate()

    return 'place' as const
  }

  function handleNodeClick(node: PuzzleNode) {
    const current = activeGrid.value.find(item => item.id === node.id)

    if (!current || current.type !== 'empty' || isFinished.value || isLoading.value)
      return null

    if (current.character) {
      current.character = undefined

      inventory.reserve(reservationOwner, countCharacters(placedIds()))

      void evaluate()

      return 'remove' as const
    }

    return selectedTablet.value ? handleNodeDrop(selectedTablet.value, current) : null
  }

  return {
    hexSize,
    boardRadius,
    activeTargetChar,
    activeWord,
    activeGrid,
    gridConnections,
    selectedTablet,
    isFinished,
    completedScrollIds,
    hoveredNodeId,
    isLoading,
    isEvaluating,
    error,
    availableScrolls,
    availableCharacters,
    loadCharacterScroll,
    loadScroll,
    loadRandomScroll,
    initGrid: loadRandomScroll,
    clearGrid,
    resetSession,
    handleNodeDrop,
    handleNodeClick,
  }
})
