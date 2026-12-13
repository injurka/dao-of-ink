<script setup lang="ts">
import type { CharacterData, DictionaryNote } from '@dao-of-ink/data'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { dictionaryCharactersByGlyph } from '../../lib/dictionary-characters'

interface Props {
  components: readonly CharacterData[]
  etymology: string
  locked: boolean
  structure?: DictionaryNote['structure']
}

const props = defineProps<Props>()
const emit = defineEmits<{ select: [id: string] }>()

const inventory = useInventoryStore()

const parts = computed(() => props.structure?.parts?.map(glyph => ({
  glyph,
  entry: dictionaryCharactersByGlyph.get(glyph),
})) ?? props.components.map(entry => ({ glyph: entry.char, entry })))
const etymology = computed(() => props.structure && props.etymology.startsWith('Графический состав:')
  ? ''
  : props.etymology)
</script>

<template>
  <section v-if="parts.length || structure || etymology" class="rounded-xl border border-amber-200/15 bg-black/25 p-3.5">
    <h4 class="m-0 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200">
      <span class="i-mdi-shape-outline text-sm" aria-hidden="true" />
      {{ locked ? 'Ключи для свитка' : 'Строение знака' }}
    </h4>

    <div v-if="parts.length" class="mt-2.5 flex flex-wrap gap-1.5">
      <template v-for="({ glyph, entry }, index) in parts" :key="`${glyph}-${index}`">
        <button
          v-if="entry && inventory.unlockedCharacters.includes(entry.id)"
          type="button"
          class="flex items-center gap-2 rounded-lg border border-amber-200/16 bg-amber-400/7 px-2.5 py-1.5 text-left hover:border-amber-200/50"
          @click="emit('select', entry.id)"
        >
          <span lang="zh-Hans" class="text-xl leading-none text-amber-100">{{ glyph }}</span>
          <span class="flex flex-col text-[11px] leading-snug text-stone-200">
            {{ entry.translation }}
            <span lang="zh-Latn-pinyin" class="text-stone-400">{{ formatPinyin(entry.pinyin) }}</span>
          </span>
        </button>
        <span
          v-else-if="entry"
          class="flex items-center gap-2 rounded-lg border border-dashed border-white/10 bg-black/20 px-2.5 py-1.5 text-left"
        >
          <span lang="zh-Hans" class="text-xl leading-none text-amber-100">{{ glyph }}</span>
          <span class="flex flex-col text-[11px] leading-snug text-stone-300">
            {{ entry.translation }}
            <span lang="zh-Latn-pinyin" class="text-stone-400">{{ formatPinyin(entry.pinyin) }}</span>
          </span>
          <span
            class="i-mdi-lock-outline shrink-0 text-xs text-stone-400"
            role="img"
            aria-label="Знак ещё не открыт"
          />
        </span>
        <span v-else lang="zh-Hans" class="rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xl leading-none text-amber-100">
          {{ glyph }}
        </span>
      </template>
    </div>

    <p v-if="structure" class="m-0 mt-2.5 text-xs leading-relaxed text-stone-200">
      {{ structure.note }}
    </p>
    <p v-if="etymology" class="m-0 mt-2.5 text-xs leading-relaxed text-stone-300">
      <span class="font-semibold text-stone-200">Этимология</span> · {{ etymology }}
    </p>
  </section>
</template>
