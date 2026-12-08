<script setup lang="ts">
import type { DrawnStroke } from '@dao-of-ink/domain'
import type { WorkbenchDrawerSide } from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import type { WritingDebugBridge } from '~/04.features/dev-tools/model/dev-tools.store'
import { strokeData } from '@dao-of-ink/data'
import { mediansToScreenStrokes } from '@dao-of-ink/domain'
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import KitWorkbenchLayout from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useDevToolsStore } from '~/04.features/dev-tools/model/dev-tools.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import { useInkCanvas } from '../lib/use-ink-canvas'
import WritingBackground from './writing-background.vue'
import WritingCompendium from './writing-compendium.vue'

const uiStore = useUiStore()
const devToolsStore = useDevToolsStore()
const writingStore = useWritingStore()
const vfx = useVfx()
const { isCompact, isShortLandscape } = useViewportLayout()
const {
  containerRef,
  canvasRef,
  canvasSize,
  dpr,
  strokes,
  isDrawing,
  showGrid,
  showGuide,
  guideStrokes,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  undo,
  clear,
  loadStrokes,
} = useInkCanvas({
  onBrushMove: (brush) => {
    if (uiStore.currentScreen !== 'writing')
      return

    if (brush.isEnd || Math.hypot(brush.vx, brush.vy) > 90) {
      vfx.calligraphyStroke({
        x: brush.clientX,
        y: brush.clientY,
        vx: brush.vx,
        vy: brush.vy,
        isEnd: brush.isEnd,
      })
    }
  },
})

const selectedCharacterId = ref<string | null>(null)
const activeDrawer = ref<WorkbenchDrawerSide>(null)
const frameFeedback = ref<'idle' | 'success' | 'miss'>('idle')
const outcomeTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const feedbackTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const clearDelayTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const debugBridge: WritingDebugBridge = {
  getStrokes: () => serializeStrokes(),
  getCanvasSize: () => canvasSize.value,
  getDpr: () => dpr.value,
  getSelectedCharacterId: () => selectedCharacterId.value,
  runInspect,
  injectStrokes: handleInjectStrokes,
}

const mainContainerClass = computed(() => {
  if (isShortLandscape.value)
    return 'max-w-[38rem]'

  if (isCompact.value)
    return 'max-w-[29rem]'

  return 'max-w-[35rem]'
})
const isWritingDebugActive = computed(() => {
  return import.meta.env.DEV && devToolsStore.isOpen && devToolsStore.activeSection === 'writing-debug'
})
const hasMatchingStrokeCount = computed(() => {
  if (strokes.value.length === 0)
    return true

  const tolerance = writingStore.debugOptions.strokeTolerance

  return strokeData.some(item => Math.abs(item.medians.length - strokes.value.length) <= tolerance)
})
const selectedCharGlyph = computed(() => {
  if (!selectedCharacterId.value)
    return null

  return strokeData.find(item => item.id === selectedCharacterId.value)?.char ?? null
})
const outcomeFailureMessage = computed(() => {
  const outcome = writingStore.lastOutcome

  if (!outcome || outcome.status !== 'not-found')
    return ''

  if (outcome.reason === 'no-stroke-count-match')
    return `В базе нет знаков из ${outcome.inputStrokeCount} черт.`

  if (outcome.reason === 'ambiguous' && outcome.candidates.length >= 2)
    return `Неоднозначно: похоже на ${outcome.candidates[0].char} и ${outcome.candidates[1].char}. Уточните пропорции.`

  if (outcome.candidates[0])
    return `Ближайший кандидат: ${outcome.candidates[0].char} (${Math.round(outcome.candidates[0].score * 100)}%). Выведите черты точнее.`

  return 'Не удалось распознать иероглиф. Попробуйте вывести черты точнее.'
})

watch(() => writingStore.lastOutcome, (outcome) => {
  clearTimeout(outcomeTimer.value)

  if (outcome) {
    outcomeTimer.value = setTimeout(() => writingStore.clearOutcome(), 6500)
  }
})
watch(selectedCharacterId, (id) => {
  const entry = id ? strokeData.find(item => item.id === id) : undefined
  guideStrokes.value = entry ? mediansToScreenStrokes(entry.medians) : null
})
watch([() => strokes.value.length, isWritingDebugActive], ([count, active]) => {
  if (active && devToolsStore.liveInspect && count > 0)
    void runInspect(false)
})

