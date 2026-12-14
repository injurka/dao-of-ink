<script setup lang="ts">
import type { CharacterData, MysteryScrollData } from '@dao-of-ink/data'
import { allCharacters, dictionaryNotes } from '@dao-of-ink/data'
import { formatHskLevel, resolveCharacterStructure } from '@dao-of-ink/domain'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'

interface Props {
  character: CharacterData
  scroll: MysteryScrollData | null
  finished: boolean
}

const props = defineProps<Props>()
const catalogById = new Map(allCharacters.map(c => [c.id, c] as const))

const structure = computed(() => resolveCharacterStructure(props.character, catalogById, dictionaryNotes))
</script>

<template>
  <div class="my-auto max-h-full w-full max-w-[19rem] min-w-0 overflow-y-auto overscroll-contain rounded-2xl border border-[#bca36f]/35 bg-linear-to-br from-[#28362e] via-[#202923] to-[#191e1a] p-[clamp(1rem,2vw,1.5rem)] shadow-xl shadow-black/30">
    <article :aria-label="scroll ? 'Изучаемый свиток' : 'Составной знак'" class="rounded-xl border border-[#bca36f]/15 px-4 py-5">
      <header class="text-center">
        <p class="m-0 text-[10px] tracking-[0.18em] text-[#cbb785] uppercase">
          {{ scroll ? (finished ? 'Свиток постигнут' : 'Изучаемый свиток') : (finished ? 'Знак собран' : 'Составной знак') }}
        </p>
        <div class="relative mx-auto my-4 grid size-24 place-items-center rounded-lg border border-[#b2915e] bg-linear-to-br from-[#f3dfb2] via-[#dfc293] to-[#bb9764] text-[#38281d] shadow-lg shadow-black/25">
          <span lang="zh" class="text-6xl leading-none">{{ character.char }}</span>
          <span class="absolute right-2 bottom-2 size-2.5 rounded-[2px] border border-[#913c32] bg-[#913c32]/30" aria-hidden="true" />
        </div>
        <h2 class="m-0 text-lg leading-tight text-[#f6e5bb] font-semibold">
          {{ scroll?.title ?? character.translation }}
        </h2>
        <p class="mt-1 mb-0 flex items-center justify-center gap-1.5 text-sm text-[#d9c596]">
          <span>{{ formatPinyin(character.pinyin) }}</span>
          <KitSpeakBtn :text="character.char" size="xs" />
          <template v-if="scroll">
            <span aria-hidden="true"> · </span>{{ character.translation }}
          </template>
        </p>
      </header>

      <p v-if="scroll?.hintText" class="mt-5 mb-0 border-t border-[#bca36f]/25 pt-4 text-sm leading-relaxed text-[#e2d6bc]">
        {{ scroll.hintText }}
      </p>

      <div v-if="structure" class="mt-4 border-t border-[#bca36f]/25 pt-3.5 text-xs leading-relaxed text-[#e2d6bc]">
        <div v-if="structure.semantic || structure.phonetic" class="mb-2 grid gap-1.5">
          <div v-if="structure.semantic" class="flex items-center justify-between gap-2 rounded-md border border-emerald-300/20 bg-emerald-500/8 px-2 py-1">
            <span class="text-emerald-200">Смысл: <strong lang="zh-Hans">{{ structure.semantic.glyph }}</strong></span>
            <span class="text-stone-300">{{ structure.semantic.meaning }}</span>
          </div>
          <div v-if="structure.phonetic" class="flex items-center justify-between gap-2 rounded-md border border-purple-300/20 bg-purple-500/8 px-2 py-1">
            <span class="text-purple-200">Звук: <strong lang="zh-Hans">{{ structure.phonetic.glyph }}</strong></span>
            <span class="font-mono text-stone-300" lang="zh-Latn-pinyin">{{ formatPinyin(structure.phonetic.pinyin) }}</span>
          </div>
        </div>
        <p class="m-0 text-[11px] text-[#d9c596]">
          {{ structure.note }}
        </p>
      </div>

      <dl class="mt-5 mb-0 flex flex-wrap justify-around gap-x-3 gap-y-2 border-t border-[#bca36f]/25 pt-4 text-center">
        <div>
          <dt class="text-[11px] text-[#cbb785]">
            Черты
          </dt>
          <dd class="m-0 text-sm text-[#f6e5bb]">
            {{ character.strokeCount }}
          </dd>
        </div>
        <div v-if="character.hskLevel">
          <dt class="text-[11px] text-[#cbb785]">
            Программа
          </dt>
          <dd class="m-0 text-sm text-[#f6e5bb]">
            {{ formatHskLevel(character.hskLevel) }}
          </dd>
        </div>
        <div>
          <dt class="text-[11px] text-[#cbb785]">
            Уровень
          </dt>
          <dd class="m-0 text-sm text-[#f6e5bb]">
            {{ character.tier }}
          </dd>
        </div>
      </dl>
    </article>
  </div>
</template>
