<script setup lang="ts">
import type { CharacterData, DictionaryNote, DictionaryStructureKind } from '@dao-of-ink/data'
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

const structureKindMeta: Record<DictionaryStructureKind, { label: string, chinese: string, tone: string }> = {
  'pictograph': {
    label: 'Пиктограмма',
    chinese: '象形',
    tone: 'border-emerald-300/30 bg-emerald-400/12 text-emerald-200',
  },
  'ideograph': {
    label: 'Простая идеограмма',
    chinese: '指事',
    tone: 'border-sky-300/30 bg-sky-400/12 text-sky-200',
  },
  'compound-ideograph': {
    label: 'Составная идеограмма',
    chinese: '会意',
    tone: 'border-amber-300/30 bg-amber-400/12 text-amber-200',
  },
  'phonosemantic': {
    label: 'Фоносемантический',
    chinese: '形声',
    tone: 'border-purple-300/35 bg-purple-400/14 text-purple-200',
  },
}

const kindBadge = computed(() => props.structure?.kind ? structureKindMeta[props.structure.kind] : null)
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
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h4 class="m-0 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200">
        <span class="i-mdi-shape-outline text-sm" aria-hidden="true" />
        {{ locked ? 'Ключи для свитка' : 'Строение знака' }}
      </h4>
      <span
        v-if="kindBadge"
        class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
        :class="kindBadge.tone"
      >
        <span>{{ kindBadge.label }}</span>
        <span lang="zh-Hans" class="opacity-85">{{ kindBadge.chinese }}</span>
      </span>
    </div>

    <div v-if="structure?.semantic || structure?.phonetic" class="mt-2.5 grid gap-2 sm:grid-cols-2">
      <div v-if="structure.semantic" class="flex items-center gap-2.5 rounded-lg border border-emerald-300/22 bg-emerald-500/8 px-2.5 py-2">
        <span lang="zh-Hans" class="grid size-8 shrink-0 place-items-center rounded-md border border-emerald-300/30 bg-black/30 text-xl leading-none text-emerald-100">
          {{ structure.semantic.glyph }}
        </span>
        <div class="min-w-0">
          <div class="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
            Смысл (义符)
          </div>
          <div class="truncate text-xs text-stone-200">
            {{ structure.semantic.meaning }}
          </div>
        </div>
      </div>

      <div v-if="structure.phonetic" class="flex items-center gap-2.5 rounded-lg border border-purple-300/22 bg-purple-500/8 px-2.5 py-2">
        <span lang="zh-Hans" class="grid size-8 shrink-0 place-items-center rounded-md border border-purple-300/30 bg-black/30 text-xl leading-none text-purple-100">
          {{ structure.phonetic.glyph }}
        </span>
        <div class="min-w-0">
          <div class="text-[10px] font-semibold uppercase tracking-wider text-purple-300">
            Звучание (声符)
          </div>
          <div class="font-mono text-xs text-stone-200" lang="zh-Latn-pinyin">
            {{ formatPinyin(structure.phonetic.pinyin) }}
          </div>
        </div>
      </div>
    </div>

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
