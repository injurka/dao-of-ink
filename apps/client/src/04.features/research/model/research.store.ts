import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import type { GridConnection, PuzzleNode } from '@dao-of-ink/domain'
import type { ResearchWorkerAPI } from '@dao-of-ink/infrastructure'
import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import { countCharacters, getStudyChapterCounts, isStudyScrollDiscovered } from '@dao-of-ink/domain'
import ResearchWorker from '@dao-of-ink/infrastructure/src/workers/research-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

export type MysteryScrollStatus = 'locked-merchant' | 'locked-study' | 'missing-components' | 'ready' | 'completed'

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
  const scrollByTargetId = new Map(mysteryScrolls.map(scroll => [scroll.targetCharacterId, scroll]))

  const ownedScrollIds = computed(() => inventory.ownedScrollIds)
  const completedScrollIds = computed(() => inventory.completedScrollIds)
  const unlocked = computed(() => new Set(inventory.unlockedCharacters))
  const chapterCounts = computed(() => getStudyChapterCounts(allCharacters, unlocked.value))

  const ownedScrolls = computed<MysteryScrollData[]>(() => {
    const ownedSet = new Set([...inventory.ownedScrollIds, ...inventory.completedScrollIds])

    return mysteryScrolls.filter(scroll => ownedSet.has(scroll.id))
  })

  const uncompletedOwnedScrolls = computed<MysteryScrollData[]>(() => {
    const completedSet = new Set(inventory.completedScrollIds)

    return mysteryScrolls.filter(scroll => !completedSet.has(scroll.id)
      && (inventory.ownedScrollIds.includes(scroll.id) || isChapterScrollDiscovered(scroll)))
  })

  function isChapterScrollDiscovered(scroll: MysteryScrollData) {
    return isStudyScrollDiscovered(scroll, chapterCounts.value)
  }

  function hasUnlockedComponents(character: CharacterData | undefined): boolean {
    if (!character || character.tier <= 0 || character.components.length < 2)
      return false

    return character.components.every(id => unlocked.value.has(characters.get(id)?.id ?? id))
  }

  function getScrollStatus(scroll: MysteryScrollData): MysteryScrollStatus {
    if (inventory.completedScrollIds.includes(scroll.id))
      return 'completed'

    if (!inventory.ownedScrollIds.includes(scroll.id) && !isChapterScrollDiscovered(scroll))
      return scroll.studyUnlock ? 'locked-study' : 'locked-merchant'

    const target = characters.get(scroll.targetCharacterId)

    if (!hasUnlockedComponents(target))
      return 'missing-components'

    return 'ready'
  }

  const studyableScrolls = computed<MysteryScrollData[]>(() => {
    return mysteryScrolls.filter((scroll) => {
      const status = getScrollStatus(scroll)

      return status === 'ready' || status === 'completed'
    })
  })

  const readyScrolls = computed<MysteryScrollData[]>(() => {
    return mysteryScrolls.filter(scroll => getScrollStatus(scroll) === 'ready')
  })

  const availableScrolls = computed<CharacterData[]>(() => {
    return studyableScrolls.value
      .map(scroll => characters.get(scroll.targetCharacterId))
      .filter((item): item is CharacterData => Boolean(item))
  })

  const availableCharacters = computed(() => inventory.entries.filter(item => item.available > 0))

  const hexSize = ref(38)

  const boardRadius = ref(3)

  const activeScroll = ref<MysteryScrollData | null>(null)

  const activeTargetChar = ref<CharacterData | null>(null)

  const activeWord = computed(() => activeTargetChar.value ? `${activeTargetChar.value.translation} 「${activeTargetChar.value.char}」` : null)

  const activeTargetComponents = computed<CharacterData[]>(() => {
    if (!activeTargetChar.value)
      return []

    return activeTargetChar.value.components
      .map(id => characters.get(id))
      .filter((item): item is CharacterData => Boolean(item))
  })

  const activeGrid = ref<PuzzleNode[]>([])

  const gridConnections = ref<GridConnection[]>([])
  const connectedDistinctCount = ref(0)

  const selectedTablet = ref<string | null>('火')

  const isFinished = ref(false)

  const lastCompletionWasFirstTime = ref(false)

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

    activeScroll.value = null

    activeTargetChar.value = null

    activeGrid.value = []

    gridConnections.value = []
    connectedDistinctCount.value = 0

    isFinished.value = false

    lastCompletionWasFirstTime.value = false

    hoveredNodeId.value = null

    isLoading.value = false

    isEvaluating.value = false

    error.value = null
  }

  function resetSession() {
    clearGrid()
    selectedTablet.value = null
  }

  async function loadCharacterScroll(character: CharacterData, explicitScroll?: MysteryScrollData) {
    clearGrid()

    const request = revision

    isLoading.value = true

    try {
      const board = await rpc.createBoard(character.id)

      if (request !== revision)
        return

      activeScroll.value = explicitScroll ?? scrollByTargetId.get(character.id) ?? null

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

    const priorityPool = readyScrolls.value.length > 0 ? readyScrolls.value : studyableScrolls.value
    const candidates = priorityPool.filter(item => item.targetCharacterId !== activeTargetChar.value?.id)
    const chosen = candidates[0] ?? priorityPool[0]

    if (!chosen) {
      clearGrid()

      return
    }

    const target = characters.get(chosen.targetCharacterId)

    if (target)
      await loadCharacterScroll(target, chosen)
  }

  function loadScroll(scroll: MysteryScrollData) {
    const status = getScrollStatus(scroll)

    if (status !== 'ready' && status !== 'completed')
      return Promise.resolve()

    const character = characters.get(scroll.targetCharacterId)

    return character ? loadCharacterScroll(character, scroll) : Promise.resolve()
  }

  async function evaluate() {
    const request = ++revision

    const nodes = activeGrid.value.map(node => ({ ...node }))

    isEvaluating.value = true

    try {
      const result = await rpc.evaluate(nodes, activeScroll.value?.studyUnlock?.minDistinctTablets)

      if (request !== revision)
        return

      gridConnections.value = result.connections
      connectedDistinctCount.value = result.connectedDistinctCount

      error.value = null

      const target = activeTargetChar.value
      const currentScroll = activeScroll.value ?? (target ? scrollByTargetId.get(target.id) : undefined)

      if (result.isFinished && target) {
        isFinished.value = true

        const wasAlreadyCompleted = currentScroll ? inventory.completedScrollIds.includes(currentScroll.id) : true
        const committed = currentScroll
          ? await inventory.completeScroll(
              currentScroll.id,
              placedIds(nodes),
              target.id,
              reservationOwner,
            )
          : await inventory.exchange(placedIds(nodes), target.id, reservationOwner)

        if (request !== revision)
          return

        if (!committed) {
          isFinished.value = false

          error.value = 'Недостаточно экземпляров для завершения свитка'
        }
        else {
          lastCompletionWasFirstTime.value = !wasAlreadyCompleted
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
    activeScroll,
    activeTargetChar,
    activeTargetComponents,
    activeWord,
    activeGrid,
    gridConnections,
    connectedDistinctCount,
    selectedTablet,
    isFinished,
    lastCompletionWasFirstTime,
    ownedScrollIds,
    completedScrollIds,
    ownedScrolls,
    uncompletedOwnedScrolls,
    readyScrolls,
    studyableScrolls,
    hoveredNodeId,
    isLoading,
    isEvaluating,
    error,
    availableScrolls,
    availableCharacters,
    getScrollStatus,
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
