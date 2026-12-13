<script setup lang="ts">
interface Props {
  isSrsMode: boolean
  strokeCount: number
  showGrid: boolean
  showGuide: boolean
  hasGuide: boolean
  canAffordInk: boolean
  hasMeaningReviews: boolean
  canSubmit: boolean
  isRecognizing: boolean
  inkCost: number
  inkStock: number
  hideTools?: boolean
  showNext?: boolean
  retryFromMemory?: boolean
}

withDefaults(defineProps<Props>(), {
  hideTools: false,
  showNext: false,
})

const emit = defineEmits<{
  undo: []
  clear: []
  toggleGrid: []
  toggleGuide: []
  openReview: []
  submit: []
  skipSrs: []
}>()
</script>

<template>
  <div class="writing-action-bar flex flex-col gap-1.5">
    <div class="writing-action-row flex items-center justify-between gap-2.5">
      <!-- Floating Canvas Tool Dock (Edit + Overlay View) -->
      <div
        v-if="!hideTools"
        class="writing-tool-dock inline-flex shrink-0 items-center gap-1 rounded-2xl border border-amber-200/18 bg-[#18130e]/84 p-1 shadow-[0_12px_30px_rgba(3,8,20,0.45)] backdrop-blur-md"
        role="toolbar"
        aria-label="Инструменты холста"
      >
        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-stone-200 transition-all hover:border-amber-200/25 hover:bg-white/6 hover:text-amber-100 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
          aria-label="Назад"
          aria-keyshortcuts="Control+Z Meta+Z"
          title="Отменить последний штрих (Ctrl+Z)"
          :disabled="strokeCount === 0"
          @click="emit('undo')"
        >
          <span class="i-mdi-undo text-lg" aria-hidden="true" />
        </button>

        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-stone-200 transition-all hover:border-rose-400/35 hover:bg-rose-950/40 hover:text-rose-200 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
          aria-label="Стереть"
          aria-keyshortcuts="Escape"
          title="Стереть все штрихи (Esc)"
          :disabled="strokeCount === 0"
          @click="emit('clear')"
        >
          <span class="i-mdi-eraser text-lg" aria-hidden="true" />
        </button>

        <span class="mx-0.5 h-5 w-px bg-white/10" aria-hidden="true" />

        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-all active:scale-95"
          :class="showGrid
            ? 'border-amber-300/35 bg-amber-400/18 text-amber-100'
            : 'border-transparent text-stone-400 hover:bg-white/6 hover:text-stone-200'"
          title="Показать или скрыть сетку 米字格"
          aria-label="Сетка"
          :aria-pressed="showGrid"
          @click="emit('toggleGrid')"
        >
          <span class="i-mdi-grid text-lg" aria-hidden="true" />
        </button>

        <button
          v-if="hasGuide"
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-all active:scale-95"
          :class="showGuide
            ? 'border-amber-300/35 bg-amber-400/18 text-amber-100'
            : 'border-transparent text-stone-400 hover:bg-white/6 hover:text-stone-200'"
          title="Показать или скрыть трафарет знака"
          aria-label="Трафарет"
          :aria-pressed="showGuide"
          @click="emit('toggleGuide')"
        >
          <span
            class="text-lg"
            :class="showGuide ? 'i-mdi-eye-outline' : 'i-mdi-eye-off-outline'"
            aria-hidden="true"
          />
        </button>
      </div>

      <!-- Separate Primary Action CTA -->
      <button
        v-if="!retryFromMemory"
        type="button"
        data-coach="writing-submit"
        class="writing-primary-btn inline-flex h-[2.875rem] min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-amber-400/55 bg-[#1c150e]/85 bg-gradient-to-b from-amber-500/30 to-amber-700/24 px-2 text-sm font-semibold sm:px-5 text-amber-100 shadow-[0_12px_28px_rgba(3,8,20,0.5),0_0_22px_rgba(245,158,11,0.18)] backdrop-blur-md transition-all hover:border-amber-300/85 hover:from-amber-400/40 hover:to-amber-600/32 active:scale-95 disabled:pointer-events-none disabled:opacity-55"
        :disabled="!canSubmit"
        aria-keyshortcuts="Enter"
        :title="inkCost === 0
          ? 'Тушь не расходуется'
          : canAffordInk
            ? `Затратит ${inkCost} туши (в запасе ${inkStock})`
            : `Недостаточно туши: нужно ${inkCost}, в запасе ${inkStock}`"
        @click="emit('submit')"
      >
        <span
          class="text-base"
          :class="isRecognizing ? 'i-mdi-loading animate-spin' : 'i-mdi-brush'"
          aria-hidden="true"
        />
        <span>{{ isRecognizing ? 'Проверяем…' : isSrsMode ? 'Запечатлеть' : 'Создать' }}</span>
        <span
          v-if="inkCost === 0"
          class="inline-flex items-center gap-0.5 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-200"
        >
          Без туши
        </span>
        <span
          v-else
          class="inline-flex items-center justify-center gap-1 rounded-md border bg-black/30 px-1.5 py-0.5 font-mono text-[10px] leading-none"
          :class="canAffordInk
            ? 'border-amber-200/25 text-amber-200'
            : 'border-rose-400/40 text-rose-200'"
        >
          <span class="i-mdi-water-outline shrink-0 text-[11px]" aria-hidden="true" />
          <span class="leading-none">{{ inkCost }}</span>
        </span>
      </button>

      <button
        v-if="showNext"
        type="button"
        data-coach="writing-next"
        class="writing-next-btn inline-flex h-[2.875rem] shrink-0 items-center justify-center gap-1 rounded-xl border border-amber-200/25 bg-[#18130e]/84 px-2 text-xs font-medium text-amber-100 transition-colors hover:border-amber-300/60 disabled:opacity-50"
        :title="retryFromMemory ? undefined : 'Следующий знак без расхода туши'"
        :disabled="isRecognizing"
        @click="emit('skipSrs')"
      >
        <span>{{ retryFromMemory ? 'Снова по памяти' : 'Далее' }}</span>
        <span class="i-mdi-skip-next hidden text-lg sm:inline-block" aria-hidden="true" />
      </button>
    </div>

    <!-- Low ink -->
    <div
      v-if="!canAffordInk"
      role="status"
      class="flex items-center justify-between gap-2 rounded-xl border border-rose-400/25 bg-[#1b1210]/85 px-3 py-1.5 text-xs text-rose-200/95 shadow-md backdrop-blur-md"
    >
      <span class="inline-flex min-w-0 items-center gap-1.5 truncate">
        <span class="i-mdi-water-off-outline shrink-0 text-sm text-rose-300" aria-hidden="true" />
        <span class="truncate">Мало туши ({{ inkStock }}/{{ inkCost }})</span>
      </span>
      <button
        type="button"
        class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300/35 bg-amber-400/14 px-2 py-0.5 text-[11px] font-semibold text-amber-100 transition-colors hover:border-amber-300/65 hover:bg-amber-400/24"
        @click="emit('openReview')"
      >
        <span>{{ hasMeaningReviews ? 'К карточкам' : 'В Лавку' }}</span>
        <span class="i-mdi-arrow-right text-xs" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
@media (max-height: 540px) {
  .writing-tool-dock {
    padding: 0.2rem;
    border-radius: 0.875rem;
  }

  .writing-tool-dock button {
    width: 2rem;
    height: 2rem;
    border-radius: 0.65rem;
  }

  .writing-primary-btn,
  .writing-next-btn {
    height: 2.35rem;
  }

  .writing-primary-btn {
    padding-inline: 0.9rem;
    border-radius: 0.875rem;
    font-size: 0.78rem;
  }
}
</style>
