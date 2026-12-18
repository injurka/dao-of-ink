<script setup lang="ts">
import type { StudyLesson } from '../model/study-lesson'
import KitCursor from '~/01.kit/kit-cursor/ui/kit-cursor.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useUiStore } from '~/02.shared/stores/ui.store'
import StudyLessonExample from './study-lesson-example.vue'

interface Props {
  lesson: StudyLesson
}

defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

const ui = useUiStore()
const dialog = useTemplateRef('dialog')
const titleId = useId()
let closeNotified = false

watch(() => ui.currentScreen, closeDialog)

function notifyClose() {
  if (closeNotified)
    return

  closeNotified = true
  emit('close')
}
function closeDialog() {
  if (dialog.value?.open)
    dialog.value.close()

  notifyClose()
}
function handleToggle(event: Event) {
  if ((event as Event & { newState?: string }).newState === 'closed')
    notifyClose()
}
function dismissFromBackdrop(event: MouseEvent) {
  const bounds = dialog.value?.getBoundingClientRect()

  if (bounds && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom))
    closeDialog()
}

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="study-lesson-dialog m-auto max-h-[calc(100dvh-1.5rem)] w-[min(42rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-[#9a6a39] bg-[#21170f] p-0 text-stone-100 shadow-[0_24px_92px_#000b] backdrop:bg-black/72"
    @close="notifyClose"
    @toggle="handleToggle"
    @cancel="notifyClose"
    @click.self="dismissFromBackdrop"
    @keydown.escape.stop.prevent="closeDialog"
    @wheel.stop
  >
    <KitCursor in-dialog />
    <header class="flex shrink-0 items-start justify-between gap-3 border-b border-amber-200/18 bg-gradient-to-br from-[#3a2616] to-[#261a11] px-4 py-3.5 sm:px-6 sm:py-4">
      <div class="min-w-0">
        <p class="m-0 text-[11px] font-semibold uppercase tracking-widest text-amber-300/85">
          {{ lesson.category }}
        </p>
        <h2 :id="titleId" class="m-0 mt-1 text-lg font-bold leading-tight text-amber-100 sm:text-2xl">
          {{ lesson.title }}
        </h2>
        <p v-if="lesson.chinese" class="m-0 mt-1 flex flex-wrap items-baseline gap-x-2 text-sm text-amber-200">
          <span lang="zh-Hans">{{ lesson.chinese }}</span>
          <span v-if="lesson.pinyin" class="text-xs text-stone-300" lang="zh-Latn-pinyin">{{ formatPinyin(lesson.pinyin) }}</span>
        </p>
      </div>
      <form method="dialog" class="shrink-0" @submit.prevent="closeDialog">
        <button
          type="submit"
          autofocus
          class="grid size-9 place-items-center rounded-lg border border-amber-200/25 text-lg text-amber-100 hover:bg-amber-300/15 focus-visible:outline-2 focus-visible:outline-amber-200"
          aria-label="Закрыть урок"
        >
          <span class="i-mdi-close" aria-hidden="true" />
        </button>
      </form>
    </header>
    <div class="study-lesson-content min-h-0 overflow-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
      <div class="grid gap-4">
        <StudyLessonExample v-if="lesson.featured" :example="lesson.featured" />
        <p v-if="lesson.intro" class="m-0 text-sm leading-relaxed text-stone-200">
          {{ lesson.intro }}
        </p>
        <ol v-if="lesson.steps?.length" aria-label="Порядок слов" class="m-0 flex flex-wrap items-center gap-1.5 p-0 list-none">
          <li v-for="(step, index) in lesson.steps" :key="index" class="flex items-center gap-1.5">
            <span v-if="index" aria-hidden="true" class="text-amber-400">→</span>
            <span class="rounded-lg border border-amber-200/25 bg-amber-400/10 px-2 py-1 text-xs text-amber-100">{{ step }}</span>
          </li>
        </ol>
        <section v-for="section in lesson.sections" :key="section.title">
          <h3 class="m-0 text-sm font-semibold text-amber-200">
            {{ section.title }}
          </h3>
          <p class="m-0 mt-1 text-sm leading-relaxed text-stone-200">
            {{ section.text }}
          </p>
        </section>
        <section v-if="lesson.examples?.length" class="grid gap-2">
          <h3 class="m-0 text-sm font-semibold text-amber-200">
            Примеры
          </h3>
          <StudyLessonExample v-for="example in lesson.examples" :key="example.chinese" :example="example" />
        </section>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.study-lesson-dialog[open] {
  display: flex;
  flex-direction: column;
}

.study-lesson-content {
  color-scheme: dark;
  scrollbar-color: #9a6a39 transparent;
  scrollbar-width: thin;
}
</style>
