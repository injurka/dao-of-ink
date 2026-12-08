<script setup lang="ts">
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'

interface Props {
  characterId: string
}

const props = defineProps<Props>()

const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const ui = useUiStore()
const link = useTemplateRef<HTMLButtonElement>('link')
let sourceScreen: ScreenName | null = null

watch(() => ui.currentScreen, (screen, previous) => {
  if (previous !== 'book')
    return

  if (screen === sourceScreen)
    link.value?.focus({ preventScroll: true })

  sourceScreen = null
}, { flush: 'post' })

function open() {
  playUiSound('select')
  sourceScreen = ui.currentScreen
  void onboarding.discoverBook()
  ui.openDictionary(props.characterId)
}
</script>

<template>
  <button
    v-if="inventory.unlockedCharacters.includes(props.characterId)"
    ref="link"
    type="button"
    class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-current/25 px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 hover:bg-current/8"
    @click="open"
  >
    <span class="i-mdi-book-open-page-variant-outline text-sm" aria-hidden="true" />
    <span>В словарь</span>
  </button>
</template>
