<script setup lang="ts">
import { allCharacters } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useShopStore } from '~/04.features/shop/model/shop.store'

const shop = useShopStore()
const vfx = useVfx()

const charById = new Map(allCharacters.map(c => [c.id, c]))
const visibleOrders = computed(() =>
  shop.orders.filter(item => !item.order.afterSceneId || item.isUnlocked || item.isCompleted))
const completedVisibleCount = computed(() => visibleOrders.value.filter(o => o.isCompleted).length)

function charInfo(id: string) {
  return charById.get(id)
}

async function handleComplete(orderId: string, reward: { copper: number, reputation: number }, event: MouseEvent) {
  const origin = getElementCenter(event.currentTarget as HTMLElement)
    ?? { x: event.clientX, y: event.clientY }
  const ok = await shop.completeOrder(orderId)
  playUiSound(ok ? 'place' : 'remove')

  if (ok) {
    vfx.shopSale({
      x: origin.x,
      y: origin.y,
      copper: reward.copper,
      reputation: reward.reputation,
      verdict: 'perfect',
      target: getElementCenter('[data-shop-coins]'),
    })
  }
}
</script>

<template>
  <article
    aria-label="Доска заказов лавки"
    class="order-board relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border-[4px] border-[#4b270e] bg-gradient-to-b from-[#4f2e17] via-[#3c2110] to-[#2c170b] p-3 text-[#3a1f0c] shadow-[0_20px_48px_rgba(18,8,2,0.72),inset_0_2px_0_rgba(255,214,148,0.2)]"
  >
    <header class="shrink-0 rounded-xl border-2 border-[#7b4a22] bg-gradient-to-b from-[#f6e8c8] to-[#e6cfa0] px-3.5 py-2 shadow-sm">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="m-0 text-sm font-bold text-[#3a1d09]">
            Доска заказов уезда
          </h3>
          <p class="board-subtitle m-0 text-[11px] text-[#754822]">
            Соберите требуемые таблички и поставьте печать мастера
          </p>
        </div>
        <span class="rounded border border-[#b93324]/60 bg-[#b93324]/12 px-2 py-0.5 font-mono text-[11px] font-bold text-[#9c281b]">
          {{ completedVisibleCount }}/{{ visibleOrders.length }}
        </span>
      </div>
    </header>

    <KitScrollbar variant="ink" class="mt-2.5 min-h-0 flex-1">
      <div class="board-grid grid grid-cols-1 gap-2.5 pr-1 sm:grid-cols-2">
        <div
          v-for="item in visibleOrders"
          :key="item.order.id"
          class="relative flex flex-col justify-between gap-2 rounded-xl border-2 p-3 shadow-md transition-all"
          :class="item.isCompleted
            ? 'border-[#8f6f46] bg-[#e4d3b2]/85 opacity-80'
            : !item.isUnlocked
              ? 'border-[#6e4c2e] bg-[#d4bfa0]/70 opacity-65'
              : item.canFulfill
                ? 'border-[#d69c38] bg-gradient-to-b from-[#fcf3dd] to-[#efd9ab] shadow-[0_0_20px_rgba(245,190,82,0.3)]'
                : 'border-[#8e5e32] bg-gradient-to-b from-[#f7ead0] to-[#e8d1a4]'"
        >
          <!-- Red wooden pin at top center -->
          <span class="pointer-events-none absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border border-[#4a1811] bg-[#b93324] shadow" aria-hidden="true" />

          <div>
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h4 class="m-0 flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-[#351a08]">
                  <span>{{ item.order.title }}</span>
                  <span
                    v-if="item.order.id.startsWith('ORD-word-')"
                    class="inline-flex rounded-full border border-emerald-700/35 bg-emerald-600/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-900"
                  >
                    Слово
                  </span>
                </h4>
                <div class="text-[10px] font-semibold text-[#7a4b22]">
                  {{ item.order.patron }}
                </div>
              </div>
              <div class="flex shrink-0 flex-col items-end font-mono text-[10px] font-bold">
                <span class="text-[#7e470c]">+{{ item.order.reward.copper }} м.</span>
                <span class="text-[#2c4f69]">+{{ item.order.reward.reputation }} Дао</span>
              </div>
            </div>

            <p class="m-0 mt-1 text-[11px] leading-snug text-[#4e2b11]">
              {{ item.order.description }}
            </p>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#bd965e]/60 pt-2">
            <div class="flex flex-wrap gap-1">
              <span
                v-for="req in item.requirements"
                :key="req.characterId"
                class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-bold"
                :class="item.isCompleted || req.satisfied
                  ? 'border-[#2f7548]/60 bg-[#d9f0dc] text-[#1c4b2d]'
                  : 'border-[#a57b45]/70 bg-[#efe0bf] text-[#553113]'"
              >
                <span class="text-sm leading-none">{{ charInfo(req.characterId)?.char ?? req.characterId }}</span>
                <span class="font-mono text-[10px]" lang="zh-Latn-pinyin">{{ formatPinyin(charInfo(req.characterId)?.pinyin ?? '') }}</span>
                <span class="font-mono text-[10px]">{{ Math.min(req.available, req.required) }}/{{ req.required }}</span>
              </span>
            </div>

            <span
              v-if="item.isCompleted"
              class="-rotate-3 rounded border-2 border-[#b93324]/85 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#b93324]"
            >
              Запечатано
            </span>
            <span v-else-if="!item.isUnlocked" class="text-[10px] font-semibold text-[#7a4b22]">
              Нужно {{ item.order.minReputation }} Дао
            </span>
            <button
              v-else
              type="button"
              class="rounded-lg border-2 px-2.5 py-1 text-[11px] font-bold transition active:scale-95 disabled:opacity-45"
              :class="item.canFulfill
                ? 'border-[#8c5418] bg-gradient-to-b from-[#fae29c] to-[#dfa63f] text-[#361b07] hover:brightness-105'
                : 'border-[#8c6b48]/60 bg-[#dcc59e] text-[#6d4e2e]'"
              :disabled="!item.canFulfill || shop.isBusy"
              @click="handleComplete(item.order.id, item.order.reward, $event)"
            >
              {{ item.canFulfill ? 'Сдать' : 'Не хватает' }}
            </button>
          </div>
        </div>
      </div>
    </KitScrollbar>
  </article>
</template>

<style scoped>
@media (max-height: 540px) {
  .order-board {
    padding: 8px;
    border-width: 3px;
  }

  .board-subtitle {
    display: none;
  }

  .board-grid {
    gap: 6px;
  }
}
</style>