function serializeStrokes(): DrawnStroke[] {
  return strokes.value.map(stroke => stroke.map(p => ({ x: p.x, y: p.y })))
}
async function runInspect(recordHistory = true) {
  const plain = serializeStrokes()

  if (plain.length === 0)
    return

  await writingStore.inspect(plain, undefined, recordHistory)
}
function triggerFrameFeedback(state: 'success' | 'miss', duration: number) {
  frameFeedback.value = state
  clearTimeout(feedbackTimer.value)
  feedbackTimer.value = setTimeout(() => {
    frameFeedback.value = 'idle'
  }, duration)
}
function handlePointerDown(e: PointerEvent) {
  writingStore.clearOutcome()
  onPointerDown(e)
}
function handleUndo() {
  if (strokes.value.length === 0)
    return

  undo()
  playUiSound('remove')

  const center = getElementCenter(containerRef.value)

  if (center) {
    vfx.inkMist({
      x: center.x,
      y: center.y,
      radius: 42,
      tone: 'ink',
    })
  }
}
function handleClear() {
  if (strokes.value.length === 0)
    return

  clear()
  writingStore.clearOutcome()
  playUiSound('remove')

  const center = getElementCenter(containerRef.value)

  if (center) {
    vfx.inkMist({
      x: center.x,
      y: center.y,
      radius: 74,
      tone: 'ink',
    })
  }
}
function handleSelectCharacter(id: string | null) {
  selectedCharacterId.value = id

  if (id) {
    showGuide.value = true
    activeDrawer.value = null
    playUiSound('select')
  }
}
function handleInjectStrokes(nextStrokes: DrawnStroke[]) {
  writingStore.clearOutcome()
  loadStrokes(nextStrokes)
  void runInspect(true)
}
function toggleCompendium() {
  activeDrawer.value = activeDrawer.value === 'right' ? null : 'right'
}
async function create() {
  if (strokes.value.length === 0 || writingStore.isRecognizing || isDrawing.value)
    return

  const outcome = await writingStore.recognize(serializeStrokes())
  const center = getElementCenter(containerRef.value)

  if (outcome.status !== 'not-found') {
    playUiSound('place')
    triggerFrameFeedback('success', 720)

    if (center && outcome.char) {
      const target = getElementCenter(`[data-compendium-char="${outcome.char}"]`)
        ?? getElementCenter('[data-writing-compendium]')
        ?? getElementCenter('.writing-top-pill')

      vfx.calligraphyComplete({
        x: center.x,
        y: center.y,
        char: outcome.char,
        label: outcome.translation ? `${outcome.translation} · +1` : '+1 в инвентарь',
        scorePercent: outcome.score !== undefined ? Math.round(outcome.score * 100) : undefined,
        target,
      })
    }

    clearTimeout(clearDelayTimer.value)
    clearDelayTimer.value = setTimeout(clear, 110)
  }
  else {
    playUiSound('remove')
    triggerFrameFeedback('miss', 420)

    if (center) {
      vfx.inkMist({
        x: center.x,
        y: center.y,
        radius: 64,
        tone: 'crimson',
      })
    }
  }
}
function handleKeydown(event: KeyboardEvent) {
  if (uiStore.currentScreen !== 'writing' || event.defaultPrevented)
    return

  const target = event.target

  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)
    return

  if (import.meta.env.DEV && event.key === 'F9' && !event.repeat) {
    event.preventDefault()
    devToolsStore.toggleSection('writing-debug')

    return
  }

  if (event.key === 'Escape' && activeDrawer.value) {
    event.preventDefault()
    activeDrawer.value = null

    return
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
    event.preventDefault()
    handleUndo()

    return
  }

  if (event.key === 'Enter' && !event.repeat && !(target instanceof HTMLButtonElement)) {
    event.preventDefault()
    void create()

    return
  }

  if (event.key === 'Escape' && !event.repeat) {
    event.preventDefault()
    handleClear()
  }
}

