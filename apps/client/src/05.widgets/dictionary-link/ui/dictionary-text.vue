<script setup lang="ts">
import { useUiStore } from '~/02.shared/stores/ui.store'
import { getCharacterIdByGlyph } from '../lib/character-popover-data'
import { useCharacterPopover } from '../model/use-character-popover'

interface Props {
  text: string
  tone?: 'parchment' | 'dark'
}

const props = withDefaults(defineProps<Props>(), {
  tone: 'parchment',
})

const ui = useUiStore()
const popover = useCharacterPopover()
const ownerId = useId()

const buttonRefs = new Map<number, HTMLButtonElement>()

const activeButton = computed(() => popover.anchorElement.value)
const parts = computed(() => props.text.split(/([\p{Unified_Ideograph}〇])/u).map((text, index) => {
  const isGlyph = index % 2 === 1

  return { text, isGlyph, characterId: isGlyph ? getCharacterIdByGlyph(text) : undefined }
}))

function setButtonRef(index: number, el: unknown) {
  if (el instanceof HTMLButtonElement)
    buttonRefs.set(index, el)
  else
    buttonRefs.delete(index)
}
function isPartActive(index: number): boolean {
  const button = buttonRefs.get(index)

  return Boolean(button && activeButton.value === button && popover.isOpen.value)
}
function glyphClass(index: number): string {
  const active = isPartActive(index)

  if (props.tone === 'dark') {
    return active
      ? 'bg-amber-300/20 text-amber-100 decoration-amber-200 decoration-solid'
      : 'text-amber-300 decoration-amber-300/45 decoration-dotted hover:bg-amber-300/14 hover:text-amber-200 hover:decoration-solid focus-visible:outline-amber-300'
  }

  return active
    ? 'bg-[#77291b]/16 text-[#a23a25] decoration-[#a23a25] decoration-solid'
    : 'text-[#77291b] decoration-[#77291b]/45 decoration-dotted hover:bg-[#77291b]/10 hover:text-[#a23a25] hover:decoration-solid focus-visible:outline-[#77291b]'
}
function handleGlyphClick(characterId: string, event: MouseEvent) {
  const button = event.currentTarget

  if (!(button instanceof HTMLButtonElement))
    return

  popover.toggle(characterId, button, ownerId)
}

onBeforeUnmount(() => {
  popover.closeIfOwned(ownerId)
})
</script>

<template>
  <template v-for="(part, index) in parts" :key="index">
    <button
      v-if="part.characterId && !ui.isNavigationLocked"
      :ref="el => setButtonRef(index, el)"
      type="button"
      data-dictionary-glyph
      aria-haspopup="dialog"
      :aria-expanded="isPartActive(index)"
      :aria-label="`Показать справку о знаке «${part.text}»`"
      class="-mx-0.5 inline cursor-pointer rounded border-0 bg-transparent px-0.5 align-baseline font-bold underline underline-offset-3 transition-colors [font-size:inherit] [line-height:inherit] focus-visible:outline-2"
      :class="glyphClass(index)"
      @click="handleGlyphClick(part.characterId, $event)"
    >
      <span lang="zh-Hans">{{ part.text }}</span>
    </button>
    <span v-else-if="part.isGlyph" class="font-bold" lang="zh-Hans">{{ part.text }}</span>
    <template v-else>
      {{ part.text }}
    </template>
  </template>
</template>
