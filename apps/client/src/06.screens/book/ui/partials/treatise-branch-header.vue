<script setup lang="ts">
import type { TreatiseBranchProgress } from '@dao-of-ink/domain'
import type { TreatiseBranchNav } from '../../model'
import type { StudyLesson } from '~/05.widgets/study-lesson/model/study-lesson'
import { allCharacters, dictionaryNotes } from '@dao-of-ink/data'
import { signsLabel } from '~/02.shared/lib/signs-label'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import StudyLessonButton from '~/05.widgets/study-lesson/ui/study-lesson-button.vue'
import { getBranchIconClass } from '../../lib/branch-icons'

interface Props {
  branch: TreatiseBranchProgress
  nav: TreatiseBranchNav
  detailOpen?: boolean
  /** До архива не показываем полный размер ветви. */
  showTotals?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showTotals: true,
})
const emit = defineEmits<{
  back: []
  closeDetail: []
  switchBranch: [groupId: string]
}>()
const inventory = useInventoryStore()
const characterById = new Map(allCharacters.map(character => [character.id, character]))

const branchLesson = computed<StudyLesson>(() => ({
  title: props.branch.group.name,
  category: 'Ветвь Трактата',
  intro: props.branch.group.description,
  sections: [
    { title: 'Как читать древо', text: 'Золотые линии ведут от частей к составным знакам. Бирюзовый пунктир соединяет формы одного ключа. Число у знака показывает, сколько других знаков содержат его или его формы в выбранном разделе.' },
    { title: 'Как исследовать ветвь', text: 'Выберите знак, чтобы раскрыть его состав и все сочетания. Большие семейства можно прокручивать. Нажмите на прицел рядом с сочетанием, чтобы найти его на схеме. Масштаб меняется кнопками или двумя пальцами.' },
    { title: 'Что искать в знаке', text: 'Знакомая часть может подсказать значение или звучание. В словаре можно проверить чтение знака и посмотреть, как он употребляется.' },
  ],
}))

function addBranchExamples(lesson: StudyLesson): StudyLesson {
  const unlocked = new Set(inventory.unlockedCharacters)
  const examples = props.branch.slots
    .filter(({ isUnlocked, character }) => isUnlocked && character.components.length && character.components.every(id => unlocked.has(id)))
    .slice(0, 2)
    .map(({ character }) => ({
      chinese: character.char,
      pinyin: character.pinyin,
      translation: character.translation,
      note: dictionaryNotes[character.char]?.structure?.note,
      parts: [...new Set(character.components)].flatMap((id) => {
        const part = characterById.get(id)

        return part ? [[part.char, part.translation] as const] : []
      }),
    }))

  return { ...lesson, examples }
}
</script>

<template>
  <header class="flex shrink-0 flex-wrap items-center gap-x-1.5 gap-y-2 border-b border-white/8 bg-black/22 px-3 py-2 sm:gap-3 sm:px-4">
    <button
      v-if="detailOpen"
      type="button"
      class="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/12 px-2.5 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:border-amber-200/65 hover:bg-amber-400/20"
      @click="emit('closeDetail')"
    >
      <span
        class="i-mdi-arrow-left text-sm"
        aria-hidden="true"
      />
      К древу
    </button>

    <button
      v-else
      type="button"
      class="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/12 px-2.5 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:border-amber-200/65 hover:bg-amber-400/20"
      @click="emit('back')"
    >
      <span
        class="i-mdi-arrow-left text-sm"
        aria-hidden="true"
      />
      <span>К ветвям</span>
    </button>

    <div class="flex min-w-0 grow basis-[65%] items-center gap-2 sm:basis-72">
      <div
        class="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/30 bg-[#251b12] text-base text-amber-300 sm:flex"
        aria-hidden="true"
      >
        <span :class="getBranchIconClass(branch.group.icon)" />
      </div>

      <h3 class="m-0 min-w-0 text-sm font-semibold leading-tight text-amber-100 sm:text-base">
        {{ branch.group.name }}
      </h3>

      <div class="flex shrink-0 items-center gap-1.5 text-[11px]">
        <span class="rounded-lg border border-amber-200/15 bg-black/30 px-2 py-0.5 font-mono text-amber-200">
          <template v-if="showTotals">{{ branch.unlockedCount }}/{{ branch.totalCount }}</template>
          <template v-else>{{ signsLabel(branch.unlockedCount) }}</template>
        </span>
        <span
          v-if="branch.masteredCount > 0"
          class="hidden rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-emerald-300 sm:block"
        >
          Осв. {{ branch.masteredCount }}
        </span>
        <span
          v-if="branch.dueCount > 0"
          class="hidden items-center gap-1 rounded-lg border border-amber-300/30 bg-amber-400/12 px-2 py-0.5 font-mono text-amber-200 sm:inline-flex"
        >
          <span
            class="i-mdi-brain text-xs text-amber-300"
            aria-hidden="true"
          />
          {{ branch.dueCount }}
        </span>
      </div>
    </div>

    <StudyLessonButton
      v-if="!detailOpen"
      :lesson="branchLesson"
      :prepare="addBranchExamples"
      label="О ветви"
    />
    <slot v-if="!detailOpen" />

    <!-- Быстрое перелистывание соседних ветвей -->
    <div
      v-if="!detailOpen"
      class="flex shrink-0 items-center gap-1"
    >
      <button
        type="button"
        class="grid h-7 w-7 place-items-center rounded-lg border border-white/10 bg-black/30 text-stone-300 transition-colors enabled:hover:border-amber-300/40 enabled:hover:text-amber-100 disabled:opacity-35"
        :disabled="!nav.prevId"
        :aria-label="nav.prevName ? `Предыдущая ветвь: ${nav.prevName}` : 'Нет предыдущей ветви'"
        @click="nav.prevId && emit('switchBranch', nav.prevId)"
      >
        <span
          class="i-mdi-chevron-left text-base"
          aria-hidden="true"
        />
      </button>

      <span class="px-1 font-mono text-[11px] text-stone-400">
        {{ nav.index + 1 }}/{{ nav.total }}
      </span>

      <button
        type="button"
        class="grid h-7 w-7 place-items-center rounded-lg border border-white/10 bg-black/30 text-stone-300 transition-colors enabled:hover:border-amber-300/40 enabled:hover:text-amber-100 disabled:opacity-35"
        :disabled="!nav.nextId"
        :aria-label="nav.nextName ? `Следующая ветвь: ${nav.nextName}` : 'Нет следующей ветви'"
        @click="nav.nextId && emit('switchBranch', nav.nextId)"
      >
        <span
          class="i-mdi-chevron-right text-base"
          aria-hidden="true"
        />
      </button>
    </div>
  </header>
</template>
