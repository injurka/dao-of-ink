<script setup lang="ts">
import type { CharacterStrokesData } from '@dao-of-ink/data'
import { mediansToScreenStrokes } from '@dao-of-ink/domain'
import { useInkCanvas } from '~/04.features/writing/lib/use-ink-canvas'

interface Props {
  profile: CharacterStrokesData
}

const props = defineProps<Props>()

const {
  containerRef,
  canvasRef,
  guideStrokes,
  showGuide,
  strokes,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  undo,
  clear,
} = useInkCanvas()

watch(() => props.profile.medians, (medians) => {
  guideStrokes.value = mediansToScreenStrokes(medians)
}, { immediate: true })
</script>

<template>
  <details class="group/practice rounded-xl border border-amber-200/15 bg-black/25">
    <summary class="flex cursor-pointer items-center gap-2 rounded-xl p-3.5 text-xs font-semibold text-amber-100 list-none transition-colors hover:bg-amber-200/8 focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-300/70 group-open/practice:rounded-b-none">
      <span class="i-mdi-brush text-sm text-amber-300" aria-hidden="true" />
      Написать знак
      <span class="ml-auto text-[11px] font-normal text-stone-400">Порядок черт</span>
      <span class="i-mdi-chevron-down text-base group-open/practice:rotate-180" aria-hidden="true" />
    </summary>
    <div class="grid items-start gap-3 border-t border-amber-200/12 p-3.5 sm:grid-cols-[12rem_minmax(0,1fr)]">
      <div ref="containerRef" class="aspect-square w-full max-w-48 overflow-hidden rounded-lg ring-1 ring-amber-200/25">
        <canvas
          ref="canvasRef"
          class="block h-full w-full touch-none"
          :aria-label="`Поле для письма знака ${profile.char}`"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        />
      </div>
      <div class="grid gap-2.5">
        <p class="m-0 text-xs leading-relaxed text-stone-200">
          Ведите кисть от цифры вдоль черты. Попробуйте ещё раз по памяти, скрыв образец.
        </p>
        <span aria-live="polite" class="text-[11px] text-stone-400">Нарисовано {{ strokes.length }} · В образце {{ profile.medians.length }}</span>
        <div class="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            class="min-h-8 rounded-lg border border-amber-200/25 px-2.5 text-amber-100 hover:bg-amber-200/10"
            @click="showGuide = !showGuide"
          >
            {{ showGuide ? 'Скрыть образец' : 'Показать образец' }}
          </button>
          <button
            type="button"
            class="min-h-8 rounded-lg border border-white/14 px-2.5 text-stone-200 enabled:hover:bg-white/8 disabled:opacity-40"
            :disabled="!strokes.length"
            @click="undo"
          >
            Отменить черту
          </button>
          <button
            type="button"
            class="min-h-8 rounded-lg border border-white/14 px-2.5 text-stone-200 enabled:hover:bg-white/8 disabled:opacity-40"
            :disabled="!strokes.length"
            @click="clear"
          >
            Очистить
          </button>
        </div>
      </div>
    </div>
  </details>
</template>