onMounted(() => {
  if (import.meta.env.DEV)
    devToolsStore.registerWritingDebug(debugBridge)

  window.addEventListener('keydown', handleKeydown)
})
onBeforeUnmount(() => {
  clearTimeout(outcomeTimer.value)
  clearTimeout(feedbackTimer.value)
  clearTimeout(clearDelayTimer.value)

  if (import.meta.env.DEV)
    devToolsStore.unregisterWritingDebug(debugBridge)

  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <KitWorkbenchLayout
    v-model:active-drawer="activeDrawer"
    :compact="isCompact"
    :main-class="mainContainerClass"
    drawer-backdrop-label="Закрыть прописи"
    class="writing-desktop bg-[#07152e] text-stone-200"
  >
    <template #backdrop>
      <WritingBackground />
    </template>

    <template #header>
      <KitSectionHeader
        seal="书"
        title="Каллиграфия"
        subtitle="Выведите иероглиф тушью на рисовой бумаге — и он пополнит ваш инвентарь"
        placement="flow"
      />
    </template>

    <template #actions>
      <button
        v-if="isCompact"
        type="button"
        class="writing-top-pill inline-flex items-center gap-1.5 rounded-full border border-amber-200/20 bg-[#211b14]/90 px-3 py-1.5 text-xs font-medium text-amber-100 shadow-lg backdrop-blur transition-colors hover:border-amber-200/45"
        :aria-expanded="activeDrawer === 'right'"
        aria-controls="writing-compendium-panel"
        @click="toggleCompendium"
      >
        <span class="i-mdi-book-open-variant text-sm text-amber-300" aria-hidden="true" />
        <span>Прописи</span>
      </button>
    </template>

    <section
      aria-label="Стол каллиграфии"
      class="writing-desk-card flex h-full w-full flex-col overflow-hidden rounded-2xl border border-amber-200/22 bg-[#161210]/86 shadow-[0_24px_60px_rgba(3,8,20,0.7)] backdrop-blur-md"
    >
      <!-- Desk Header Bar -->
      <div class="writing-desk-header flex shrink-0 items-center justify-between gap-2 border-b border-amber-200/10 bg-gradient-to-b from-[#281e15]/85 to-transparent px-4 py-2.5">
        <div class="writing-desk-state flex min-w-0 items-center gap-2">
          <span
            class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
            :class="strokes.length === 0
              ? 'border-white/12 bg-black/25 text-stone-300'
              : hasMatchingStrokeCount
                ? 'border-amber-400/40 bg-amber-400/12 text-amber-100'
                : 'border-rose-400/45 bg-rose-500/15 text-rose-200'"
          >
            <span class="i-mdi-draw-pen text-sm" aria-hidden="true" />
            <span>Штрихов:</span>
            <strong class="font-mono">{{ strokes.length }}</strong>
          </span>

          <span
            v-if="selectedCharGlyph"
            class="writing-sample inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-300/10 py-0.5 pl-2.5 pr-1 text-xs text-amber-100"
            title="Образец"
          >
            <span class="writing-sample-label text-stone-400">Образец:</span>
            <strong class="text-sm leading-none">{{ selectedCharGlyph }}</strong>
            <button
              type="button"
              class="inline-flex h-4.5 w-4.5 items-center justify-center rounded-full text-amber-200/75 transition-colors hover:bg-amber-200/20 hover:text-amber-50"
              aria-label="Снять выбор образца"
              title="Снять выбор образца"
              @click="handleSelectCharacter(null)"
            >
              <span class="i-mdi-close text-xs" aria-hidden="true" />
            </button>
          </span>
        </div>

        <div class="writing-guide-controls flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
            :class="showGrid
              ? 'border-amber-300/35 bg-amber-300/12 text-amber-100'
              : 'border-white/10 bg-black/25 text-stone-400 hover:text-stone-200'"
            title="Показать или скрыть сетку 米字格"
            aria-label="Сетка"
            :aria-pressed="showGrid"
            @click="showGrid = !showGrid"
          >
            <span class="i-mdi-grid text-sm" aria-hidden="true" />
            <span class="writing-tool-label">Сетка</span>
          </button>

          <button
            v-if="selectedCharacterId"
            type="button"
            class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
            :class="showGuide
              ? 'border-amber-300/35 bg-amber-300/12 text-amber-100'
              : 'border-white/10 bg-black/25 text-stone-400 hover:text-stone-200'"
            title="Показать или скрыть трафарет выбранного знака"
            aria-label="Трафарет"
            :aria-pressed="showGuide"
            @click="showGuide = !showGuide"
          >
            <span class="i-mdi-eye-outline text-sm" aria-hidden="true" />
            <span class="writing-tool-label">Трафарет</span>
          </button>
        </div>
      </div>

      <!-- Fluid Square Rice-Paper Canvas Area -->
      <div class="writing-canvas-stage flex min-h-0 flex-1 items-center justify-center p-3 sm:p-4">
        <div
          class="writing-frame relative flex aspect-square items-center justify-center rounded-xl border bg-gradient-to-b from-[#302116] via-[#221710] to-[#17100b] p-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,220,160,0.12)] transition-[border-color,box-shadow] duration-200"
          :class="frameFeedback === 'success'
            ? 'writing-frame-success border-amber-300/80 shadow-[0_0_42px_rgba(246,196,91,0.42),0_14px_40px_rgba(0,0,0,0.65)]'
            : frameFeedback === 'miss'
              ? 'writing-frame-miss border-rose-500/75 shadow-[0_0_32px_rgba(225,75,60,0.34),0_14px_40px_rgba(0,0,0,0.65)]'
              : isDrawing
                ? 'border-amber-300/45 shadow-[0_0_26px_rgba(246,196,91,0.18),0_14px_40px_rgba(0,0,0,0.65)]'
                : 'border-amber-300/20'"
        >
          <div
            ref="containerRef"
            class="h-full w-full overflow-hidden rounded-md shadow-[inset_0_0_24px_rgba(68,42,16,0.22)] ring-1 ring-amber-950/60"
          >
            <canvas
              ref="canvasRef"
              class="block h-full w-full touch-none"
              @pointerdown="handlePointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerUp"
            />
          </div>
        </div>
      </div>

      <!-- Desk Footer Action Bar -->
      <div class="writing-controls grid shrink-0 gap-1.5 border-t border-white/8 bg-black/25 px-3.5 py-2.5">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#231c16] px-3 py-2 text-xs font-medium text-stone-200 transition-all hover:border-amber-200/35 hover:bg-[#2d231a] hover:text-amber-100 active:scale-95 disabled:pointer-events-none disabled:opacity-45"
          aria-label="Назад"
          aria-keyshortcuts="Control+Z Meta+Z"
          title="Отменить последний штрих"
          :disabled="strokes.length === 0"
          @click="handleUndo"
        >
          <span class="i-mdi-undo text-base" aria-hidden="true" />
          <span class="writing-tool-label">Назад</span>
          <kbd class="writing-kbd hidden rounded border border-white/12 bg-black/30 px-1.5 py-0.5 font-mono text-[10px] text-stone-400">Ctrl+Z</kbd>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#231c16] px-3 py-2 text-xs font-medium text-stone-200 transition-all hover:border-rose-400/40 hover:bg-rose-950/35 hover:text-rose-200 active:scale-95 disabled:pointer-events-none disabled:opacity-45"
          aria-label="Стереть"
          aria-keyshortcuts="Escape"
          title="Стереть все штрихи"
          :disabled="strokes.length === 0"
          @click="handleClear"
        >
          <span class="i-mdi-eraser text-base" aria-hidden="true" />
          <span class="writing-tool-label">Стереть</span>
          <kbd class="writing-kbd hidden rounded border border-white/12 bg-black/30 px-1.5 py-0.5 font-mono text-[10px] text-stone-400">Esc</kbd>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl border border-amber-400/55 bg-gradient-to-b from-amber-500/28 to-amber-700/22 px-4 py-2 text-sm font-semibold text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.16)] transition-all hover:border-amber-300/85 hover:from-amber-400/38 hover:to-amber-600/30 active:scale-95 disabled:pointer-events-none disabled:opacity-50 sm:px-5"
          :disabled="strokes.length === 0 || writingStore.isRecognizing || isDrawing"
          aria-keyshortcuts="Enter"
          @click="create"
        >
          <span
            class="text-base"
            :class="writingStore.isRecognizing ? 'i-mdi-loading animate-spin' : 'i-mdi-brush'"
            aria-hidden="true"
          />
          <span>{{ writingStore.isRecognizing ? 'Создаём…' : 'Создать' }}</span>
          <kbd class="writing-kbd hidden rounded border border-amber-200/25 bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-amber-200/80" aria-hidden="true">Enter</kbd>
        </button>
      </div>
    </section>

    <template #right>
      <WritingCompendium
        id="writing-compendium-panel"
        :selected-id="selectedCharacterId"
        :current-stroke-count="strokes.length"
        :last-outcome="writingStore.lastOutcome"
        @select="handleSelectCharacter"
      />
    </template>

    <template #overlays>
      <!-- Zero-layout-shift floating feedback toast (miss hints everywhere + success toast on compact) -->
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        enter-from-class="opacity-0 translate-y-2"
        leave-active-class="transition-all duration-150 ease-in"
        leave-to-class="opacity-0 translate-y-2"
      >
        <div
          v-if="writingStore.lastOutcome && (writingStore.lastOutcome.status === 'not-found' || isCompact)"
          class="pointer-events-none absolute bottom-[calc(var(--nav-safe-bottom)+0.5rem)] left-1/2 z-30 inline-flex w-max max-w-[92%] -translate-x-1/2 items-center gap-2.5 rounded-xl border px-4 py-2 shadow-2xl backdrop-blur-md"
          :class="writingStore.lastOutcome.status === 'not-found'
            ? 'border-rose-500/45 bg-rose-950/90 text-rose-100'
            : 'border-emerald-500/45 bg-[#17130f]/95 text-amber-100'"
          role="status"
        >
          <template v-if="writingStore.lastOutcome.status !== 'not-found'">
            <span class="text-2xl leading-none">{{ writingStore.lastOutcome.char }}</span>
            <div class="text-xs">
              <div class="font-semibold text-amber-200">
                {{ writingStore.lastOutcome.translation }}
              </div>
              <div class="text-emerald-300">
                +1 в инвентарь
              </div>
            </div>
          </template>
          <template v-else>
            <span class="i-mdi-brush-off shrink-0 text-base text-rose-300" aria-hidden="true" />
            <span class="text-xs">{{ outcomeFailureMessage }}</span>
          </template>
        </div>
      </Transition>
    </template>
  </KitWorkbenchLayout>
