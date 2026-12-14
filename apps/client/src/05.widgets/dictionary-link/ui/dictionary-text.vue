<script setup lang="ts">
import { allCharacters } from '@dao-of-ink/data'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'

interface Props {
  text: string
}

const props = defineProps<Props>()

const ui = useUiStore()
const characterIds = new Map(allCharacters.map(character => [character.char, character.id]))
let sourceButton: HTMLButtonElement | null = null

const parts = computed(() => props.text.split(/([\p{Unified_Ideograph}〇])/u).map((text, index) => {
  const isGlyph = index % 2 === 1

  return { text, isGlyph, characterId: isGlyph ? characterIds.get(text) : undefined }
}))

watch(() => ui.currentScreen, (screen, previous) => {
  if (previous !== 'book')
    return

  if (screen === 'shop')
    sourceButton?.focus({ preventScroll: true })

  sourceButton = null
}, { flush: 'post' })

function openCharacter(characterId: string, event: MouseEvent) {
  sourceButton = event.currentTarget as HTMLButtonElement
  playUiSound('select')
  ui.openDictionary(characterId, { fromText: true })
}
</script>

<template>
  <template v-for="(part, index) in parts" :key="index">
    <button
      v-if="part.characterId && !ui.isNavigationLocked"
      type="button"
      class="inline border-0 bg-transparent p-0 align-baseline font-bold text-[#77291b] cursor-pointer [font-size:inherit] [line-height:inherit] hover:text-[#a23a25] focus-visible:outline-2 focus-visible:outline-[#77291b]"
      :aria-label="`Открыть «${part.text}» в Книге Дао`"
      @click="openCharacter(part.characterId, $event)"
    >
      <span lang="zh-Hans">{{ part.text }}</span>
    </button>
    <span v-else-if="part.isGlyph" class="font-bold" lang="zh-Hans">{{ part.text }}</span>
    <template v-else>
      {{ part.text }}
    </template>
  </template>
</template>
