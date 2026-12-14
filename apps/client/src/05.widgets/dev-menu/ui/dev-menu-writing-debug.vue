<script setup lang="ts">
import type { DrawnStroke, RecognitionReason, RecognizedMatch, StrokePoint } from '@dao-of-ink/domain'
import { strokeData } from '@dao-of-ink/data'
import { mediansToScreenStrokes } from '@dao-of-ink/domain'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useDevToolsStore } from '~/04.features/dev-tools/model/dev-tools.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

const uiStore = useUiStore()
const devToolsStore = useDevToolsStore()
const writingStore = useWritingStore()

const inspectedCandidateId = ref<string | null>(null)
const injectTargetId = ref<string>(devToolsStore.writingBridge?.getSelectedCharacterId() ?? strokeData[0]?.id ?? 'R-mu')

const bridge = computed(() => devToolsStore.writingBridge)
const isWritingActive = computed(() => uiStore.currentScreen === 'writing' && bridge.value !== null)
const strokes = computed<DrawnStroke[]>(() => bridge.value?.getStrokes() ?? [])
const canvasSize = computed(() => bridge.value?.getCanvasSize() ?? 0)
const dpr = computed(() => bridge.value?.getDpr() ?? 1)
const selectedCharacterId = computed(() => bridge.value?.getSelectedCharacterId() ?? null)
const recognition = computed(() => writingStore.lastRecognition)
const candidates = computed<RecognizedMatch[]>(() => recognition.value?.candidates ?? [])
const activeCandidate = computed<RecognizedMatch | null>(() => {
  if (candidates.value.length === 0)
    return null

  if (inspectedCandidateId.value) {
    const found = candidates.value.find(c => c.id === inspectedCandidateId.value)

    if (found)
      return found
  }

  return candidates.value[0] ?? null
})
const reasonMeta = computed(() => {
  const reason: RecognitionReason | undefined = recognition.value?.reason

  if (!reason)
    return { label: 'ОЖИДАНИЕ', cls: 'border-white/15 bg-white/5 text-stone-300' }

  if (reason === 'matched')
    return { label: 'MATCHED', cls: 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200' }

  if (reason === 'ambiguous')
    return { label: 'AMBIGUOUS', cls: 'border-amber-400/40 bg-amber-400/15 text-amber-200' }

  if (reason === 'no-stroke-count-match')
    return { label: 'NO STROKE MATCH', cls: 'border-rose-400/40 bg-rose-400/15 text-rose-200' }

  if (reason === 'below-min-score')
    return { label: 'BELOW MIN SCORE', cls: 'border-orange-400/40 bg-orange-400/15 text-orange-200' }

  return { label: 'EMPTY', cls: 'border-white/15 bg-white/5 text-stone-400' }
})
const rawTelemetry = computed(() => {
  const all = strokes.value.flat()

  if (all.length === 0) {
    return {
      pointCounts: [] as number[],
      totalPoints: 0,
      bounds: null as { minX: number, minY: number, width: number, height: number } | null,
    }
  }

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity

  for (const p of all) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }

  return {
    pointCounts: strokes.value.map(s => s.length),
    totalPoints: all.length,
    bounds: {
      minX: Math.round(minX),
      minY: Math.round(minY),
      width: Math.round(maxX - minX),
      height: Math.round(maxY - minY),
    },
  }
})

watch(selectedCharacterId, (id) => {
  if (id)
    injectTargetId.value = id
})
watch(candidates, (next) => {
  if (next.length === 0) {
    inspectedCandidateId.value = null

    return
  }

  if (!next.some(c => c.id === inspectedCandidateId.value))
    inspectedCandidateId.value = next[0].id
})

