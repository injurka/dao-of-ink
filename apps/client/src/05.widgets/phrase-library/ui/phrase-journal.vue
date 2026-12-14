<script setup lang="ts">
import type { PhraseJournalEntry } from '@dao-of-ink/domain'
import type { StudyLesson } from '~/05.widgets/study-lesson/model/study-lesson'
import { allCharacters } from '@dao-of-ink/data'
import { evaluateFormula, getSpellFormulaById } from '@dao-of-ink/domain'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { constructionLesson } from '~/05.widgets/study-lesson/model/study-lesson'
import StudyLessonButton from '~/05.widgets/study-lesson/ui/study-lesson-button.vue'

const inventory = useInventoryStore()

const visibleCount = ref(40)

const characterById = new Map(allCharacters.map(character => [character.id, character]))
const entries = computed(() => inventory.phraseJournal.slice(0, visibleCount.value))

function addPhraseBreakdown(lesson: StudyLesson, entry: PhraseJournalEntry): StudyLesson {
  const formula = getSpellFormulaById(entry.formulaId)
  const cells = entry.characterIds.map(id => characterById.get(id) ?? null)

  if (!lesson.featured || !formula || cells.includes(null) || cells.map(cell => cell?.char).join('') !== entry.text)
    return lesson

  const parse = evaluateFormula(cells, formula)

  if (!parse.valid)
    return lesson

  const parts = parse.fills.flatMap(({ characters, slot }) =>
    characters.length ? [[characters.map(character => character.char).join(''), slot.label] as const] : [])

  return { ...lesson, featured: { ...lesson.featured, parts } }
}
</script>

<template>
  <KitScrollbar variant="ink" class="min-h-0 flex-1">
    <div class="p-3">
      <p v-if="!entries.length" class="text-xs leading-relaxed text-stone-400">
        Здесь появятся фразы из готовых амулетов и песочницы.
      </p>
      <div class="grid gap-2 lg:grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
        <article
          v-for="entry in entries"
          :key="entry.text"
          class="rounded-xl border border-amber-200/18 bg-white/[0.03] p-3"
        >
          <span class="text-lg font-bold tracking-wider text-amber-100" lang="zh-Hans">{{ entry.text }}</span>
          <div class="font-mono text-xs text-amber-300/90">
            {{ formatPinyin(entry.pinyin) }}
          </div>
          <div class="mt-0.5 text-xs text-stone-300">
            {{ entry.translation }}
          </div>

          <div class="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
            <span v-if="entry.sourceCounts?.lesson" class="rounded-full bg-amber-300/20 px-1.5 py-0.5 text-amber-100">Амулет {{ entry.sourceCounts.lesson }}×</span>
            <span v-if="entry.sourceCounts?.free" class="rounded-full bg-stone-400/25 px-1.5 py-0.5 text-stone-200">Вне урока {{ entry.sourceCounts.free }}×</span>
          </div>
          <div class="mt-1 flex items-center justify-between gap-2 border-t border-white/8 pt-1 text-[10px] text-stone-400">
            <span class="truncate">{{ entry.formulaTitle }}</span>
            <span class="shrink-0">
              {{ entry.times }}× · день {{ entry.firstDay }}<template v-if="entry.lastDay !== entry.firstDay">–{{ entry.lastDay }}</template>
            </span>
          </div>
          <div class="mt-2">
            <StudyLessonButton
              :lesson="constructionLesson(entry.formulaId, { chinese: entry.text, pinyin: entry.pinyin, translation: entry.translation })"
              :prepare="lesson => addPhraseBreakdown(lesson, entry)"
              label="Разобрать фразу"
            />
          </div>
        </article>
      </div>
      <button
        v-if="entries.length < inventory.phraseJournal.length"
        type="button"
        class="mt-3 rounded-lg border border-amber-200/20 px-3 py-1.5 text-xs text-amber-100 hover:bg-amber-200/15"
        @click="visibleCount += 40"
      >
        Показать ещё
      </button>
    </div>
  </KitScrollbar>
</template>