</template>

<style scoped>
.writing-desk-card {
  container: writing-desk / inline-size;
}

.writing-canvas-stage {
  container-type: size;
}

.writing-frame {
  width: min(100cqw, 100cqh);
  height: min(100cqw, 100cqh);
}

.writing-frame-success {
  animation: writing-bloom 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.writing-frame-miss {
  animation: writing-shudder 0.38s cubic-bezier(0.36, 0.07, 0.19, 0.97);
}

@keyframes writing-bloom {
  0% {
    transform: scale(1);
  }
  30% {
    transform: scale(1.022);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes writing-shudder {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-6px);
  }
  45% {
    transform: translateX(5px);
  }
  70% {
    transform: translateX(-3px);
  }
  85% {
    transform: translateX(2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .writing-frame-success,
  .writing-frame-miss {
    animation: none;
  }
}

.writing-controls {
  grid-template-columns: repeat(2, minmax(0, 1fr)) minmax(0, 1.3fr);
}

.writing-controls button {
  justify-content: center;
  min-width: 0;
  min-height: 2.35rem;
  padding-inline: 0.375rem;
  white-space: nowrap;
}

@container writing-desk (max-width: 28rem) {
  .writing-sample-label {
    display: none;
  }
}

@container writing-desk (max-width: 20rem) {
  .writing-tool-label {
    display: none;
  }
}

@media (hover: hover) and (min-height: 541px) {
  @container writing-desk (min-width: 30rem) {
    .writing-controls .writing-kbd {
      display: inline;
    }
  }
}

@media (max-height: 540px) {
  .writing-top-pill {
    padding: 0.25rem 0.65rem;
    font-size: 0.7rem;
  }

  .writing-kbd {
    display: none !important;
  }

  .writing-desk-header {
    padding: 0.375rem 0.625rem;
  }

  .writing-canvas-stage {
    padding: 0.5rem;
  }

  .writing-frame {
    padding: 0.375rem;
  }

  .writing-controls {
    padding: 0.375rem 0.625rem;
  }

  .writing-controls button {
    font-size: 0.7rem;
  }
}

@media (max-height: 540px) and (min-width: 560px) {
  .writing-desk-card {
    display: grid;
    grid-template-areas:
      'paper tools'
      'paper actions';
    grid-template-columns: minmax(0, 1fr) clamp(10.5rem, 38%, 15.5rem);
    grid-template-rows: auto minmax(0, 1fr);
  }

  .writing-canvas-stage {
    grid-area: paper;
  }

  .writing-desk-header {
    grid-area: tools;
    flex-wrap: wrap;
    border-left: 1px solid #ffffff14;
  }

  .writing-sample-label {
    display: none;
  }

  .writing-desk-state {
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .writing-desk-state > span {
    padding-inline: 0.4rem;
    font-size: 0.7rem;
  }

  .writing-guide-controls {
    flex-shrink: 1;
    flex-wrap: wrap;
  }

  .writing-guide-controls button {
    padding-inline: 0.4rem;
    font-size: 0.7rem;
  }

  .writing-controls {
    grid-area: actions;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-content: end;
    border-top: 0;
    border-left: 1px solid #ffffff14;
  }

  .writing-controls button:last-child {
    grid-column: 1 / -1;
  }
}

@media (max-height: 540px) and (min-width: 560px) and (max-width: 680px) {
  .writing-desk-header .writing-tool-label {
    display: none;
  }
}
</style>
