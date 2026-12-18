<script setup lang="ts">
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { matchCharacterSearch } from '~/02.shared/lib/match-character-search'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { constructionLesson, wordLesson } from '~/05.widgets/study-lesson/model/study-lesson'
import StudyLessonButton from '~/05.widgets/study-lesson/ui/study-lesson-button.vue'

const amulet = useAmuletStore()
const inventory = useInventoryStore()

const section = ref<'formulas' | 'words'>('formulas')
const query = ref('')

const matchingWords = computed(() => {
  const matches = matchCharacterSearch(query.value, { includeTranslation: true })

  return amulet.phraseLexicon.filter(word => matches({
    char: word.form,
    pinyin: word.pinyin,
    translation: word.gloss.lemma,
  }))
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="flex shrink-0 flex-wrap gap-2 border-b border-amber-200/12 p-3" role="group" aria-label="Книга фраз">
      <button
        type="button"
        class="rounded-lg border border-amber-200/20 px-2.5 py-1 text-xs text-stone-200 aria-pressed:bg-amber-200/15 aria-pressed:text-amber-100"
        :aria-pressed="section === 'formulas'"
        @click="section = 'formulas'"
      >
        Конструкции
      </button>
      <button
        type="button"
        class="rounded-lg border border-amber-200/20 px-2.5 py-1 text-xs text-stone-200 aria-pressed:bg-amber-200/15 aria-pressed:text-amber-100"
        :aria-pressed="section === 'words'"
        @click="section = 'words'"
      >
        {{ inventory.isCampaignComplete ? 'Все слова' : 'Открытые слова' }} ({{ amulet.phraseLexicon.length }})
      </button>
      <input
        v-if="section === 'words'"
        v-model="query"
        type="search"
        aria-label="Поиск по фразовому словарю"
        placeholder="Поиск"
        class="min-w-0 flex-1 basis-36 rounded-lg border border-amber-200/20 bg-black/25 px-2.5 py-1 text-xs text-amber-100"
      >
    </div>

    <KitScrollbar variant="ink" class="min-h-0 flex-1">
      <div v-if="section === 'formulas'" class="grid gap-3 p-3 lg:grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))]">
        <p v-if="!amulet.phraseGuides.length" class="text-xs text-stone-400">
          Купите первую формулу, чтобы увидеть её гнёзда и примеры фраз.
        </p>

        <article
          v-for="guide in amulet.phraseGuides"
          :key="guide.formulaId"
          class="rounded-xl border border-amber-200/18 bg-white/[0.03] p-3"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <h3 class="m-0 text-xs font-semibold text-amber-100">
              {{ guide.title }} <span class="text-amber-300" lang="zh-Hans">{{ guide.chineseTitle }}</span>
            </h3>
            <StudyLessonButton :lesson="constructionLesson(guide.formulaId)" icon-only />
          </div>
          <div v-if="guide.example" class="mt-1 text-xs text-stone-300">
            <b class="text-amber-100" lang="zh-Hans">{{ guide.example.text }}</b> · {{ guide.example.translation }}
          </div>

          <ul class="mt-2 grid list-none gap-1.5 p-0">
            <li v-for="slot in guide.slots" :key="slot.slotIndex" class="text-xs">
              <span class="font-semibold text-stone-200">{{ slot.label }}</span>
              <span class="text-stone-400"> — {{ slot.requirement }}</span>
              <div v-if="slot.suggestions.length" class="mt-0.5 flex flex-wrap gap-1">
                <span
                  v-for="suggestion in slot.suggestions"
                  :key="suggestion.lexemeId"
                  class="rounded border border-amber-200/15 bg-black/20 px-1 py-0.5 text-[10px] text-stone-300"
                >
                  <b class="text-amber-100" lang="zh-Hans">{{ suggestion.form }}</b>
                  {{ suggestion.translation }}
                </span>
              </div>
            </li>
          </ul>

          <div v-if="guide.phrases.length" class="mt-2 grid gap-1 border-t border-white/8 pt-1.5">
            <div v-for="phrase in guide.phrases" :key="phrase.text" class="text-xs text-stone-300">
              <span class="text-amber-100" lang="zh-Hans">{{ phrase.text }}</span> · {{ phrase.translation }}
            </div>
          </div>
        </article>
      </div>

      <div v-else class="p-3">
        <p v-if="!matchingWords.length" class="text-xs text-stone-400">
          {{ query.trim() ? 'Слова по этому запросу не найдены.' : 'Слова появятся здесь по мере открытия их знаков.' }}
        </p>
        <ul v-else class="m-0 grid list-none gap-2 p-0 lg:grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
          <li
            v-for="word in matchingWords"
            :key="word.id"
            class="rounded-lg border border-amber-200/18 bg-white/[0.03] px-3 py-2"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <b class="text-lg text-amber-100" lang="zh-Hans">{{ word.form }}</b>
                <span class="ml-2 font-mono text-xs text-amber-300/90">{{ formatPinyin(word.pinyin) }}</span>
              </div>
              <StudyLessonButton :lesson="wordLesson(word)" icon-only />
            </div>
            <div class="text-xs text-stone-200">
              {{ word.gloss.lemma }}
            </div>
          </li>
        </ul>
      </div>
    </KitScrollbar>
  </div>
</template>
