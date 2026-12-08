<script setup lang="ts">
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'

const uiStore = useUiStore()
const inventory = useInventoryStore()
const shop = useShopStore()

const isCoinsPulsing = ref(false)
const coinsPulseDelay = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const coinsPulseTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)

watch(() => inventory.coins, (next, prev) => {
  if (!inventory.isLoaded || next <= prev)
    return

  clearTimeout(coinsPulseDelay.value)
  clearTimeout(coinsPulseTimer.value)

  const delay = uiStore.currentScreen === 'shop' ? 240 : 0
  coinsPulseDelay.value = setTimeout(() => {
    isCoinsPulsing.value = true
    coinsPulseTimer.value = setTimeout(() => {
      isCoinsPulsing.value = false
    }, 520)
  }, delay)
})

onBeforeUnmount(() => {
  clearTimeout(coinsPulseDelay.value)
  clearTimeout(coinsPulseTimer.value)
})
</script>

<template>
  <aside
    aria-label="Ресурсы и прогресс"
    class="global-resource-hud pointer-events-auto absolute left-3 top-3 z-30"
  >
    <div class="resource-hud-pill flex items-center gap-2 rounded-xl border-2 border-[#5c3417] bg-[#2a170b]/92 px-2.5 py-1.5 text-xs font-semibold text-[#fce9c4] shadow-lg backdrop-blur-sm">
      <span class="inline-flex items-center gap-1 font-mono text-amber-300" title="Текущий день">
        <span class="i-mdi-white-balance-sunny text-sm" aria-hidden="true" />
        Д{{ inventory.day }}
      </span>
      <span class="text-[#784b26]">|</span>
      <span
        data-shop-coins
        class="inline-flex items-center gap-1 rounded-md px-1 font-mono text-[#ffd56b] transition-transform"
        :class="{ 'hud-coins-pulse': isCoinsPulsing }"
        title="Медные монеты"
      >
        <span class="i-mdi-circle-multiple text-sm" aria-hidden="true" />
        {{ inventory.coins }}
      </span>
      <span class="inline-flex items-center gap-1 font-mono text-[#e8d2ad]" title="Тушь">
        <span class="i-mdi-water-outline text-sm text-amber-300" aria-hidden="true" />
        {{ inventory.ink }}
      </span>
      <span class="inline-flex items-center gap-1 font-mono text-sky-300" :title="`${shop.rank.title} (${shop.rank.hskLabel})`">
        <span class="i-mdi-yin-yang text-sm" aria-hidden="true" />
        {{ inventory.reputation }}
      </span>
    </div>
  </aside>
</template>

<style scoped>
.global-resource-hud {
  top: max(0.75rem, env(safe-area-inset-top, 0px));
  left: max(0.75rem, env(safe-area-inset-left, 0px));
}

.hud-coins-pulse {
  animation: coins-pop 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes coins-pop {
  0% {
    transform: scale(1);
    text-shadow: 0 0 0 rgba(255, 213, 107, 0);
  }
  38% {
    transform: scale(1.24);
    text-shadow: 0 0 12px rgba(255, 213, 107, 0.9);
  }
  100% {
    transform: scale(1);
    text-shadow: 0 0 0 rgba(255, 213, 107, 0);
  }
}

@media (max-height: 540px) {
  .global-resource-hud {
    top: max(6px, env(safe-area-inset-top, 0px));
    left: max(8px, env(safe-area-inset-left, 0px));
  }

  .resource-hud-pill {
    padding: 3px 8px;
    font-size: 10px;
    gap: 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hud-coins-pulse {
    animation: none;
  }
}
</style>
