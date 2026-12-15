import type { ScreenName } from '~/02.shared/stores/ui.store'
import { computed, ref, shallowRef } from 'vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'

const activeCharacterId = ref<string | null>(null)
const anchorElement = shallowRef<HTMLButtonElement | null>(null)
const ownerId = ref<string | null>(null)
const history = ref<string[]>([])

let returnFocusTarget: { button: HTMLButtonElement, screen: ScreenName } | null = null

export function useCharacterPopover() {
  const ui = useUiStore()

  const isOpen = computed(() => activeCharacterId.value !== null && anchorElement.value !== null)
  const canGoBack = computed(() => history.value.length > 0)

  function toggle(characterId: string, button: HTMLButtonElement, nextOwnerId: string) {
    if (ui.isNavigationLocked)
      return

    if (anchorElement.value === button && activeCharacterId.value !== null) {
      close()

      return
    }

    activeCharacterId.value = characterId
    anchorElement.value = button
    ownerId.value = nextOwnerId
    history.value = []
    playUiSound('select')
  }

  function inspectKey(characterId: string) {
    if (!activeCharacterId.value || activeCharacterId.value === characterId)
      return

    history.value = [...history.value, activeCharacterId.value]
    activeCharacterId.value = characterId
    playUiSound('select')
  }

  function goBack() {
    const previous = history.value.at(-1)

    if (!previous)
      return

    history.value = history.value.slice(0, -1)
    activeCharacterId.value = previous
    playUiSound('select')
  }

  function close(options?: { restoreFocus?: boolean }) {
    const button = anchorElement.value
    activeCharacterId.value = null
    anchorElement.value = null
    ownerId.value = null
    history.value = []

    if (options?.restoreFocus && button?.isConnected)
      button.focus({ preventScroll: true })
  }

  function closeIfOwned(targetOwnerId: string) {
    if (ownerId.value === targetOwnerId)
      close()
  }

  function openInBook() {
    const characterId = activeCharacterId.value

    if (!characterId || ui.isNavigationLocked)
      return

    const button = anchorElement.value

    if (button)
      returnFocusTarget = { button, screen: ui.currentScreen }

    close()
    playUiSound('select')
    ui.openDictionary(characterId, { fromText: true })
  }

  function restoreReturnFocus(currentScreen: ScreenName, previousScreen: ScreenName | undefined) {
    if (previousScreen !== 'book' || !returnFocusTarget)
      return

    if (currentScreen === returnFocusTarget.screen && returnFocusTarget.button.isConnected)
      returnFocusTarget.button.focus({ preventScroll: true })

    returnFocusTarget = null
  }

  function isActiveAnchor(button: HTMLButtonElement | null): boolean {
    return button !== null && anchorElement.value === button && activeCharacterId.value !== null
  }

  return {
    activeCharacterId,
    anchorElement,
    isOpen,
    canGoBack,
    toggle,
    inspectKey,
    goBack,
    close,
    closeIfOwned,
    openInBook,
    restoreReturnFocus,
    isActiveAnchor,
  }
}
