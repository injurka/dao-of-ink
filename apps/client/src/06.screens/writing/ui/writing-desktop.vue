<script setup lang="ts">
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import { useInkCanvas } from '../lib/use-ink-canvas'

const writingStore = useWritingStore()
const {
  canvasRef,
  strokes,
  isDrawing,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  undo,
  clear,
} = useInkCanvas()

let outcomeTimer: ReturnType<typeof setTimeout> | undefined

watch(() => writingStore.lastOutcome, (outcome) => {
  clearTimeout(outcomeTimer)
  if (outcome) {
    outcomeTimer = setTimeout(() => writingStore.clearOutcome(), 5000)
  }
})

onBeforeUnmount(() => clearTimeout(outcomeTimer))

function handlePointerDown(e: PointerEvent) {
  writingStore.clearOutcome()
  onPointerDown(e)
}
async function create() {
  if (strokes.value.length === 0 || writingStore.isRecognizing)
    return
  const plainStrokes = strokes.value.map(stroke => stroke.map(p => ({ x: p.x, y: p.y })))
  const outcome = await writingStore.recognize(plainStrokes)
  if (outcome.status !== 'not-found') {
    clear()
  }
}
</script>

<template>
  <div class="w-full h-full bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden text-slate-200">
    <!-- Header -->
    <div class="absolute top-10 left-0 right-0 flex flex-col items-center pointer-events-none select-none">
      <div class="text-amber-200/90 text-2xl tracking-[0.3em] font-medium">
        书法 Каллиграфия
      </div>
      <div class="text-slate-500 text-sm mt-1">
        Нарисуйте иероглиф тушью — и он пополнит ваш инвентарь
      </div>
    </div>

    <!-- Canvas Frame -->
    <div class="relative p-3 rounded-lg bg-gradient-to-b from-amber-950/60 to-slate-900/80 border border-amber-900/50 shadow-[0_0_40px_rgba(0,0,0,0.8)]">
      <canvas
        ref="canvasRef"
        class="block rounded-sm touch-none"
        @pointerdown="handlePointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      />

      <!-- Recognition Result Card -->
      <Transition
        enter-active-class="transition-all duration-300 ease-out"
        enter-from-class="opacity-0 translate-y-3 scale-95"
        leave-active-class="transition-all duration-200 ease-in"
        leave-to-class="opacity-0 translate-y-3 scale-95"
      >
        <div
          v-if="writingStore.lastOutcome"
          class="absolute left-1/2 -translate-x-1/2 -bottom-24 z-20 flex items-center gap-4 px-5 py-3 rounded-lg border backdrop-blur-md shadow-2xl"
          :class="writingStore.lastOutcome.status === 'not-found'
            ? 'bg-red-950/80 border-red-800/60'
            : 'bg-slate-900/90 border-amber-500/50'"
        >
          <template v-if="writingStore.lastOutcome.status !== 'not-found'">
            <div class="text-5xl text-amber-100 font-medium leading-none">
              {{ writingStore.lastOutcome.char }}
            </div>
            <div class="flex flex-col">
              <span class="text-amber-300/90 text-sm">{{ writingStore.lastOutcome.pinyin }}</span>
              <span class="text-slate-300 text-sm">{{ writingStore.lastOutcome.translation }}</span>
              <span
                class="text-xs mt-0.5"
                :class="writingStore.lastOutcome.status === 'added' ? 'text-emerald-400' : 'text-slate-500'"
              >
                {{ writingStore.lastOutcome.status === 'added' ? 'Добавлено в инвентарь' : 'Уже есть в инвентаре' }}
              </span>
            </div>
          </template>
          <template v-else>
            <div class="i-mdi-brush-off text-2xl text-red-400/80" />
            <div class="text-sm text-red-200/90">
              Не удалось распознать иероглиф.<br>
              <span class="text-red-300/60 text-xs">Попробуйте вывести черты точнее.</span>
            </div>
          </template>
        </div>
      </Transition>
    </div>

    <!-- Controls -->
    <div class="flex items-center gap-3 mt-6 mb-24">
      <button
        class="flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/80 border border-slate-700/60 text-slate-300 hover:text-amber-200 hover:border-amber-700/50 transition-all active:scale-95 disabled:opacity-30 disabled:pointer-events-none"
        :disabled="strokes.length === 0"
        @click="undo"
      >
        <div class="i-mdi-undo text-lg" />
        <span class="text-sm">Штрих назад</span>
      </button>

      <button
        class="flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/80 border border-slate-700/60 text-slate-300 hover:text-red-300 hover:border-red-800/60 transition-all active:scale-95 disabled:opacity-30 disabled:pointer-events-none"
        :disabled="strokes.length === 0"
        @click="clear"
      >
        <div class="i-mdi-eraser text-lg" />
        <span class="text-sm">Стереть</span>
      </button>

      <button
        class="flex items-center gap-2 px-6 py-2 rounded-full bg-amber-500/15 border border-amber-500/60 text-amber-200 hover:bg-amber-500/25 hover:shadow-[0_0_18px_rgba(245,158,11,0.35)] transition-all active:scale-95 disabled:opacity-30 disabled:pointer-events-none"
        :disabled="strokes.length === 0 || writingStore.isRecognizing || isDrawing"
        @click="create"
      >
        <div
          class="text-lg"
          :class="writingStore.isRecognizing ? 'i-mdi-loading animate-spin' : 'i-mdi-brush'"
        />
        <span class="text-sm font-medium">{{ writingStore.isRecognizing ? 'Постижение...' : 'Создать' }}</span>
      </button>

      <div class="text-slate-600 text-xs w-20 text-right select-none">
        Штрихов: {{ strokes.length }}
      </div>
    </div>
  </div>
</template>
