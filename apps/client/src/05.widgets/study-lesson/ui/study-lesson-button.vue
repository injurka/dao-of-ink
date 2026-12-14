<script setup lang="ts">
import type { StudyLesson } from '../model/study-lesson'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import StudyLessonDialog from './study-lesson-dialog.vue'

interface Props {
  lesson: StudyLesson | undefined
  label?: string
  iconOnly?: boolean
  prepare?: (lesson: StudyLesson) => StudyLesson
}

const props = defineProps<Props>()
const trigger = useTemplateRef('trigger')
const openedLesson = shallowRef<StudyLesson>()

function openLesson() {
  if (!props.lesson)
    return

  openedLesson.value = props.prepare?.(props.lesson) ?? props.lesson
  playUiSound('select')
}

function closeLesson() {
  openedLesson.value = undefined
  void nextTick(() => trigger.value?.focus({ preventScroll: true }))
}
</script>

<template>
  <button
    v-if="lesson"
    ref="trigger"
    type="button"
    aria-haspopup="dialog"
    :aria-label="`${label ?? 'Подробнее'} · ${lesson.title}`"
    class="inline-flex shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-amber-200"
    :class="iconOnly
      ? 'size-7 text-amber-200/75 hover:bg-amber-400/12 hover:text-amber-100'
      : 'min-h-8 gap-1.5 border border-amber-300/30 bg-amber-400/8 px-2.5 py-1 text-xs font-medium text-amber-100 hover:border-amber-300/55 hover:bg-amber-400/18'"
    @click="openLesson"
  >
    <slot>
      <span class="i-mdi-book-open-variant-outline text-sm" aria-hidden="true" />
      <span v-if="!iconOnly">{{ label ?? 'Подробнее' }}</span>
    </slot>
  </button>
  <StudyLessonDialog v-if="openedLesson" :lesson="openedLesson" @close="closeLesson" />
</template>
