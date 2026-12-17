<script setup lang="ts">
import type { ShopVisitResult } from '~/04.features/shop/model/shop.store'
import KitPanelScroll from '~/01.kit/kit-panel-scroll/ui/kit-panel-scroll.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import DictionaryText from '~/05.widgets/dictionary-link/ui/dictionary-text.vue'

const props = defineProps<{ result: ShopVisitResult }>()

const shop = useShopStore()
const continueButton = useTemplateRef<HTMLButtonElement>('continue-button')

const presentations = {
  sale: { heading: 'Заказ выполнен', icon: 'i-mdi-check' },
  rejected: { heading: 'Предложение не подошло', icon: 'i-mdi-close' },
  dismissed: { heading: 'Гость ушёл', icon: 'i-mdi-door-open' },
}
const presentation = computed(() => presentations[props.result.kind])

const offeringStatus = computed(() => {
  const offering = props.result.offering

  if (!offering)
    return null

  if (offering.outcome === 'lost')
    return 'Табличка потеряна'

  if (offering.outcome === 'returned')
    return offering.kind === 'tablet' ? 'Табличка осталась у вас' : 'Амулет остался у вас'

  return offering.kind === 'tablet' ? 'Табличка передана' : 'Амулет передан'
})

const continueLabel = computed(() => {
  if (props.result.followUp === 'retry')
    return 'Вернуться к заказу'

  if (props.result.followUp === 'tutorial')
    return 'Продолжить'

  return shop.visitorIndex < shop.visitors.length ? 'Следующий гость' : 'Итоги смены'
})

function deltaLabel(delta: number) {
  return delta > 0 ? `+${delta}` : `−${-delta}`
}

function handleContinue() {
  playUiSound('select')
  shop.continueVisit()
}

onMounted(() => continueButton.value?.focus({ preventScroll: true }))
</script>

<template>
  <section class="visit-result relative flex min-h-0 flex-col rounded-2xl border-[4px] border-[#4d2911] bg-gradient-to-b from-[#f7ead0] via-[#f0deb8] to-[#e4ca9a] p-4 text-[#3a1f0c] shadow-[0_20px_48px_rgba(20,9,2,0.68),inset_0_2px_0_rgba(255,252,240,0.85)]">
    <KitPanelScroll label="Результат встречи">
      <div role="status" class="flex flex-col gap-2.5">
        <header class="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-base"
            :class="result.kind === 'sale'
              ? 'border-[#a67531] bg-[#fae29c] text-[#6b4219]'
              : result.kind === 'rejected'
                ? 'border-[#a34c3c] bg-[#f2d3bb] text-[#8d3325]'
                : 'border-[#b78e58] bg-[#ead6ad] text-[#754822]'"
          >
            <span :class="presentation.icon" />
          </span>
          <div>
            <p class="m-0 text-[11px] font-semibold text-[#754822]">
              {{ result.customerName }}
            </p>
            <h3 class="m-0 text-sm font-bold text-[#351a08] sm:text-base">
              {{ presentation.heading }}
            </h3>
          </div>
        </header>

        <p v-if="result.dialogue" class="m-0 border-t border-[#b78e58]/55 pt-2.5 text-xs font-medium leading-relaxed sm:text-[13px]">
          <DictionaryText :text="`«${result.dialogue}»`" />
        </p>

        <div v-if="result.offering || result.copperDelta || result.reputationDelta" class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#bd965e]/70 bg-[#fbf1db]/65 px-2.5 py-1.5">
          <p v-if="result.offering" class="m-0 flex min-w-0 items-center gap-2 text-xs font-semibold" :class="{ 'text-[#8d3325]': result.offering.outcome === 'lost' }">
            <span class="max-w-[8rem] shrink-0 break-all rounded border border-[#b78e58]/65 bg-[#fff4d8] px-1.5 py-0.5 text-sm font-bold text-[#5b3510]" lang="zh-Hans">{{ result.offering.text }}</span>
            <span>{{ offeringStatus }}</span>
          </p>
          <div v-if="result.copperDelta || result.reputationDelta" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold">
            <span v-if="result.copperDelta" class="inline-flex items-center gap-1 text-[#784b15]">
              <span class="i-mdi-circle-multiple text-sm" aria-hidden="true" />
              {{ deltaLabel(result.copperDelta) }} меди
            </span>
            <span v-if="result.reputationDelta" class="inline-flex items-center gap-1" :class="result.reputationDelta > 0 ? 'text-[#35536b]' : 'text-[#8d3325]'">
              <span class="i-mdi-yin-yang text-sm" aria-hidden="true" />
              {{ deltaLabel(result.reputationDelta) }} Дао
            </span>
          </div>
        </div>

        <p v-if="result.bonusLabel" class="m-0 text-[11px] font-bold text-[#784b15]">
          <span aria-hidden="true">✦</span> {{ result.bonusLabel }}
        </p>
      </div>
    </KitPanelScroll>

    <button
      ref="continue-button"
      type="button"
      class="mt-3 inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-[#8c5418] bg-gradient-to-b from-[#fae29c] via-[#f1c866] to-[#d99d36] px-3 py-2 text-xs font-extrabold text-[#361b07] shadow-[inset_0_1px_0_rgba(255,250,225,0.85),0_4px_12px_rgba(180,115,24,0.32)] transition hover:brightness-105 active:scale-95"
      @click="handleContinue"
    >
      {{ continueLabel }}
      <span class="i-mdi-arrow-right text-sm" aria-hidden="true" />
    </button>
  </section>
</template>

<style scoped>
@media (max-height: 540px) {
  .visit-result {
    padding: 8px 10px;
    border-width: 3px;
  }
}
</style>
