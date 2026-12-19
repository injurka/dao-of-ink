<script setup lang="ts">
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

const uiStore = useUiStore()
const writingStore = useWritingStore()
const inventory = useInventoryStore()

const remainingSeconds = ref(0)
let timerId: ReturnType<typeof setInterval> | undefined

const rushProgressPercent = computed(() => {
  const order = writingStore.activeRushOrder

  if (!order)
    return 0

  return Math.max(0, Math.min(100, (remainingSeconds.value / order.timeLimitSeconds) * 100))
})
const isUrgentLowTime = computed(() => remainingSeconds.value <= 5 && remainingSeconds.value > 0)

watch(() => [writingStore.activeRushOrder?.id, writingStore.rushStartedAtMs, Boolean(writingStore.lastRushResult)], () => {
  if (writingStore.activeRushOrder && !writingStore.lastRushResult)
    startTimer()
  else
    stopTimer()
}, { immediate: true })

function stopTimer() {
  clearInterval(timerId)
  timerId = undefined
}
function startTimer() {
  stopTimer()
  const order = writingStore.activeRushOrder
  const startedAt = writingStore.rushStartedAtMs

  if (!order || !startedAt || writingStore.lastRushResult)
    return

  const tick = () => {
    if (!writingStore.activeRushOrder || writingStore.lastRushResult) {
      stopTimer()

      return
    }

    const elapsed = (Date.now() - startedAt) / 1000
    const left = Math.max(0, order.timeLimitSeconds - elapsed)
    remainingSeconds.value = left

    if (left <= 0) {
      stopTimer()
      playUiSound('remove')
      void writingStore.failUrgentOrderByTimeout()
    }
  }

  tick()
  timerId = setInterval(tick, 100)
}
function returnToShop() {
  playUiSound('select')
  writingStore.exitChallenge()
  uiStore.setScreen('shop', { force: true })
}
async function abandonChallenge() {
  playUiSound('remove')
  await writingStore.abandonActiveChallenge()
  uiStore.setScreen('shop', { force: true })
}

onBeforeUnmount(stopTimer)
</script>

<template>
  <!-- Спешка vs. Качество (Гонец под дождём) -->
  <section
    v-if="writingStore.activeRushOrder"
    class="pointer-events-auto w-full rounded-2xl border-2 p-3 text-sky-50 shadow-xl backdrop-blur-md"
    :class="writingStore.lastRushResult
      ? writingStore.lastRushResult.passed
        ? 'border-amber-300/75 bg-amber-950/75'
        : 'border-rose-400/75 bg-rose-950/80'
      : isUrgentLowTime
        ? 'border-rose-400/80 bg-slate-950/85'
        : 'border-sky-300/50 bg-slate-950/80'"
  >
    <div v-if="writingStore.lastRushResult" class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0 flex-1">
        <div class="text-xs font-extrabold uppercase tracking-wider" :class="writingStore.lastRushResult.passed ? 'text-amber-300' : 'text-rose-300'">
          {{ writingStore.lastRushResult.passed ? 'Срочный заказ выполнен ×2!' : 'Клякса в спешке' }}
        </div>
        <p class="m-0 mt-0.5 text-xs text-sky-100/95">
          {{ writingStore.lastRushResult.dialogue }}
        </p>
      </div>
      <button
        type="button"
        class="shrink-0 rounded-xl border border-amber-300/60 bg-amber-500/25 px-3 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-amber-500/40"
        @click="returnToShop"
      >
        Вернуться в лавку
      </button>
    </div>

    <div v-else class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="i-mdi-timer-sand text-lg" :class="isUrgentLowTime ? 'animate-pulse text-rose-400' : 'text-amber-300'" aria-hidden="true" />
          <div>
            <div class="text-[10px] font-bold uppercase tracking-wider text-sky-200/85">
              Спешка vs. Качество · По памяти без ошибки
            </div>
            <div class="text-sm font-bold text-white">
              Напишите «{{ writingStore.activeRushOrder.targetTranslation }}»
              <span class="ml-1 font-normal text-amber-200" lang="zh-Latn-pinyin">
                ({{ formatPinyin(writingStore.activeRushOrder.targetPinyin) }})
              </span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <span
            class="rounded-lg border px-2 py-0.5 font-mono text-sm font-extrabold"
            :class="isUrgentLowTime ? 'border-rose-400 bg-rose-500/30 text-rose-100' : 'border-sky-300/40 bg-sky-950/70 text-amber-200'"
          >
            {{ Math.ceil(remainingSeconds) }}с
          </span>
          <button
            type="button"
            class="rounded-lg border border-sky-200/25 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-white/10"
            @click="abandonChallenge"
          >
            Отмена{{ inventory.reputation > 0 ? ' (−1 Дао)' : '' }}
          </button>
        </div>
      </div>

      <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          class="h-full transition-all duration-100"
          :class="isUrgentLowTime ? 'bg-rose-400' : 'bg-gradient-to-r from-amber-400 to-sky-300'"
          :style="{ width: `${rushProgressPercent}%` }"
        />
      </div>
    </div>
  </section>

  <!-- Экзамен каллиграфа (Строгий порядок и направление черт) -->
  <section
    v-else-if="writingStore.activeExam"
    class="pointer-events-auto w-full rounded-2xl border-2 border-red-400/65 bg-[#2a1410]/88 p-3 text-amber-50 shadow-xl backdrop-blur-md"
  >
    <div v-if="writingStore.examCompletedResult" class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-amber-300/80 bg-[#b93324] text-lg font-bold text-[#fff2d6] shadow-md">
          印
        </span>
        <div class="min-w-0">
          <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            Красная Печать Мастера получена!
          </div>
          <p class="m-0 mt-0.5 text-xs text-amber-100/95">
            {{ writingStore.examCompletedResult.dialogue }}
          </p>
        </div>
      </div>
      <button
        type="button"
        class="shrink-0 rounded-xl border border-amber-300/70 bg-amber-500/25 px-3 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-amber-500/40"
        @click="returnToShop"
      >
        Вернуться в лавку
      </button>
    </div>

    <div v-else-if="writingStore.activeExamCharacter" class="flex flex-col gap-1.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-200/40 bg-amber-950/60 text-2xl font-bold text-amber-100" lang="zh-Hans">
            {{ writingStore.activeExamCharacter.char }}
          </span>
          <div>
            <div class="text-[10px] font-bold uppercase tracking-wider text-red-300">
              Экзамен каллиграфа · Знак {{ writingStore.examStepIndex + 1 }} / {{ writingStore.activeExam.targetCharacterIds.length }} · Строгий порядок черт
            </div>
            <div class="text-xs font-semibold text-amber-50">
              {{ writingStore.activeExamCharacter.translation }}
              <span class="ml-1 text-amber-200/90" lang="zh-Latn-pinyin">
                ({{ formatPinyin(writingStore.activeExamCharacter.pinyin) }})
              </span>
              · {{ writingStore.activeExamCharacter.strokeCount }} черт
            </div>
          </div>
        </div>

        <button
          type="button"
          class="rounded-lg border border-amber-200/25 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-white/10"
          @click="abandonChallenge"
        >
          Отложить экзамен
        </button>
      </div>

      <p
        v-if="writingStore.lastStrictEvaluation"
        class="m-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
        :class="writingStore.lastStrictEvaluation.passed
          ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-100'
          : 'border-rose-400/55 bg-rose-950/65 text-rose-100'"
      >
        {{ writingStore.lastStrictEvaluation.feedback }}
      </p>
    </div>
  </section>
</template>
