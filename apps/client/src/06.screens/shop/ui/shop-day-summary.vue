<script setup lang="ts">
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { EVENING_REST_DURATION_MS, useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

interface EveningActivity {
  screen: ScreenName
  label: string
  hint: string
  icon: string
}

const uiStore = useUiStore()
const inventory = useInventoryStore()
const shop = useShopStore()
const onboarding = useOnboardingStore()
const writing = useWritingStore()
const research = useResearchStore()

const nowMs = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | undefined

const netCopper = computed(() => shop.dayStats.copperEarned - shop.dayStats.copperSpent)
const isFirstDaySummary = computed(() => inventory.day === 1)
const showDayStats = computed(() => !onboarding.isFirstDawnPending || shop.dayStats.servedCount > 0)

const eveningRemainingMs = computed(() => {
  if (onboarding.isChapterZero || inventory.day < 2 || !shop.shiftCompletedAtMs)
    return 0

  return Math.max(0, EVENING_REST_DURATION_MS - (nowMs.value - shop.shiftCompletedAtMs))
})

const isEveningRestActive = computed(() => eveningRemainingMs.value > 0)

const eveningProgressPercent = computed(() => {
  if (!isEveningRestActive.value)
    return 100

  return Math.min(100, Math.max(0, ((EVENING_REST_DURATION_MS - eveningRemainingMs.value) / EVENING_REST_DURATION_MS) * 100))
})

const formattedCountdown = computed(() => {
  const totalSec = Math.ceil(eveningRemainingMs.value / 1000)
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60

  return `${mins}:${String(secs).padStart(2, '0')}`
})

const eveningActivities = computed<EveningActivity[]>(() => {
  const list: EveningActivity[] = []

  if (uiStore.isScreenAvailable('writing')) {
    const dueCount = writing.dueCharacterIds.length
    const reviewCount = inventory.dueMeaningReviewIds.length
    const hint = dueCount > 0
      ? `Память: ${dueCount} зн.`
      : reviewCount > 0
        ? `Карточки: ${reviewCount}`
        : 'Пополнить полки'

    list.push({ screen: 'writing', label: 'Каллиграфия', hint, icon: 'i-mdi-brush' })
  }

  if (uiStore.isScreenAvailable('amulet')) {
    list.push({ screen: 'amulet', label: 'Амулеты', hint: 'Собрать на завтра', icon: 'i-mdi-auto-fix' })
  }

  if (uiStore.isScreenAvailable('scroll') && research.uncompletedOwnedScrolls.length > 0) {
    list.push({
      screen: 'scroll',
      label: 'Свитки',
      hint: `Нераскрыто: ${research.uncompletedOwnedScrolls.length}`,
      icon: 'i-mdi-script-text',
    })
  }

  if (uiStore.isScreenAvailable('book')) {
    list.push({ screen: 'book', label: 'Книга Дао', hint: 'Повторить знаки', icon: 'i-mdi-book-open-variant' })
  }

  return list.slice(0, 3)
})

function openActivity(screen: ScreenName) {
  playUiSound('select')
  uiStore.setScreen(screen)
}

async function handleNextDay() {
  if (isEveningRestActive.value)
    return

  playUiSound('place')
  await shop.startNextDay()
}

onMounted(() => {
  nowMs.value = Date.now()
  ticker = setInterval(() => {
    nowMs.value = Date.now()
  }, 500)
})

onBeforeUnmount(() => {
  clearInterval(ticker)
})
</script>

<template>
  <article
    aria-label="Итоги торгового дня"
    class="day-summary relative flex w-full flex-col gap-3 rounded-2xl border-[4px] border-[#5b2a16] bg-gradient-to-b from-[#f7ead0] via-[#efddb7] to-[#e3c898] p-4 text-[#3a1f0c] shadow-[0_22px_52px_rgba(18,8,2,0.72),inset_0_2px_0_rgba(255,252,240,0.85)]"
  >
    <span
      aria-hidden="true"
      class="pointer-events-none absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded border-2 border-[#4d2911] bg-[#b93324] text-xs font-bold text-[#fce8c0] shadow-md"
    >
      暮
    </span>

    <header class="flex items-start justify-between gap-2 border-b border-[#b78e58]/60 pb-2">
      <div>
        <h3 class="m-0 text-base font-extrabold text-[#351a08]">
          {{ isFirstDaySummary ? 'Первая смена завершена' : `Итоги дня ${inventory.day}` }}
        </h3>
        <p class="day-summary-sub m-0 text-[11px] font-medium text-[#754822]">
          {{ isFirstDaySummary && onboarding.isFirstDawnPending
            ? 'Вы написали и продали свою первую табличку 水.'
            : isEveningRestActive
              ? 'Ставни закрыты на вечер — самое время заняться ремеслом до рассвета.'
              : 'Фонари зажглись над деревней — можно открывать новый день.' }}
        </p>
      </div>
      <div class="rounded-lg border border-[#b78e58]/70 bg-[#ebd5a7] px-2.5 py-1 text-right">
        <div class="text-[9px] font-bold uppercase text-[#7b4c22]">
          Ранг {{ shop.rank.level }}
        </div>
        <div class="text-xs font-extrabold text-[#351a08]">
          {{ shop.rank.title }}
        </div>
      </div>
    </header>

    <div v-if="showDayStats" class="grid grid-cols-4 gap-2 text-center">
      <div class="rounded-lg border border-[#bd965e]/75 bg-[#fbf1db]/85 px-2 py-1.5">
        <div class="text-[10px] font-semibold text-[#7b4c22]">
          Обслужено
        </div>
        <div class="font-mono text-sm font-extrabold text-[#351a08]">
          {{ shop.dayStats.servedCount }}
        </div>
      </div>
      <div class="rounded-lg border border-[#bd965e]/75 bg-[#fbf1db]/85 px-2 py-1.5">
        <div class="text-[10px] font-semibold text-[#7b4c22]">
          Заказы
        </div>
        <div class="font-mono text-sm font-extrabold text-[#24633a]">
          {{ shop.dayStats.ordersFulfilled }}
        </div>
      </div>
      <div class="rounded-lg border border-[#bd965e]/75 bg-[#fbf1db]/85 px-2 py-1.5">
        <div class="text-[10px] font-semibold text-[#7b4c22]">
          Медь
        </div>
        <div
          class="font-mono text-sm font-extrabold"
          :class="netCopper >= 0 ? 'text-[#8c4f0a]' : 'text-[#a3281b]'"
        >
          {{ netCopper >= 0 ? `+${netCopper}` : netCopper }}
        </div>
      </div>
      <div class="rounded-lg border border-[#bd965e]/75 bg-[#fbf1db]/85 px-2 py-1.5">
        <div class="text-[10px] font-semibold text-[#7b4c22]">
          Дао
        </div>
        <div class="font-mono text-sm font-extrabold text-[#2c4f69]">
          {{ shop.dayStats.reputationEarned >= 0 ? `+${shop.dayStats.reputationEarned}` : shop.dayStats.reputationEarned }}
        </div>
      </div>
    </div>

    <!-- Вечерние дела в мастерской, пока лавка отдыхает до рассвета -->
    <div
      v-if="isEveningRestActive && eveningActivities.length > 0"
      class="rounded-xl border border-[#b78e58]/70 bg-[#ead5a9]/75 p-2.5"
    >
      <div class="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#6e4219]">
        <span>Вечерние дела в мастерской</span>
        <span class="font-mono text-[#8c3d1e]">До рассвета {{ formattedCountdown }}</span>
      </div>
      <div class="mt-2 grid grid-cols-3 gap-1.5">
        <button
          v-for="item in eveningActivities"
          :key="item.screen"
          type="button"
          class="flex flex-col items-start gap-0.5 rounded-lg border border-[#a57b45]/75 bg-[#fff7e2]/90 px-2 py-1.5 text-left transition hover:border-[#8c5418] hover:bg-[#fae29c]/75 active:scale-95"
          @click="openActivity(item.screen)"
        >
          <span class="flex items-center gap-1 text-[11px] font-bold text-[#351a08]">
            <span :class="item.icon" class="text-xs text-[#8c4a12]" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </span>
          <span class="text-[10px] font-medium text-[#754822]">
            {{ item.hint }}
          </span>
        </button>
      </div>
    </div>

    <p v-if="inventory.characterLessonOffers.length" class="m-0 text-xs text-[#754822]">
      Каллиграф может заглянуть к прилавку в одну из следующих смен.
    </p>

    <button
      type="button"
      class="relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl border-2 px-4 py-2.5 text-sm font-extrabold shadow-sm transition active:scale-95 disabled:cursor-not-allowed"
      :class="isEveningRestActive
        ? 'border-[#8f6d45] bg-[#d8c196] text-[#5e3d1d]'
        : 'border-[#8c5418] bg-gradient-to-b from-[#fae29c] via-[#f1c866] to-[#d99d36] text-[#361b07] shadow-[inset_0_1px_0_rgba(255,250,225,0.85),0_4px_14px_rgba(180,115,24,0.4)] hover:brightness-105 disabled:opacity-50'"
      data-coach="shop-next-day"
      :disabled="shop.isBusy || onboarding.isTutorialActive || isEveningRestActive"
      @click="handleNextDay"
    >
      <span
        v-if="isEveningRestActive"
        aria-hidden="true"
        class="pointer-events-none absolute inset-y-0 left-0 bg-[#f1c866]/45 transition-all duration-500"
        :style="{ width: `${eveningProgressPercent}%` }"
      />
      <span
        class="relative z-10 text-base"
        :class="isEveningRestActive ? 'i-mdi-weather-night' : 'i-mdi-weather-sunset-up'"
        aria-hidden="true"
      />
      <span class="relative z-10">
        {{ isEveningRestActive
          ? `Рассвет Дня ${inventory.day + 1} через ${formattedCountdown}`
          : `Открыть День ${inventory.day + 1}` }}
      </span>
    </button>
  </article>
</template>

<style scoped>
@media (max-height: 540px) {
  .day-summary {
    padding: 8px 10px;
    gap: 6px;
    border-width: 3px;
  }

  .day-summary-sub {
    display: none;
  }
}
</style>
