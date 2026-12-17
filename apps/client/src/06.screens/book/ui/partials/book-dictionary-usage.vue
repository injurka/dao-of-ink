<script setup lang="ts">
import type { CharacterData, DictionaryNote } from '@dao-of-ink/data'
import { lexicon, partsOfSpeech } from '@dao-of-ink/data'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { partOfSpeechLesson } from '~/05.widgets/study-lesson/model/study-lesson'
import StudyLessonButton from '~/05.widgets/study-lesson/ui/study-lesson-button.vue'
import { dictionaryCharactersByGlyph } from '../../lib/dictionary-characters'

interface Props {
  character: CharacterData
  note?: DictionaryNote
}

const props = defineProps<Props>()
const emit = defineEmits<{ select: [id: string] }>()

const inventory = useInventoryStore()
const partOfSpeechById = new Map(partsOfSpeech.map(role => [role.id, role]))
const extraRoles: Record<string, { name: string, chineseName: string, description: string } | undefined> = {
  interjection: { name: 'Междометие', chineseName: '叹词', description: 'Выражает реакцию, например удивление или согласие.' },
  onomatopoeia: { name: 'Звукоподражание', chineseName: '拟声词', description: 'Передаёт звук в речи или на письме.' },
}

const compoundWords = computed(() => {
  const unlockedSet = new Set(inventory.unlockedCharacters)

  return lexicon.filter((word) => {
    if (!word.characters || word.characters.length < 2)
      return false

    if (!word.characters.includes(props.character.id))
      return false

    return inventory.isCampaignComplete || word.characters.every(id => unlockedSet.has(id))
  })
})

const roles = computed(() => (props.note?.grammarRoles ?? props.character.partOfSpeech).map((id) => {
  const formula = partOfSpeechById.get(id === 'measure' ? 'measure_word' : id)

  return formula
    ? { ...formula, lesson: partOfSpeechLesson(formula) }
    : { id, color: '#a8a29e', lesson: undefined, ...(extraRoles[id] ?? { name: id, chineseName: '', description: '' }) }
}))
const examples = computed(() => props.note?.examples?.map(example => ({
  ...example,
  parts: example.parts?.flatMap((glyph) => {
    const entry = dictionaryCharactersByGlyph.get(glyph)

    return entry ? [entry] : []
  }),
})))
</script>

<template>
  <section v-if="roles.length || note?.grammar || examples?.length || compoundWords.length" class="rounded-xl border border-amber-200/15 bg-black/25 p-3.5">
    <h4 class="m-0 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200">
      <span class="i-mdi-book-open-variant-outline text-sm" aria-hidden="true" />
      Грамматика и употребление
    </h4>

    <ul v-if="roles.length" class="m-0 mt-2.5 flex flex-wrap gap-1.5 p-0 list-none">
      <li
        v-for="role in roles"
        :key="role.id"
      >
        <StudyLessonButton v-if="role.lesson" :lesson="role.lesson" label="Открыть урок">
          <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: role.color }" aria-hidden="true" />
          {{ role.name }}
          <span lang="zh-Hans" class="text-stone-300">{{ role.chineseName }}</span>
          <span class="i-mdi-book-open-variant-outline text-sm" aria-hidden="true" />
        </StudyLessonButton>
        <span v-else class="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-black/25 px-2.5 py-1 text-xs text-stone-100">
          <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: role.color }" aria-hidden="true" />
          {{ role.name }}
          <span v-if="role.chineseName" lang="zh-Hans" class="text-stone-400">{{ role.chineseName }}</span>
        </span>
      </li>
    </ul>

    <p v-if="note?.grammar" class="m-0 mt-2.5 text-xs leading-relaxed text-stone-200">
      {{ note.grammar }}
    </p>
    <ul v-else-if="roles.some(role => role.description)" class="m-0 mt-2.5 grid gap-1.5 p-0 text-xs leading-relaxed text-stone-300 list-none">
      <li v-for="role in roles" :key="role.id">
        <span v-if="roles.length > 1" class="text-stone-200">{{ role.name }} · </span>{{ role.description }}
      </li>
    </ul>

    <ul v-if="examples?.length" class="m-0 mt-3 grid items-start gap-2 p-0 sm:grid-cols-2 list-none">
      <li v-for="example in examples" :key="example.chinese" class="rounded-lg border border-white/10 bg-white/4 p-2.5">
        <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span lang="zh-Hans" class="text-base leading-tight text-amber-100">{{ example.chinese }}</span>
          <span lang="zh-Latn-pinyin" class="text-xs text-stone-400">{{ formatPinyin(example.pinyin) }}</span>
        </div>
        <p class="m-0 mt-1 text-xs text-stone-200">
          {{ example.translation }}
        </p>
        <div v-if="example.parts?.length" class="mt-2 flex flex-wrap gap-1.5">
          <template v-for="part in example.parts" :key="part.id">
            <span v-if="part.id === character.id" class="rounded-md border border-white/10 px-2 py-1 text-[11px] text-stone-300">
              <span lang="zh-Hans" class="text-amber-100">{{ part.char }}</span> {{ part.translation }}
            </span>
            <button
              v-else
              type="button"
              class="rounded-md border border-amber-200/20 bg-amber-400/8 px-2 py-1 text-[11px] text-stone-200 hover:border-amber-200/50"
              @click="emit('select', part.id)"
            >
              <span lang="zh-Hans" class="text-amber-100">{{ part.char }}</span> {{ part.translation }}
              <span class="i-mdi-arrow-top-right inline-block text-[9px] text-amber-200" aria-hidden="true" />
            </button>
          </template>
        </div>
        <p v-if="example.note" class="m-0 mt-2 text-[11px] leading-relaxed text-stone-300">
          {{ example.note }}
        </p>
      </li>
    </ul>

    <div v-if="compoundWords.length" class="mt-3 border-t border-white/10 pt-3">
      <h5 class="m-0 text-[11px] font-semibold uppercase tracking-wider text-amber-200/85">
        Слова с этим знаком
      </h5>
      <ul class="m-0 mt-2 grid gap-1.5 p-0 sm:grid-cols-2 list-none">
        <li
          v-for="word in compoundWords"
          :key="word.id"
          class="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/4 px-2.5 py-1.5"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-baseline gap-x-2">
              <span lang="zh-Hans" class="text-sm font-semibold text-amber-100">{{ word.form }}</span>
              <span lang="zh-Latn-pinyin" class="font-mono text-[11px] text-amber-300/85">{{ formatPinyin(word.pinyin) }}</span>
            </div>
            <div class="truncate text-[11px] text-stone-300">
              {{ word.gloss.lemma }}
            </div>
          </div>
          <KitSpeakBtn :text="word.form" size="xs" />
        </li>
      </ul>
    </div>
  </section>
</template>
