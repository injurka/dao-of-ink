<script setup lang="ts">
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'

const inventory = useInventoryStore()
const shop = useShopStore()

const nextCustomer = computed(() => shop.campaign.nextCustomer)
const nextScene = computed(() => nextCustomer.value?.campaign)
const dayHint = computed(() => {
  const nextDay = shop.campaign.nextDay

  if (!nextDay || !nextCustomer.value)
    return ''

  return [
    nextDay > inventory.day ? `с дня ${nextDay}` : '',
    nextCustomer.value.minReputation > inventory.reputation ? `от ${nextCustomer.value.minReputation} Дао` : '',
  ].filter(Boolean).join(' · ')
})
</script>

<template>
  <aside class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 rounded-xl border-2 border-[#966f40] bg-[#f1dfb8] px-3 py-2">
    <div>
      <h4 class="m-0 text-xs font-extrabold text-[#351a08]">
        Дорога через перевал
      </h4>
      <p v-if="nextScene" class="m-0 text-[11px] text-[#65431f]">
        Глава {{ nextScene.chapter }} · {{ nextScene.chapterTitle }} · {{ nextScene.sceneTitle }}
      </p>
      <p v-else class="m-0 text-[11px] text-[#65431f]">
        История завершена
      </p>
    </div>
    <div class="text-right text-[11px] font-semibold text-[#65431f]">
      <div>{{ shop.campaign.completedCount }}/{{ shop.campaign.totalCount }} встреч</div>
      <div v-if="dayHint">
        {{ dayHint }}
      </div>
    </div>
  </aside>
</template>
