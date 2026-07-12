import type { Character, PuzzleNode } from '~/shared/types'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import dictionaryData from '~/data/dictionary.json'
import { findCharacterBySymbol } from '~/shared/utils/dictionary'
import { useDictionaryStore } from './dictionary-store'
import { useInventoryStore } from './inventory-store'

export const STUDY_SCROLLS_IDS = ['xiang_think', 'mo_shui', 'mao_bi', 'mo_shui_bi', 'yan_tai']

interface SavedAnchor {
  q: number
  r: number
  character: string
}

export const useResearchStore = defineStore('research', () => {
  const inventory = useInventoryStore()
  const dictionaryStore = useDictionaryStore()

  // ==========================================
  // Состояние (State)
  // ==========================================
  const activeWord = ref<Character | null>(null)
  const activeGrid = ref<PuzzleNode[]>([])
  const activeRadius = ref<number>(3)
  const baseComponents = ref<string[]>([])
  const selectedTablet = ref<string | null>(null)
  const isFinished = ref(false)
  const savedLayouts = ref<Record<string, SavedAnchor[]>>({})

  // ==========================================
  // Геттеры (Getters)
  // ==========================================
  const hexSize = computed(() => (activeRadius.value === 4 ? 36 : 45))

  // Проверка, изучен ли свиток
  function isScrollStudied(charId: string): boolean {
    return !!dictionaryStore.srsProgress[charId] && dictionaryStore.srsProgress[charId].level > 0
  }

  function getScrollNumber(charId: string): number {
    return STUDY_SCROLLS_IDS.indexOf(charId) + 1
  }

  function getScrollTitle(char: Character): string {
    return isScrollStudied(char.id) ? `Свиток «${char.symbol}»` : `Секретный свиток №${getScrollNumber(char.id)}`
  }

  function getScrollDesc(char: Character): string {
    return isScrollStudied(char.id) ? char.translation : 'Древний нерасшифрованный манускрипт'
  }

  // ==========================================
  // Внутренняя Математика Гексов и Декомпозиция
  // ==========================================
  function getBaseComponents(symbol: string): string[] {
    const char = findCharacterBySymbol(symbol)
    if (!char)
      return [symbol]
    if (!char.radicals || char.radicals.length === 0 || (char.radicals.length === 1 && char.radicals[0] === symbol)) {
      return [symbol]
    }
    const components: string[] = []
    for (const rad of char.radicals) {
      if (rad === symbol) {
        components.push(rad)
        continue
      }
      const subComponents = getBaseComponents(rad)
      for (const sub of subComponents) {
        if (!components.includes(sub))
          components.push(sub)
      }
    }
    return components
  }

  function getWordComponents(symbol: string): string[] {
    const components: string[] = []
    for (const char of symbol) {
      const subComponents = getBaseComponents(char)
      for (const sub of subComponents) {
        if (!components.includes(sub))
          components.push(sub)
      }
    }
    return components
  }

  function shuffleArray<T>(array: T[]): T[] {
    const arr = [...array]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }

  // ==========================================
  // Отрисовка Линий Ци
  // ==========================================
  const gridConnections = computed(() => {
    if (!activeGrid.value.length)
      return []

    const conns = []
    const nodes = activeGrid.value

    for (let i = 0; i < nodes.length; i++) {
      const nodeA = nodes[i]
      for (let j = i + 1; j < nodes.length; j++) {
        const nodeB = nodes[j]
        const dist = (Math.abs(nodeA.q - nodeB.q) + Math.abs(nodeA.q + nodeA.r - nodeB.q - nodeB.r) + Math.abs(nodeA.r - nodeB.r)) / 2

        if (dist === 1) {
          const hasCharA = !!nodeA.character && nodeA.character !== '?'
          const hasCharB = !!nodeB.character && nodeB.character !== '?'

          conns.push({
            id: `${nodeA.id}-${nodeB.id}`,
            q1: nodeA.q,
            r1: nodeA.r,
            q2: nodeB.q,
            r2: nodeB.r,
            active: hasCharA && hasCharB,
          })
        }
      }
    }
    return conns
  })

  // Проверка связности графа
  const isPuzzleConnected = computed(() => {
    if (!activeWord.value || !activeGrid.value.length)
      return false

    const anchors = activeGrid.value.filter(n => n.type === 'anchor')
    if (anchors.length <= 1)
      return true

    const filledNodes = activeGrid.value.filter(n => n.character && n.character !== '?')
    for (const anchor of anchors) {
      if (!anchor.character)
        return false
    }

    const visited = new Set<string>()
    const startId = anchors[0].id
    const queue: string[] = [startId]
    visited.add(startId)

    let head = 0
    while (head < queue.length) {
      const currentId = queue[head++]
      const currentNode = filledNodes.find(n => n.id === currentId)
      if (!currentNode)
        continue

      const neighbors = filledNodes.filter((n) => {
        if (visited.has(n.id))
          return false
        const dist = (Math.abs(currentNode.q - n.q) + Math.abs(currentNode.q + currentNode.r - n.q - n.r) + Math.abs(currentNode.r - n.r)) / 2
        return dist === 1
      })

      for (const n of neighbors) {
        visited.add(n.id)
        queue.push(n.id)
      }
    }

    return anchors.every(anchor => visited.has(anchor.id))
  })

  // ==========================================
  // Наблюдение за победой
  // ==========================================
  watch(isPuzzleConnected, (connected) => {
    if (connected && !isFinished.value) {
      const targetNode = activeGrid.value.find(n => n.type === 'target')
      if (targetNode && activeWord.value) {
        targetNode.character = activeWord.value.symbol
        isFinished.value = true
      }
    }
  })

  // ==========================================
  // Действия (Actions)
  // ==========================================
  function loadSavedLayouts() {
    const data = localStorage.getItem('dao_of_ink_scroll_layouts')
    if (data) {
      try {
        savedLayouts.value = JSON.parse(data)
      }
      catch (e) {
        console.error('Failed to parse saved scroll layouts:', e)
      }
    }
  }

  function saveLayouts() {
    localStorage.setItem('dao_of_ink_scroll_layouts', JSON.stringify(savedLayouts.value))
  }

  // Начать исследование
  function selectScroll(char: Character) {
    activeWord.value = char
    selectedTablet.value = null
    isFinished.value = false

    const comps = getWordComponents(char.symbol)
    baseComponents.value = comps

    const radius = comps.length >= 3 ? 4 : 3
    activeRadius.value = radius

    const nodes: PuzzleNode[] = []
    for (let q = -radius; q <= radius; q++) {
      const r1 = Math.max(-radius, -q - radius)
      const r2 = Math.min(radius, -q + radius)
      for (let r = r1; r <= r2; r++) {
        const id = `hex_${q}_${r}`
        const isCenter = q === 0 && r === 0

        nodes.push({
          id,
          q,
          r,
          type: isCenter ? 'target' : 'empty',
          character: isCenter ? '?' : '',
        })
      }
    }

    let anchors: SavedAnchor[] = savedLayouts.value[char.id] || []

    if (!anchors || anchors.length === 0) {
      const borderNodes = nodes.filter((n) => {
        const dist = (Math.abs(n.q) + Math.abs(n.q + n.r) + Math.abs(n.r)) / 2
        return dist === radius
      })

      const shuffledBorders = shuffleArray(borderNodes)
      anchors = []

      for (let i = 0; i < comps.length; i++) {
        if (i < shuffledBorders.length) {
          anchors.push({
            q: shuffledBorders[i].q,
            r: shuffledBorders[i].r,
            character: comps[i],
          })
        }
      }

      savedLayouts.value[char.id] = anchors
      saveLayouts()
    }

    for (const anchor of anchors) {
      const targetNode = nodes.find(n => n.q === anchor.q && n.r === anchor.r)
      if (targetNode) {
        targetNode.type = 'anchor'
        targetNode.character = anchor.character
      }
    }

    activeGrid.value = nodes
  }

  // Убрать свиток со стола
  function removeScroll() {
    if (activeGrid.value.length) {
      for (const node of activeGrid.value) {
        if (node.type === 'empty' && node.character) {
          inventory.addTablet(node.character)
        }
      }
    }
    activeWord.value = null
    activeGrid.value = []
    selectedTablet.value = null
    isFinished.value = false
  }

  // Завершить исследование и получить таблетку
  function completeResearch() {
    if (!activeWord.value)
      return

    dictionaryStore.updateSRSProgress(activeWord.value.id, 1, new Date().toISOString())
    inventory.addTablet(activeWord.value.symbol)

    activeWord.value = null
    activeGrid.value = []
    selectedTablet.value = null
    isFinished.value = false
  }

  // Обработка клика по ячейке
  function handleNodeClick(node: PuzzleNode) {
    if (node.type === 'anchor' || node.type === 'target')
      return

    if (selectedTablet.value) {
      const tabletSymbol = selectedTablet.value

      if (inventory.tablets.includes(tabletSymbol)) {
        if (node.character) {
          inventory.addTablet(node.character)
        }
        node.character = tabletSymbol
        inventory.removeTablet(tabletSymbol)

        if (!inventory.tablets.includes(tabletSymbol)) {
          selectedTablet.value = null
        }
      }
    }
    else if (node.character) {
      inventory.addTablet(node.character)
      node.character = ''
    }
  }

  // Обработка дропа таблетки на ячейку
  function handleNodeDrop(symbol: string, node: PuzzleNode) {
    if (node.type === 'anchor' || node.type === 'target')
      return

    if (node.character) {
      inventory.addTablet(node.character)
    }
    node.character = symbol
    inventory.removeTablet(symbol)
    selectedTablet.value = null
  }

  // Выбор таблетки для клика
  function selectTablet(symbol: string) {
    selectedTablet.value = selectedTablet.value === symbol ? null : symbol
  }

  // Отладочные функции
  function devGiveAllTablets() {
    dictionaryData.forEach((char) => {
      for (let i = 0; i < 5; i++) {
        inventory.addTablet(char.symbol)
      }
    })
  }

  function devGiveComponents() {
    if (!activeWord.value)
      return
    const comps = getWordComponents(activeWord.value.symbol)
    comps.forEach((sym) => {
      for (let i = 0; i < 5; i++) {
        inventory.addTablet(sym)
      }
    })
  }

  function devClearInventory() {
    inventory.tablets = []
    selectedTablet.value = null
  }

  function devResetSRS() {
    dictionaryStore.srsProgress = {}
  }

  return {
    activeWord,
    activeGrid,
    activeRadius,
    baseComponents,
    selectedTablet,
    isFinished,
    hexSize,
    gridConnections,
    isPuzzleConnected,
    isScrollStudied,
    getScrollTitle,
    getScrollDesc,
    getScrollNumber,
    getWordComponents,
    loadSavedLayouts,
    selectScroll,
    removeScroll,
    completeResearch,
    handleNodeClick,
    handleNodeDrop,
    selectTablet,
    devGiveAllTablets,
    devGiveComponents,
    devClearInventory,
    devResetSRS,
  }
})
