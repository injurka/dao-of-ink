<script setup lang="ts">
import { useShopStore } from '~/04.features/shop/model/shop.store'

const shop = useShopStore()

const progressKey = computed(() => `${shop.nextGuestNumber}-${shop.arrivalDelayMs}`)
const isShiftStart = computed(() => shop.visitorIndex === 0)
const isShiftEnd = computed(() => shop.visitors.length > 0 && shop.visitorIndex >= shop.visitors.length)
</script>

<template>
  <section
    class="parchment-scroll visitor-card-enter relative flex flex-col items-center rounded-2xl border-[4px] border-[#4d2911] bg-gradient-to-b from-[#f7ead0] via-[#f0deb8] to-[#e4ca9a] px-4 py-4 text-center text-[#3a1f0c] shadow-[0_20px_48px_rgba(20,9,2,0.68),inset_0_2px_0_rgba(255,252,240,0.85)]"
    role="status"
    data-coach="shop-guest-pause"
  >
    <span
      aria-hidden="true"
      class="pointer-events-none absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded border-2 border-[#4d2911] bg-[#b93324] text-xs font-bold text-[#fce8c0] shadow-md"
    >
      印
    </span>

    <p class="m-0 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8a5a2a]">
      {{ isShiftEnd ? 'Смена окончена' : isShiftStart ? 'Ставни открыты' : 'Прилавок свободен' }}
    </p>

    <p class="m-0 mt-1.5 text-sm font-bold text-[#351a08]">
      <template v-if="isShiftEnd">
        Гости расходятся по домам
      </template>
      <template v-else-if="shop.visitors.length > 0">
        Гость {{ shop.nextGuestNumber }} из {{ shop.visitors.length }} подходит к прилавку
      </template>
      <template v-else>
        На эту смену гостей больше нет
      </template>
    </p>

    <p class="m-0 mt-1 text-[11px] leading-relaxed text-[#754822]">
      <template v-if="isShiftEnd">
        Можно выдохнуть — сейчас появятся итоги смены.
      </template>
      <template v-else-if="isShiftStart">
        Можно осмотреться: первый гость уже на подходе.
      </template>
      <template v-else>
        Можно выдохнуть, дописать сообщение прошлому гостю или заглянуть в другие разделы.
      </template>
    </p>

    <div
      v-if="shop.visitors.length > 0 && shop.arrivalDelayMs > 0"
      class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#c9a878]/35"
      aria-hidden="true"
    >
      <div
        :key="progressKey"
        class="arrival-progress h-full rounded-full bg-gradient-to-r from-[#c97a16] to-[#b93324]"
        :style="{ animationDuration: `${shop.arrivalDelayMs}ms` }"
      />
    </div>

    <button
      v-if="shop.visitors.length > 0"
      type="button"
      class="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#8c5418] bg-gradient-to-b from-[#fae29c] via-[#f1c866] to-[#d99d36] px-3 py-1.5 text-[11px] font-extrabold text-[#361b07] shadow-[inset_0_1px_0_rgba(255,250,225,0.85),0_4px_12px_rgba(180,115,24,0.32)] transition hover:brightness-105 active:scale-95"
      @click="shop.presentNextVisitor()"
    >
      <span class="i-mdi-arrow-right-bold text-xs" aria-hidden="true" />
      <span>{{ isShiftEnd ? 'К итогам смены' : 'Позвать сейчас' }}</span>
    </button>
  </section>
</template>

<style scoped>
.arrival-progress {
  animation-name: arrival-fill;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
  transform-origin: left center;
}

@keyframes arrival-fill {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .arrival-progress {
    animation: none;
    transform: scaleX(1);
    opacity: 0.45;
  }
}
</style>