function strokeToSvgPoints(points: StrokePoint[]): string {
  return points.map(p => `${(p.x * 100).toFixed(1)},${(p.y * 100).toFixed(1)}`).join(' ')
}
function runInspect() {
  if (isWritingActive.value)
    void bridge.value?.runInspect(true)
}
function updateLiveInspect(event: Event) {
  const target = event.target

  if (target instanceof HTMLInputElement)
    devToolsStore.liveInspect = target.checked
}
function updateMinScore(event: Event) {
  const target = event.target

  if (target instanceof HTMLInputElement) {
    writingStore.debugOptions.minScore = Number(target.value)
    runInspect()
  }
}
function updateMinGap(event: Event) {
  const target = event.target

  if (target instanceof HTMLInputElement) {
    writingStore.debugOptions.minGap = Number(target.value)
    runInspect()
  }
}
function setStrokeTolerance(value: number) {
  writingStore.debugOptions.strokeTolerance = value
  runInspect()
}
function resetThresholds() {
  writingStore.resetDebugOptions()
  runInspect()
}
function injectReference(withJitter: boolean) {
  if (!isWritingActive.value)
    return

  const target = strokeData.find(c => c.id === injectTargetId.value)

  if (!target)
    return

  const size = canvasSize.value || 400
  const scale = size / 1024
  const screenStrokes = mediansToScreenStrokes(target.medians)

  const injected: DrawnStroke[] = screenStrokes.map(stroke =>
    stroke.map(({ x, y }) => {
      const jitterX = withJitter ? (Math.random() - 0.5) * size * 0.025 : 0
      const jitterY = withJitter ? (Math.random() - 0.5) * size * 0.025 : 0

      return {
        x: Math.max(4, Math.min(size - 4, x * scale + jitterX)),
        y: Math.max(4, Math.min(size - 4, y * scale + jitterY)),
      }
    }))

  bridge.value?.injectStrokes(injected)
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <!-- Quick Controls Bar -->
    <div class="flex items-center justify-between gap-2 border-b border-white/8 bg-black/15 px-4 py-2.5">
      <label class="inline-flex items-center gap-2 text-xs text-stone-300">
        <input
          type="checkbox"
          :checked="devToolsStore.liveInspect"
          class="accent-amber-400"
          @change="updateLiveInspect"
        >
        <span>Живой анализ</span>
      </label>
      <button
        type="button"
        class="inline-flex items-center gap-1 rounded-lg border border-amber-300/30 bg-amber-300/12 px-2.5 py-1 text-[11px] font-medium text-amber-100 transition hover:bg-amber-300/20 disabled:opacity-40"
        :disabled="!isWritingActive || strokes.length === 0"
        @click="runInspect"
      >
        <span class="i-mdi-refresh text-xs" aria-hidden="true" />
        Проверить
      </button>
    </div>

    <KitScrollbar variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-3 p-3.5 text-xs">
        <!-- Context Notice when on another screen -->
        <div
          v-if="!isWritingActive"
          class="flex flex-col gap-2.5 rounded-xl border border-sky-300/25 bg-sky-300/[0.07] p-3"
        >
          <p class="m-0 text-xs leading-relaxed text-sky-100">
            Отладка каллиграфии работает с холстом на странице «Каллиграфия».
          </p>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-300/35 bg-sky-300/15 px-3 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-300/25"
            @click="uiStore.setScreen('writing', { force: true })"
          >
            <span class="i-mdi-brush text-sm" aria-hidden="true" />
            Перейти к каллиграфии
          </button>
        </div>

        <!-- Verdict Summary -->
        <div class="rounded-xl border border-white/8 bg-black/25 p-3">
          <div class="flex items-center justify-between gap-2">
            <span class="rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold" :class="reasonMeta.cls">
              {{ reasonMeta.label }}
            </span>
            <span class="font-mono text-[11px] text-stone-400">
              {{ writingStore.lastDurationMs !== null ? `${writingStore.lastDurationMs} ms` : '—' }}
            </span>
          </div>

          <div class="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div class="rounded-lg border border-white/6 bg-white/[0.025] px-2 py-1.5">
              <div class="text-[10px] text-stone-500">
                Штрихи / База
              </div>
              <div class="mt-0.5 font-mono text-xs font-semibold text-stone-100">
                {{ strokes.length }} / {{ recognition ? `${recognition.diagnostics.eligibleCount}` : '—' }}
              </div>
            </div>
            <div class="rounded-lg border border-white/6 bg-white/[0.025] px-2 py-1.5">
              <div class="text-[10px] text-stone-500">
                Top Score
              </div>
              <div class="mt-0.5 font-mono text-xs font-semibold text-amber-200">
                {{ recognition?.diagnostics.topScore !== null && recognition?.diagnostics.topScore !== undefined
                  ? recognition.diagnostics.topScore.toFixed(3)
                  : '—' }}
              </div>
            </div>
            <div class="rounded-lg border border-white/6 bg-white/[0.025] px-2 py-1.5">
              <div class="text-[10px] text-stone-500">
                Gap #1–#2
              </div>
              <div class="mt-0.5 font-mono text-xs font-semibold text-sky-200">
                {{ recognition?.diagnostics.scoreGap !== null && recognition?.diagnostics.scoreGap !== undefined
                  ? recognition.diagnostics.scoreGap.toFixed(3)
                  : '—' }}
              </div>
            </div>
          </div>
        </div>

        <!-- Normalized Overlay SVG -->
        <div class="rounded-xl border border-white/8 bg-black/25 p-3">
          <div class="mb-2 flex items-center justify-between">
            <span class="font-semibold text-stone-200">Нормализованный оверлей [0..1]</span>
            <div class="flex items-center gap-2 text-[10px]">
              <span class="inline-flex items-center gap-1 text-amber-300">
                <span class="inline-block h-2 w-2 rounded-full bg-amber-300" /> Ввод
              </span>
              <span class="inline-flex items-center gap-1 text-emerald-300">
                <span class="inline-block h-2 w-2 rounded-full bg-emerald-400" /> {{ activeCandidate ? `Эталон ${activeCandidate.char}` : 'Эталон' }}
              </span>
            </div>
          </div>

          <div class="flex items-center justify-center rounded-lg border border-white/8 bg-[#0e0c0a] p-2">
            <svg viewBox="-8 -8 116 116" class="h-40 w-40">
              <rect
                x="0"
                y="0"
                width="100"
                height="100"
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                stroke-width="0.8"
              />
              <line
                x1="50"
                y1="0"
                x2="50"
                y2="100"
                stroke="rgba(255,255,255,0.08)"
                stroke-dasharray="2 2"
                stroke-width="0.6"
              />
              <line
                x1="0"
                y1="50"
                x2="100"
                y2="50"
                stroke="rgba(255,255,255,0.08)"
                stroke-dasharray="2 2"
                stroke-width="0.6"
              />

              <g v-if="activeCandidate">
                <template v-for="(stroke, idx) in activeCandidate.normalizedStrokes" :key="`ref-${idx}`">
                  <polyline
                    :points="strokeToSvgPoints(stroke)"
                    fill="none"
                    stroke="#34d399"
                    stroke-width="2.2"
                    stroke-dasharray="3.5 2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    opacity="0.85"
                  />
                  <circle
                    v-if="stroke[0]"
                    :cx="stroke[0].x * 100"
                    :cy="stroke[0].y * 100"
                    r="2"
                    fill="#34d399"
                  />
                </template>
              </g>

              <g v-if="recognition?.diagnostics.normalizedInput.length">
                <template v-for="(stroke, idx) in recognition.diagnostics.normalizedInput" :key="`in-${idx}`">
                  <polyline
                    :points="strokeToSvgPoints(stroke)"
                    fill="none"
                    stroke="#fbbf24"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    opacity="0.95"
                  />
                  <circle
                    v-if="stroke[0]"
                    :cx="stroke[0].x * 100"
                    :cy="stroke[0].y * 100"
                    r="2.3"
                    fill="#fef08a"
                  />
                </template>
              </g>
            </svg>
          </div>
        </div>

        <!-- Candidates & Breakdown -->
        <div class="rounded-xl border border-white/8 bg-black/25 p-3">
          <div class="mb-2 flex items-center justify-between">
            <span class="font-semibold text-stone-200">Топ кандидатов</span>
            <span class="font-mono text-[10px] text-stone-500">dir·ctr·end·len</span>
          </div>

          <div v-if="candidates.length > 0" class="flex flex-col gap-1.5">
            <button
              v-for="(candidate, index) in candidates"
              :key="candidate.id"
              type="button"
              class="rounded-lg border px-2.5 py-2 text-left transition-colors"
              :class="activeCandidate?.id === candidate.id
                ? 'border-amber-300/45 bg-amber-300/10'
                : 'border-white/6 bg-white/[0.02] hover:border-white/20'"
              @click="inspectedCandidateId = candidate.id"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="font-mono text-[10px] text-stone-500">#{{ index + 1 }}</span>
                  <span class="text-lg leading-none text-amber-100">{{ candidate.char }}</span>
                  <span class="font-mono text-[11px] text-stone-400">{{ candidate.id }}</span>
                </div>
                <span
                  class="font-mono text-xs font-semibold"
                  :class="candidate.score >= writingStore.debugOptions.minScore ? 'text-emerald-300' : 'text-stone-400'"
                >
                  {{ candidate.score.toFixed(3) }}
                </span>
              </div>

              <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  class="h-full rounded-full transition-all"
                  :class="candidate.score >= writingStore.debugOptions.minScore ? 'bg-emerald-400' : 'bg-amber-400/70'"
                  :style="{ width: `${Math.max(2, Math.min(100, candidate.score * 100))}%` }"
                />
              </div>

              <div class="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono text-[10px] text-stone-400">
                <span>dir:{{ candidate.breakdown.direction.toFixed(3) }}</span>
                <span>ctr:{{ candidate.breakdown.center.toFixed(3) }}</span>
                <span>end:{{ candidate.breakdown.endpoints.toFixed(3) }}</span>
                <span>len:{{ candidate.breakdown.length.toFixed(3) }}</span>
                <span v-if="candidate.breakdown.unmatchedPenalty > 0" class="text-rose-300">
                  pen:{{ candidate.breakdown.unmatchedPenalty.toFixed(2) }}
                </span>
              </div>
            </button>
          </div>
          <p v-else class="m-0 py-2 text-center text-[11px] text-stone-500">
            Нарисуйте штрихи или вставьте эталон для анализа.
          </p>
        </div>

        <!-- Threshold Tuning -->
        <div class="rounded-xl border border-white/8 bg-black/25 p-3">
          <div class="mb-2 flex items-center justify-between">
            <span class="font-semibold text-stone-200">Параметры распознавания</span>
            <button
              type="button"
              class="text-[10px] text-amber-300/80 hover:text-amber-200"
              @click="resetThresholds"
            >
              Сбросить
            </button>
          </div>

          <div class="flex flex-col gap-2.5">
            <label class="block">
              <div class="flex justify-between text-[11px] text-stone-400">
                <span>minScore</span>
                <span class="font-mono text-amber-200">{{ writingStore.debugOptions.minScore.toFixed(2) }}</span>
              </div>
              <input
                type="range"
                min="0.3"
                max="0.95"
                step="0.01"
                :value="writingStore.debugOptions.minScore"
                class="mt-1 w-full accent-amber-400"
                @input="updateMinScore"
              >
            </label>

            <label class="block">
              <div class="flex justify-between text-[11px] text-stone-400">
                <span>minGap</span>
                <span class="font-mono text-amber-200">{{ writingStore.debugOptions.minGap.toFixed(3) }}</span>
              </div>
              <input
                type="range"
                min="0"
                max="0.2"
                step="0.005"
                :value="writingStore.debugOptions.minGap"
                class="mt-1 w-full accent-amber-400"
                @input="updateMinGap"
              >
            </label>

            <div>
              <div class="mb-1 flex justify-between text-[11px] text-stone-400">
                <span>strokeTolerance</span>
                <span class="font-mono text-amber-200">±{{ writingStore.debugOptions.strokeTolerance }}</span>
              </div>
              <div class="grid grid-cols-3 gap-1">
                <button
                  v-for="tol in [0, 1, 2]"
                  :key="tol"
                  type="button"
                  class="rounded-lg border py-1 font-mono text-[11px] transition-colors"
                  :class="writingStore.debugOptions.strokeTolerance === tol
                    ? 'border-amber-300/50 bg-amber-300/15 text-amber-100'
                    : 'border-white/10 bg-white/[0.02] text-stone-400 hover:text-stone-200'"
                  @click="setStrokeTolerance(tol)"
                >
                  ±{{ tol }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Quick Reference Injection -->
        <div class="rounded-xl border border-white/8 bg-black/25 p-3">
          <div class="mb-2 font-semibold text-stone-200">
            Быстрый тест эталона
          </div>
          <div class="flex items-center gap-2">
            <select
              v-model="injectTargetId"
              class="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#1c1814] px-2 py-1.5 text-xs text-stone-100 outline-none focus:border-amber-300/50"
            >
              <option v-for="item in strokeData" :key="item.id" :value="item.id">
                {{ item.char }} · {{ item.id }} ({{ item.medians.length }} черт)
              </option>
            </select>
            <button
              type="button"
              class="shrink-0 rounded-lg border border-emerald-400/30 bg-emerald-400/12 px-2.5 py-1.5 text-[11px] font-medium text-emerald-100 hover:bg-emerald-400/20 disabled:opacity-40"
              aria-label="Вставить точные штрихи эталона на холст"
              :disabled="!isWritingActive"
              @click="injectReference(false)"
            >
              Точно
            </button>
            <button
              type="button"
              class="shrink-0 rounded-lg border border-sky-400/30 bg-sky-400/12 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 hover:bg-sky-400/20 disabled:opacity-40"
              aria-label="Вставить штрихи эталона с небольшим дрожанием"
              :disabled="!isWritingActive"
              @click="injectReference(true)"
            >
              +Шум
            </button>
          </div>
        </div>

        <!-- Canvas Telemetry & Run Log -->
        <div class="rounded-xl border border-white/8 bg-black/25 p-3">
          <div class="mb-1.5 flex items-center justify-between">
            <span class="font-semibold text-stone-200">Телеметрия холста</span>
            <span class="font-mono text-[10px] text-stone-400">{{ canvasSize }}px · DPR {{ dpr.toFixed(2) }}</span>
          </div>
          <div class="font-mono text-[10px] leading-relaxed text-stone-400">
            <div>Точек всего: {{ rawTelemetry.totalPoints }} ({{ rawTelemetry.pointCounts.join(', ') || '—' }})</div>
            <div v-if="rawTelemetry.bounds">
              BBox: x={{ rawTelemetry.bounds.minX }}, y={{ rawTelemetry.bounds.minY }}, {{ rawTelemetry.bounds.width }}×{{ rawTelemetry.bounds.height }}
            </div>
          </div>

          <div v-if="writingStore.debugHistory.length > 0" class="mt-3 border-t border-white/8 pt-2.5">
            <div class="mb-1.5 flex items-center justify-between">
              <span class="font-semibold text-stone-300">История проверок</span>
              <button
                type="button"
                class="text-[10px] text-stone-400 hover:text-stone-200"
                @click="writingStore.clearDebugHistory()"
              >
                Очистить
              </button>
            </div>
            <div class="flex flex-col gap-1 font-mono text-[10px]">
              <div
                v-for="item in writingStore.debugHistory"
                :key="item.id"
                class="flex items-center justify-between rounded border border-white/5 bg-white/[0.02] px-2 py-1"
              >
                <span class="text-stone-500">{{ item.timestamp }}</span>
                <span :class="item.mode === 'create' ? 'text-amber-300' : 'text-sky-300'">{{ item.mode }}</span>
                <span class="text-stone-300">{{ item.strokeCount }}ч</span>
                <span :class="item.found ? 'text-emerald-300' : 'text-rose-300'">
                  {{ item.char ?? '—' }} {{ item.topScore !== null ? item.topScore.toFixed(2) : item.reason }}
                </span>
                <span class="text-stone-500">{{ item.durationMs }}ms</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </KitScrollbar>
  </div>
</template>
