import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import type { CompletedScrollSolution, GridConnection, PuzzleNode, ResearchBoard } from '@dao-of-ink/domain'
import type { ResearchWorkerAPI } from '@dao-of-ink/infrastructure'
import type { ScrollMapNodeView } from '../types'
import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import {
  buildScrollWorldMap,
  countCharacters,
  getStudyChapterCounts,
  hasUnlockedStudyComponents,
  isCompositeStudyTarget,
  isStudyScrollDiscovered,
  ORIGIN_SCROLL_ID,
} from '@dao-of-ink/domain'
import ResearchWorker from '@dao-of-ink/infrastructure/src/workers/research-worker?worker'
import { createBirpc } from 'birpc'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { SANCTUARY_NODE_ID } from '../types'

export type MysteryScrollStatus = 'locked-merchant' | 'locked-study' | 'missing-components' | 'ready' | 'completed'

export const useResearchStore = defineStore('research', () => {
  const inventory = useInventoryStore()

  const reservationOwner = 'research'

  let worker: Worker | null = null
  let researchRpc: ReturnType<typeof createBirpc<ResearchWorkerAPI>> | null = null

  function ensureRpc() {
    if (!researchRpc) {
      worker = new ResearchWorker()
      researchRpc = createBirpc<ResearchWorkerAPI>({}, {
        post: data => worker?.postMessage(data),
        on: data => worker?.addEventListener('message', event => data(event.data)),
      })
    }

    return researchRpc
  }

  onScopeDispose(() => {
    researchRpc?.$close()
    worker?.terminate()
    inventory.release(reservationOwner)
  })

  const characters = new Map(allCharacters.flatMap(item => [[item.id, item], [item.char, item]] as const))
  const scrollById = new Map(mysteryScrolls.map(scroll => [scroll.id, scroll]))
  const scrollByTargetId = new Map(mysteryScrolls.map(scroll => [scroll.targetCharacterId, scroll]))

  const ownedScrollIds = computed(() => inventory.ownedScrollIds)
  const completedScrollIds = computed(() => inventory.completedScrollIds)
  const isFreeSynthesisUnlocked = computed(() => inventory.isFreeSynthesisUnlocked)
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
    if (!isCompositeStudyTarget(character) || !inventory.canSynthesizeCharacter(character.id))
      return false

    return hasUnlockedStudyComponents(character, unlocked.value, characters)
  }

  function canStudyCharacterScroll(character: CharacterData | undefined): boolean {
    if (!isCompositeStudyTarget(character))
      return false

    const mystery = scrollByTargetId.get(character.id)

    if (mystery) {
      const status = getScrollStatus(mystery)

      return status === 'ready'
    }

    return isFreeSynthesisUnlocked.value && hasUnlockedComponents(character)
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

  const readyScrolls = computed<MysteryScrollData[]>(() => {
    return mysteryScrolls.filter(scroll => getScrollStatus(scroll) === 'ready')
  })

  const compositeStudyEntries = computed(() => {
    if (!isFreeSynthesisUnlocked.value)
      return []

    return allCharacters
      .filter(character => !scrollByTargetId.has(character.id) && hasUnlockedComponents(character))
      .map(character => ({ character, isUnlocked: unlocked.value.has(character.id) }))
      .sort((a, b) => Number(a.isUnlocked) - Number(b.isUnlocked) || a.character.tier - b.character.tier)
  })

  const availableScrolls = computed<CharacterData[]>(() => {
    return readyScrolls.value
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
  const lastCompletedNodeId = ref<string | null>(null)
  const hoveredNodeId = ref<string | null>(null)
  const isLoading = ref(false)
  const isEvaluating = ref(false)
  const error = ref<string | null>(null)

  const selectedMapNodeId = ref<string | null>(null)
  const focusTargetId = ref<string | null>(null)
  const focusRequestSeq = ref(0)
  const recentlyRevealedIds = ref<string[]>([])
  const fallbackSolutions = shallowRef<Record<string, CompletedScrollSolution>>({})
  const boardPreviews = shallowRef<Record<string, ResearchBoard>>({})

  const pendingFallbackIds = new Set<string>()
  const pendingPreviewIds = new Set<string>()
  const layouts = new Map<string, number>()

  // Превью и открытое поле используют одну раскладку, даже если запросы идут одновременно.
  function layoutFor(id: string) {
    if (!layouts.has(id))
      layouts.set(id, Math.floor(Math.random() * 1_000_000))

    return layouts.get(id)!
  }

  let revision = 0

  const worldMap = computed(() => buildScrollWorldMap({
    scrolls: mysteryScrolls,
    getStatus: input => getScrollStatus(scrollById.get(input.id) ?? input as MysteryScrollData),
  }))

  const worldNodeViews = computed<ScrollMapNodeView[]>(() => {
    const savedMap = inventory.completedScrollSolutions
    const fallbackMap = fallbackSolutions.value
    const previewMap = boardPreviews.value
    const seenSet = new Set(inventory.revealedScrollMapIds)
    const animatingSet = new Set(recentlyRevealedIds.value)

    return worldMap.value.nodes.flatMap((node) => {
      const scroll = scrollById.get(node.scrollId)
      const target = characters.get(node.targetCharacterId)

      if (!scroll || !target)
        return []

      const isCompleted = node.status === 'completed'
      const solution = isCompleted
        ? (savedMap[scroll.id] ?? fallbackMap[scroll.id] ?? null)
        : null
      const isNewlyRevealed = node.fogState === 'revealed'
        && (animatingSet.has(scroll.id) || !seenSet.has(scroll.id))

      return [{
        ...node,
        scroll,
        target,
        isActive: activeScroll.value?.id === scroll.id,
        isSelected: selectedMapNodeId.value === node.id,
        isNewlyRevealed,
        solution,
        previewBoard: node.status === 'ready' ? (previewMap[scroll.id] ?? null) : null,
        chapterOpenedCount: scroll.studyUnlock ? (chapterCounts.value.get(scroll.studyUnlock.level) ?? 0) : 0,
      }]
    })
  })

  const worldNodeById = computed(() => new Map(worldNodeViews.value.map(node => [node.id, node])))
  const selectedNodeView = computed<ScrollMapNodeView | null>(() => {
    if (!selectedMapNodeId.value || selectedMapNodeId.value === SANCTUARY_NODE_ID)
      return null

    return worldNodeById.value.get(selectedMapNodeId.value) ?? null
  })
  const isSanctuaryActive = computed(() => !activeScroll.value && activeTargetChar.value !== null)

  function requestFocus(nodeId: string) {
    focusTargetId.value = nodeId
    focusRequestSeq.value++
  }

  function hydrateVisibleMapBoards() {
    for (const node of worldNodeViews.value) {
      if (node.status === 'completed' && !node.solution && !pendingFallbackIds.has(node.scrollId)) {
        pendingFallbackIds.add(node.scrollId)
        void ensureRpc().createFallbackSolution(node.targetCharacterId, node.scroll.useComponentSlots ?? false, node.scroll.chapter).then((solution) => {
          fallbackSolutions.value = {
            ...fallbackSolutions.value,
            [node.scrollId]: solution,
          }
        }).catch(() => {}).finally(() => {
          pendingFallbackIds.delete(node.scrollId)
        })
      }

      if (node.status === 'ready' && !node.previewBoard && !pendingPreviewIds.has(node.scrollId)) {
        pendingPreviewIds.add(node.scrollId)
        const layout = layoutFor(node.targetCharacterId)
        void ensureRpc().createBoard(
          node.targetCharacterId,
          node.scroll.useComponentSlots ?? false,
          node.scroll.chapter,
          layout,
        ).then((board) => {
          if (layouts.get(node.targetCharacterId) !== layout)
            return

          boardPreviews.value = {
            ...boardPreviews.value,
            [node.scrollId]: board,
          }
        }).catch(() => {}).finally(() => {
          pendingPreviewIds.delete(node.scrollId)
        })
      }
    }
  }

  function acknowledgeNewlyRevealed(): string[] {
    const seenSet = new Set(inventory.revealedScrollMapIds)
    const fresh = worldMap.value.nodes
      .filter(node => node.fogState === 'revealed' && !seenSet.has(node.scrollId))
      .map(node => node.scrollId)

    if (fresh.length === 0)
      return []

    recentlyRevealedIds.value = [...new Set([...recentlyRevealedIds.value, ...fresh])]
    void inventory.markScrollsRevealedOnMap(fresh)

    return fresh
  }

  function clearRecentlyRevealed(scrollIds?: readonly string[]) {
    if (!scrollIds) {
      recentlyRevealedIds.value = []

      return
    }

    const toRemove = new Set(scrollIds)
    recentlyRevealedIds.value = recentlyRevealedIds.value.filter(id => !toRemove.has(id))
  }

  function placedIds(nodes = activeGrid.value) {
    return nodes.filter(node => node.type === 'empty' && node.character).map(node => characters.get(node.character!)!.id)
  }

  const canShuffle = computed(() => !isFinished.value && !isEvaluating.value && !isLoading.value
    && activeGrid.value.some(node => node.type === 'anchor')
    && !activeGrid.value.some(node => node.type === 'empty' && node.character))

  function shuffleBoard() {
    if (canShuffle.value && activeTargetChar.value)
      return loadCharacterScroll(activeTargetChar.value, activeScroll.value ?? undefined, { focus: false })
  }

  watch(worldNodeViews, () => {
    if (inventory.isLoaded)
      hydrateVisibleMapBoards()
  })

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
    if (activeTargetChar.value && !activeScroll.value?.useComponentSlots) {
      const id = activeTargetChar.value.id
      const radius = boardRadius.value
      let next = Math.floor(Math.random() * 1_000_000)

      if (next % radius === layoutFor(id) % radius)
        next++

      layouts.set(id, next)

      if (activeScroll.value) {
        const previews = { ...boardPreviews.value }
        delete previews[activeScroll.value.id]
        boardPreviews.value = previews
      }
    }

    inventory.release(reservationOwner)
    revision++
    activeScroll.value = null
    activeTargetChar.value = null
    activeGrid.value = []
    gridConnections.value = []
    connectedDistinctCount.value = 0
    isFinished.value = false
    lastCompletionWasFirstTime.value = false
    lastCompletedNodeId.value = null
    hoveredNodeId.value = null
    isLoading.value = false
    isEvaluating.value = false
    error.value = null
  }

  function resetSession() {
    clearGrid()
    selectedTablet.value = null
    selectedMapNodeId.value = null
    focusTargetId.value = null
    recentlyRevealedIds.value = []
    fallbackSolutions.value = {}
    boardPreviews.value = {}
    layouts.clear()
  }

  async function loadCharacterScroll(character: CharacterData, explicitScroll?: MysteryScrollData, options?: { focus?: boolean }) {
    if (explicitScroll && explicitScroll.targetCharacterId !== character.id)
      return

    const scroll = explicitScroll ?? scrollByTargetId.get(character.id)

    if (scroll ? getScrollStatus(scroll) !== 'ready' : !canStudyCharacterScroll(character))
      return

    clearGrid()

    const targetNodeId = scroll ? scroll.id : SANCTUARY_NODE_ID
    selectedMapNodeId.value = targetNodeId

    if (options?.focus !== false)
      requestFocus(targetNodeId)

    const request = revision
    isLoading.value = true

    try {
      const board = await ensureRpc().createBoard(
        character.id,
        scroll?.useComponentSlots ?? false,
        scroll?.chapter,
        layoutFor(character.id),
      )

      if (request !== revision)
        return

      activeScroll.value = scroll ?? null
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

  async function selectMapNode(nodeId: string | null, options?: { focus?: boolean }) {
    selectedMapNodeId.value = nodeId

    if (!nodeId)
      return

    if (nodeId === SANCTUARY_NODE_ID) {
      if (options?.focus !== false)
        requestFocus(SANCTUARY_NODE_ID)

      return
    }

    const view = worldNodeById.value.get(nodeId)

    if (!view || view.fogState === 'hidden')
      return

    if (view.status === 'ready' && activeScroll.value?.id !== view.scrollId) {
      await loadCharacterScroll(view.target, view.scroll, options)

      return
    }

    if (options?.focus !== false)
      requestFocus(nodeId)
  }

  async function loadRandomScroll() {
    await inventory.load()
    hydrateVisibleMapBoards()

    const newlyRevealed = acknowledgeNewlyRevealed()
    const freshReady = newlyRevealed
      .map(id => scrollById.get(id))
      .find((scroll): scroll is MysteryScrollData => Boolean(scroll && getScrollStatus(scroll) === 'ready'))

    const chosen = freshReady
      ?? readyScrolls.value.find(scroll => scroll.id !== activeScroll.value?.id)
      ?? readyScrolls.value[0]

    if (chosen) {
      const target = characters.get(chosen.targetCharacterId)

      if (target)
        await loadCharacterScroll(target, chosen)

      return
    }

    clearGrid()

    const focusCandidate = newlyRevealed[0]
      ?? worldNodeViews.value.find(node => node.status === 'missing-components')?.id
      ?? [...inventory.completedScrollIds].reverse().find(id => worldNodeById.value.has(id))
      ?? ORIGIN_SCROLL_ID

    selectedMapNodeId.value = focusCandidate
    requestFocus(focusCandidate)
  }

  async function openCharacterById(characterId: string) {
    await inventory.load()
    hydrateVisibleMapBoards()

    const target = characters.get(characterId)

    if (!target)
      return false

    const mystery = scrollByTargetId.get(target.id)

    if (mystery && getScrollStatus(mystery) === 'completed') {
      selectedMapNodeId.value = mystery.id
      requestFocus(mystery.id)

      return true
    }

    if (!canStudyCharacterScroll(target))
      return false

    await loadCharacterScroll(target, mystery)

    return true
  }

  function loadScroll(scroll: MysteryScrollData) {
    return selectMapNode(scroll.id)
  }

  async function evaluate() {
    const request = ++revision
    const nodes = activeGrid.value.map(node => ({ ...node }))

    isEvaluating.value = true

    try {
      const result = await ensureRpc().evaluate(nodes, activeScroll.value?.studyUnlock?.minDistinctTablets)

      if (request !== revision)
        return

      gridConnections.value = result.connections
      connectedDistinctCount.value = result.connectedDistinctCount
      error.value = null

      const target = activeTargetChar.value
      const currentScroll = activeScroll.value ?? (target ? scrollByTargetId.get(target.id) : undefined)

      if (result.isFinished && target) {
        isFinished.value = true

        const solution: CompletedScrollSolution = {
          nodes: nodes.map(node => ({ ...node })),
          connections: result.connections.map(connection => ({ ...connection })),
          radius: boardRadius.value,
          hexSize: hexSize.value,
          completedAt: Date.now(),
        }

        const wasAlreadyCompleted = currentScroll ? inventory.completedScrollIds.includes(currentScroll.id) : true
        const committed = currentScroll
          ? await inventory.completeScroll(
              currentScroll.id,
              placedIds(nodes),
              target.id,
              reservationOwner,
              solution,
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
          lastCompletedNodeId.value = currentScroll ? currentScroll.id : SANCTUARY_NODE_ID
          hydrateVisibleMapBoards()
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
    lastCompletedNodeId,
    ownedScrollIds,
    completedScrollIds,
    isFreeSynthesisUnlocked,
    ownedScrolls,
    uncompletedOwnedScrolls,
    readyScrolls,
    compositeStudyEntries,
    hoveredNodeId,
    isLoading,
    isEvaluating,
    error,
    availableScrolls,
    availableCharacters,
    chapterCounts,
    worldMap,
    worldNodeViews,
    worldNodeById,
    selectedMapNodeId,
    selectedNodeView,
    isSanctuaryActive,
    focusTargetId,
    focusRequestSeq,
    canStudyCharacterScroll,
    getScrollStatus,
    hydrateVisibleMapBoards,
    acknowledgeNewlyRevealed,
    clearRecentlyRevealed,
    selectMapNode,
    requestFocus,
    loadCharacterScroll,
    canShuffle,
    shuffleBoard,
    openCharacterById,
    loadScroll,
    loadRandomScroll,
    initGrid: loadRandomScroll,
    clearGrid,
    resetSession,
    handleNodeDrop,
    handleNodeClick,
  }
})
