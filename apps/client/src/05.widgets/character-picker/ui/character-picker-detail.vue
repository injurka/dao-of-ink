<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'

interface Props {
  character: Pick<CharacterData, 'id' | 'char' | 'pinyin'>
}

defineProps<Props>()
</script>

<template>
  <div class="flex items-center justify-between gap-1.5 rounded-lg border border-amber-300/16 bg-black/25 px-2 py-1">
    <div class="flex min-w-0 items-center gap-1.5">
      <span class="shrink-0 text-lg leading-none text-amber-100" lang="zh-Hans">{{ character.char }}</span>
      <span class="truncate font-mono text-[10px] text-amber-300/85" lang="zh-Latn-pinyin">
        {{ formatPinyin(character.pinyin) }}
      </span>
    </div>
    <div class="flex shrink-0 items-center gap-1">
      <KitSpeakBtn :text="character.char" size="xs" />
      <DictionaryLink :character-id="character.id" class="text-amber-200" />
    </div>
  </div>
</template>
