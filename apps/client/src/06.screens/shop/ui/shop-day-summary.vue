<script setup lang="ts">
import { WRITING_ECONOMY } from '@dao-of-ink/domain'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'

const inventory = useInventoryStore()
const shop = useShopStore()
const onboarding = useOnboardingStore()

const netCopper = computed(() => shop.dayStats.copperEarned - shop.dayStats.copperSpent)
const isFirstDaySummary = computed(() => inventory.day === 1)
const showDayStats = computed(() => !onboarding.isFirstDawnPending || shop.dayStats.servedCount > 0)
const willRefillMorningInk = computed(() => inventory.day > 0 && inventory.ink < WRITING_ECONOMY.morningInkFloor)

async function handleNextDay() {
  playUiSound('place')
  await shop.startNextDay()
}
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
            : 'Фонари зажглись над деревней — подведите счёт перед новым рассветом.' }}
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
          Гости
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

    <div v-if="showDayStats" class="day-summary-log h-24 overflow-hidden rounded-xl border border-[#bd965e]/75 bg-[#ead6ad]/65">
      <KitScrollbar variant="ink" class="h-full">
        <div v-if="shop.dayStats.dealsLog.length > 0" class="flex flex-col gap-1 p-2 text-xs">
          <div
            v-for="entry in shop.dayStats.dealsLog"
            :key="entry.id"
            class="flex items-center justify-between gap-2 rounded border border-[#c7a471]/60 bg-[#fbf1db]/80 px-2 py-1"
          >
            <div class="flex min-w-0 items-center gap-1.5">
              <span v-if="entry.char" class="text-sm font-bold text-[#351a08]">{{ entry.char }}</span>
              <span class="truncate font-medium text-[#4a2810]">{{ entry.label }}</span>
            </div>
            <span class="shrink-0 font-mono text-[11px] font-bold" :class="entry.copperDelta >= 0 ? 'text-[#8c4f0a]' : 'text-[#a3281b]'">
              {{ entry.copperDelta >= 0 ? `+${entry.copperDelta}` : entry.copperDelta }}м
            </span>
          </div>
        </div>
        <div v-else class="flex h-full items-center justify-center p-3 text-xs text-[#754822]">
          Спокойный день без сделок — завтра придут новые гости!
        </div>
      </KitScrollbar>
    </div>

    <p
      v-if="shop.lastFeedback?.kind === 'rejected'"
      role="status"
      class="m-0 rounded-lg border border-[#bd965e]/75 bg-[#fbf1db]/85 px-2.5 py-1.5 text-xs text-[#a3281b]"
    >
      {{ shop.lastFeedback.dialogue }}
    </p>

    <p
      v-if="willRefillMorningInk"
      class="m-0 flex items-center justify-center gap-1.5 rounded-lg border border-[#bd965e]/60 bg-[#fbf1db]/70 px-2.5 py-1 text-[11px] font-medium text-[#5a3214]"
    >
      <span class="i-mdi-water-outline text-sm text-[#8c4f0a]" aria-hidden="true" />
      <span>С новым днём запас туши пополнится до {{ WRITING_ECONOMY.morningInkFloor }}</span>
    </p>

    <button
      type="button"
      class="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#8c5418] bg-gradient-to-b from-[#fae29c] via-[#f1c866] to-[#d99d36] px-4 py-2.5 text-sm font-extrabold text-[#361b07] shadow-[inset_0_1px_0_rgba(255,250,225,0.85),0_4px_14px_rgba(180,115,24,0.4)] transition hover:brightness-105 active:scale-95 disabled:opacity-50"
      data-coach="shop-next-day"
      :disabled="shop.isBusy || onboarding.isTutorialActive"
      @click="handleNextDay"
    >
      <span class="i-mdi-weather-sunset-up text-base" aria-hidden="true" />
      <span>Открыть День {{ inventory.day + 1 }}</span>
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

  .day-summary-log {
    height: 56px;
  }
}
</style>
