<script setup lang="ts">
import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import { allCharacters, dictionaryNotes } from '@dao-of-ink/data'
import { formatHskLevel, resolveCharacterStructure } from '@dao-of-ink/domain'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'

interface Props {
  character: CharacterData
  scroll: MysteryScrollData | null
  finished: boolean
  canShuffle: boolean
  closable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  closable: false,
})

const emit = defineEmits<{
  close: []
  shuffle: []
}>()

const catalogById = new Map(allCharacters.map(c => [c.id, c] as const))

const structure = computed(() => resolveCharacterStructure(props.character, catalogById, dictionaryNotes))
</script>

<template>
  <section
    class="game-panel-surface flex max-h-full w-full max-w-[18.75rem] min-w-0 flex-col bg-[#18130e]/84 text-stone-200"
    :aria-label="scroll ? 'Изучаемый свиток' : 'Составной знак'"
  >
    <!-- Unified lacquer header bar -->
    <header class="game-panel-header flex items-center justify-between gap-2 px-4 py-2.5">
      <div class="flex min-w-0 items-center gap-2">
        <span
          class="size-1.5 shrink-0 rounded-full"
          :class="finished ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]' : 'bg-amber-300/80'"
          aria-hidden="true"
        />
        <span class="truncate text-[10px] font-medium tracking-[0.16em] text-amber-200/75 uppercase">
          {{ scroll ? (finished ? 'Свиток постигнут' : 'Изучаемый свиток') : (finished ? 'Знак собран' : 'Составной знак') }}
        </span>
      </div>

      <button
        v-if="closable"
        type="button"
        class="grid size-6 shrink-0 place-items-center rounded-md text-stone-400 transition-colors hover:bg-amber-200/12 hover:text-amber-100"
        aria-label="Закрыть карточку свитка"
        @click="emit('close')"
      >
        <span class="i-mdi-close text-sm" aria-hidden="true" />
      </button>
    </header>

    <div class="flex min-h-0 flex-col gap-3.5 overflow-y-auto overscroll-contain p-4">
      <!-- Compact hero row: calligraphy seal + title & pronunciation -->
      <div class="flex items-center gap-3.5">
        <div class="relative grid size-18 shrink-0 place-items-center rounded-xl border border-[#b2915e] bg-linear-to-br from-[#f3dfb2] via-[#dfc293] to-[#bb9764] text-[#38281d] shadow-md shadow-black/30">
          <span lang="zh" class="text-5xl leading-none">{{ character.char }}</span>
          <span class="absolute right-1.5 bottom-1.5 size-2 rounded-[2px] border border-[#913c32] bg-[#913c32]/30" aria-hidden="true" />
        </div>

        <div class="min-w-0">
          <h2 class="m-0 text-base leading-tight font-semibold text-[#f6e5bb]">
            {{ scroll?.title ?? character.translation }}
          </h2>
          <p class="mt-1 mb-0 flex items-center gap-1.5 text-xs text-amber-200/85">
            <span class="font-mono" lang="zh-Latn-pinyin">{{ formatPinyin(character.pinyin) }}</span>
            <KitSpeakBtn :text="character.char" size="xs" />
          </p>
          <p v-if="scroll" class="mt-0.5 mb-0 truncate text-xs text-stone-400">
            {{ character.translation }}
          </p>
        </div>
      </div>

      <p v-if="scroll?.hintText" class="m-0 border-l-2 border-amber-200/30 pl-3 text-xs italic leading-relaxed text-stone-300/90">
        «{{ scroll.hintText }}»
      </p>

      <div v-if="structure" class="border-t border-amber-200/10 pt-3 text-xs leading-relaxed text-stone-300">
        <div v-if="structure.semantic || structure.phonetic" class="mb-2 grid gap-1.5">
          <div v-if="structure.semantic" class="flex items-center justify-between gap-2 rounded-lg border border-emerald-300/20 bg-emerald-500/8 px-2.5 py-1">
            <span class="text-emerald-200">Смысл: <strong lang="zh-Hans">{{ structure.semantic.glyph }}</strong></span>
            <span class="truncate text-stone-300">{{ structure.semantic.meaning }}</span>
          </div>
          <div v-if="structure.phonetic" class="flex items-center justify-between gap-2 rounded-lg border border-purple-300/20 bg-purple-500/8 px-2.5 py-1">
            <span class="text-purple-200">Звук: <strong lang="zh-Hans">{{ structure.phonetic.glyph }}</strong></span>
            <span class="font-mono text-stone-300" lang="zh-Latn-pinyin">{{ formatPinyin(structure.phonetic.pinyin) }}</span>
          </div>
        </div>
        <p class="m-0 text-[11px] leading-relaxed text-stone-400">
          {{ structure.note }}
        </p>
      </div>

      <dl class="m-0 grid grid-cols-3 gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-2 text-center">
        <div>
          <dt class="text-[10px] text-stone-400">
            Черты
          </dt>
          <dd class="m-0 mt-0.5 text-xs font-semibold text-amber-100">
            {{ character.strokeCount }}
          </dd>
        </div>
        <div v-if="character.hskLevel">
          <dt class="text-[10px] text-stone-400">
            Глава
          </dt>
          <dd class="m-0 mt-0.5 text-xs font-semibold text-amber-100">
            {{ formatHskLevel(character.hskLevel) }}
          </dd>
        </div>
        <div>
          <dt class="text-[10px] text-stone-400">
            Уровень
          </dt>
          <dd class="m-0 mt-0.5 text-xs font-semibold text-amber-100">
            {{ character.tier }}
          </dd>
        </div>
      </dl>

      <div v-if="finished" class="flex justify-center">
        <DictionaryLink
          :character-id="character.id"
          class="w-full justify-center border-amber-200/25 bg-amber-300/10 py-1.5 text-amber-100 hover:border-amber-200/45 hover:bg-amber-300/18"
        />
      </div>
      <button
        v-else-if="canShuffle"
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200/30 bg-emerald-300/10 px-3 py-2 text-xs text-emerald-100 hover:bg-emerald-300/20"
        @click="emit('shuffle')"
      >
        <span class="i-mdi-shuffle-variant text-sm" aria-hidden="true" />
        Перемешать ключи
      </button>
    </div>
  </section>
</template>
