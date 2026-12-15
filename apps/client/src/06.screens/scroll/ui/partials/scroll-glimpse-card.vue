<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { ScrollMapNodeView } from '~/04.features/research/types'
import { allCharacters } from '@dao-of-ink/data'
import { computed } from 'vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import ScrollPaperMark from './scroll-paper-mark.vue'

interface Props {
  node: ScrollMapNodeView
}

const props = defineProps<Props>()

const emit = defineEmits<{
  close: []
  goToShop: []
  goToBook: []
  openDictionary: [characterId: string]
}>()

const characterById = new Map(allCharacters.map(item => [item.id, item]))

const isGlimpse = computed(() => props.node.fogState === 'glimpse')

const requiredComponents = computed<CharacterData[]>(() => props.node.target.components
  .map(id => characterById.get(id))
  .filter((item): item is CharacterData => Boolean(item)))

const progressPercent = computed(() => {
  const unlock = props.node.scroll.studyUnlock

  if (!unlock || unlock.opened <= 0)
    return 0

  return Math.min(100, Math.round((props.node.chapterOpenedCount / unlock.opened) * 100))
})
</script>

<template>
  <section
    class="game-panel-surface flex max-h-full w-full max-w-[18.75rem] min-w-0 flex-col bg-[#18130e]/84 text-stone-200"
    :aria-label="isGlimpse ? 'Загадочный свиток в тумане' : 'Свиток ожидает ключи'"
  >
    <!-- Unified lacquer header bar -->
    <header class="game-panel-header flex items-center justify-between gap-2 px-4 py-2.5">
      <div class="flex min-w-0 items-center gap-2">
        <span
          class="size-1.5 shrink-0 rounded-full"
          :class="isGlimpse ? 'bg-amber-300/75 shadow-[0_0_6px_rgba(252,211,77,0.55)]' : 'bg-amber-400'"
          aria-hidden="true"
        />
        <span class="truncate text-[10px] font-medium tracking-[0.16em] text-amber-200/75 uppercase">
          {{ isGlimpse ? 'Скрыто в тумане' : 'Ожидает ключи' }}
        </span>
      </div>

      <button
        type="button"
        class="grid size-6 shrink-0 place-items-center rounded-md text-stone-400 transition-colors hover:bg-amber-200/12 hover:text-amber-100"
        aria-label="Закрыть карточку"
        @click="emit('close')"
      >
        <span class="i-mdi-close text-sm" aria-hidden="true" />
      </button>
    </header>

    <div class="flex min-h-0 flex-col gap-3.5 overflow-y-auto overscroll-contain p-4">
      <!-- Glimpse in the fog -->
      <template v-if="isGlimpse">
        <div class="flex items-center gap-3.5">
          <div class="relative grid size-14 shrink-0 place-items-center rounded-xl border border-amber-200/18 bg-black/30">
            <ScrollPaperMark :character="node.target.char" sealed />
          </div>

          <div class="min-w-0">
            <h2 class="m-0 text-sm leading-snug font-semibold text-amber-100">
              {{ node.status === 'locked-merchant' ? 'Загадочный свиток' : `Свиток главы HSK ${node.scroll.studyUnlock?.level ?? node.chapter}` }}
            </h2>
            <p class="mt-1 mb-0 text-[11px] leading-snug text-stone-400">
              {{ node.status === 'locked-merchant'
                ? 'Хранится у Странствующего монаха в Лавке'
                : 'Проявится по мере изучения знаков главы' }}
            </p>
          </div>
        </div>

        <div v-if="node.scroll.studyUnlock" class="rounded-xl border border-white/8 bg-black/25 px-3 py-2.5">
          <div class="mb-1.5 flex items-center justify-between text-[11px] text-stone-300">
            <span>Открыто знаков главы</span>
            <span class="font-mono font-semibold text-amber-200">
              {{ node.chapterOpenedCount }}/{{ node.scroll.studyUnlock.opened }}
            </span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              class="h-full rounded-full bg-linear-to-r from-emerald-400/80 to-amber-300/90 transition-all duration-300"
              :style="{ width: `${progressPercent}%` }"
            />
          </div>
        </div>

        <p class="m-0 border-l-2 border-amber-200/30 pl-3 text-xs italic leading-relaxed text-stone-300/90">
          «{{ node.scroll.hintText }}»
        </p>

        <button
          v-if="node.status === 'locked-merchant'"
          type="button"
          class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/35 bg-amber-300/12 px-3.5 py-2 text-xs font-medium text-amber-100 transition-colors hover:border-amber-200/55 hover:bg-amber-300/20"
          @click="emit('goToShop')"
        >
          <span class="i-mdi-storefront-outline text-sm text-amber-300" aria-hidden="true" />
          <span>К монаху в Лавку</span>
        </button>
        <button
          v-else
          type="button"
          class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/30 bg-emerald-400/12 px-3.5 py-2 text-xs font-medium text-emerald-100 transition-colors hover:border-emerald-200/50 hover:bg-emerald-400/20"
          @click="emit('goToBook')"
        >
          <span class="i-mdi-book-open-page-variant-outline text-sm text-emerald-300" aria-hidden="true" />
          <span>Открыть Книгу Дао</span>
        </button>
      </template>

      <!-- Unveiled scroll awaiting missing keys -->
      <template v-else>
        <div class="flex items-center gap-3.5">
          <div class="relative grid size-14 shrink-0 place-items-center rounded-xl border border-[#b2915e]/60 bg-linear-to-br from-[#eddab0] via-[#d7be90] to-[#b89766] text-[#38281d] shadow-md">
            <span lang="zh" class="text-3xl leading-none">{{ node.target.char }}</span>
            <span class="absolute right-1.5 bottom-1.5 size-1.75 rounded-[2px] border border-[#913c32] bg-[#913c32]/30" aria-hidden="true" />
          </div>

          <div class="min-w-0">
            <h2 class="m-0 text-sm leading-snug font-semibold text-amber-100">
              {{ node.scroll.title }}
            </h2>
            <p class="mt-0.5 mb-0 text-xs text-amber-200/80">
              <span class="font-mono" lang="zh-Latn-pinyin">{{ formatPinyin(node.target.pinyin) }}</span>
              <span class="text-stone-400"> · {{ node.target.translation }}</span>
            </p>
          </div>
        </div>

        <p class="m-0 border-l-2 border-amber-200/30 pl-3 text-xs italic leading-relaxed text-stone-300/90">
          «{{ node.scroll.hintText }}»
        </p>

        <div class="border-t border-amber-200/10 pt-3">
          <p class="m-0 mb-2 text-[11px] text-stone-400">
            Откройте ключи, чтобы начать сборку:
          </p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="comp in requiredComponents"
              :key="comp.id"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/30 bg-amber-300/10 px-2.5 py-1 text-xs text-amber-100 transition-colors hover:border-amber-200/55 hover:bg-amber-300/20"
              @click="emit('openDictionary', comp.id)"
            >
              <span lang="zh" class="text-sm font-semibold">{{ comp.char }}</span>
              <span class="text-[11px] text-stone-300">{{ comp.translation }}</span>
            </button>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>
