import type { DrawnStroke } from '@dao-of-ink/domain'
import type { ScreenName } from '~/02.shared/stores/ui.store'

export type DevSectionId = 'state' | 'writing-debug'

export interface DevSectionDefinition {
  id: DevSectionId
  title: string
  subtitle: string
  description: string
  icon: string
  accent: 'amber' | 'sky'
  screen?: ScreenName
  screenLabel?: string
  nonBlocking?: boolean
}

export interface WritingDebugBridge {
  getStrokes: () => DrawnStroke[]
  getCanvasSize: () => number
  getDpr: () => number
  getSelectedCharacterId: () => string | null
  runInspect: (recordHistory?: boolean) => Promise<void>
  injectStrokes: (strokes: DrawnStroke[]) => void
}

export const DEV_SECTIONS: readonly DevSectionDefinition[] = [
  {
    id: 'state',
    title: 'Управление состоянием',
    subtitle: 'Ресурсы, каталог знаков и пресеты',
    description: 'Настройте ресурсы и каталог или загрузите готовый этап игры.',
    icon: 'i-mdi-flask-outline',
    accent: 'amber',
  },
  {
    id: 'writing-debug',
    title: 'Отладка',
    subtitle: 'Отладка распознавания каллиграфии',
    description: 'Оверлей штрихов, пороги распознавания и тест эталонов.',
    icon: 'i-mdi-bug-outline',
    accent: 'sky',
    screen: 'writing',
    screenLabel: 'Каллиграфия',
    nonBlocking: true,
  },
] as const

/**
 * Центральный store для панели Dev и привязки экранных инструментов отладки.
 */
export const useDevToolsStore = defineStore('dev-tools', () => {
  const isOpen = ref(false)
  const activeSection = ref<DevSectionId | null>(null)
  const isBusy = ref(false)
  const liveInspect = ref(true)
  const writingBridge = shallowRef<WritingDebugBridge | null>(null)

  const activeSectionMeta = computed<DevSectionDefinition | null>(() => {
    if (!activeSection.value)
      return null

    return DEV_SECTIONS.find(section => section.id === activeSection.value) ?? null
  })

  const isModalMode = computed(() => isOpen.value && !(activeSectionMeta.value?.nonBlocking ?? false))

  function open() {
    isOpen.value = true
  }

  function close() {
    if (isBusy.value)
      return

    isOpen.value = false
    activeSection.value = null
  }

  function toggle() {
    if (isOpen.value)
      close()
    else
      open()
  }

  function selectSection(id: DevSectionId) {
    if (isBusy.value)
      return

    activeSection.value = id
    isOpen.value = true
  }

  function backToHub() {
    if (isBusy.value)
      return

    activeSection.value = null
  }

  function toggleSection(id: DevSectionId) {
    if (isOpen.value && activeSection.value === id)
      close()
    else
      selectSection(id)
  }

  function setBusy(busy: boolean) {
    isBusy.value = busy
  }

  function registerWritingDebug(bridge: WritingDebugBridge) {
    writingBridge.value = bridge
  }

  function unregisterWritingDebug(bridge?: WritingDebugBridge) {
    if (!bridge || writingBridge.value === bridge)
      writingBridge.value = null
  }

  return {
    isOpen,
    activeSection,
    isBusy,
    liveInspect,
    writingBridge,
    activeSectionMeta,
    isModalMode,
    open,
    close,
    toggle,
    selectSection,
    backToHub,
    toggleSection,
    setBusy,
    registerWritingDebug,
    unregisterWritingDebug,
  }
})
