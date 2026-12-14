<script setup lang="ts">
import { allCharacters } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import DictionaryText from '~/05.widgets/dictionary-link/ui/dictionary-text.vue'
import ShopLessonBarter from './shop-lesson-barter.vue'

defineProps<{ isOverBarter: boolean }>()

const shop = useShopStore()
const onboarding = useOnboardingStore()
const vfx = useVfx()

const charById = new Map(allCharacters.map(c => [c.id, c]))

function openBarter(lessonId: string) {
  if (shop.openBarter(lessonId))
    playUiSound('select')
}

function charGlyph(id: string): string {
  return charById.get(id)?.char ?? id
}

async function handleBuy(offerId: string, title: string, event: MouseEvent) {
  const origin = getElementCenter(event.currentTarget as HTMLElement)
    ?? { x: event.clientX, y: event.clientY }
  const ok = await shop.buyMerchantOffer(offerId)
  playUiSound(ok ? 'place' : 'remove')

  if (ok) {
    vfx.shopPurchase({
      x: origin.x,
      y: origin.y,
      label: title,
    })
  }
}

function handleFarewell() {
  shop.dismissVisitor()
  playUiSound('select')
}
</script>

<template>
  <article
    v-if="shop.currentMerchant"
    :aria-label="`Визит: ${shop.currentMerchant.name}`"
    class="merchant-scroll relative flex max-h-full min-h-0 flex-initial flex-col rounded-2xl border-[4px] border-[#6d2618] bg-gradient-to-b from-[#f7ead0] via-[#efddb7] to-[#e3c898] p-4 text-[#3a1f0c] shadow-[0_20px_48px_rgba(20,9,2,0.68),inset_0_2px_0_rgba(255,252,240,0.85)]"
  >
    <!-- Left Speech Tail pointing directly to the Monk standing behind the counter -->
    <span
      aria-hidden="true"
      class="merchant-tail pointer-events-none absolute -left-[13px] top-12 hidden h-6 w-6 rotate-45 border-b-[4px] border-l-[4px] border-[#6d2618] bg-[#f3e3c2] md:block"
    />

    <!-- Red Seal Top -->
    <span
      aria-hidden="true"
      class="merchant-seal pointer-events-none absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded border-2 border-[#4d2911] bg-[#b93324] text-xs font-bold text-[#fce8c0] shadow-md"
    >
      商
    </span>

    <header class="relative z-10 flex shrink-0 items-start justify-between gap-2 border-b border-[#b78e58]/60 pb-2">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1.5">
          <h3 class="m-0 text-sm font-bold text-[#351a08] sm:text-base">
            {{ shop.currentMerchant.name }}
          </h3>
          <span class="rounded border border-[#b93324]/50 bg-[#b93324] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#fff2d6]">
            Торговец
          </span>
        </div>
        <p class="m-0 text-[11px] font-medium text-[#754822]">
          {{ shop.currentMerchant.role }}
        </p>
      </div>
    </header>

    <p class="merchant-quote relative z-10 m-0 mt-2 shrink-0 text-xs font-medium leading-relaxed text-[#3a1f0c]">
      <DictionaryText :text="`«${shop.currentMerchant.dialogue}»`" />
    </p>

    <!-- Curated Travel Goods List -->
    <div class="merchant-offers-box relative z-10 mt-2.5 flex min-h-0 flex-initial flex-col overflow-hidden rounded-xl border border-[#bd965e]/75 bg-[#ead6ad]/55 p-1.5">
      <KitScrollbar variant="ink" class="merchant-scrollbar min-h-0 flex-initial">
        <div class="merchant-grid grid gap-1.5">
          <div
            v-for="item in shop.activeMerchantOffers"
            :key="item.offer.id"
            class="flex flex-col justify-between gap-1.5 rounded-lg border-2 p-2 transition-all"
            :class="item.remainingStock === 0
              ? 'border-[#b79464]/50 bg-[#e6d3ac]/55 opacity-60'
              : 'border-[#9e6e38]/70 bg-[#fbf1db]/90 shadow-sm hover:border-[#c98828]'"
          >
            <div class="flex items-start gap-2">
              <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#8e5b27] bg-gradient-to-b from-[#5d3519] to-[#3c200e] text-[#fae2a6]">
                <span :class="item.offer.icon" class="text-sm" aria-hidden="true" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-1">
                  <h4 class="m-0 truncate text-[11px] font-bold text-[#351a08]">
                    {{ item.offer.title }}
                  </h4>
                  <span v-if="item.offer.kind !== 'character-lesson'" class="shrink-0 font-mono text-[9px] font-bold text-[#754822]">
                    {{ item.isOwned ? 'Есть' : `${item.remainingStock}/${item.offer.stockPerDay}` }}
                  </span>
                </div>
                <p class="m-0 mt-0.5 text-[10px] leading-tight text-[#6a3f1c]">
                  {{ item.offer.subtitle }}
                </p>
                <div v-if="item.offer.kind === 'scroll'" class="mt-1 flex flex-wrap gap-1">
                  <span class="rounded border border-[#7c3d1e]/55 bg-[#b93324]/15 px-1.5 py-0.25 text-[9px] font-bold text-[#7c2214]">
                    Загадочный свиток
                  </span>
                </div>
                <div v-else-if="item.offer.kind === 'formula'" class="mt-1 flex flex-wrap gap-1">
                  <span class="rounded border border-[#4a3a7a]/55 bg-[#4a3a7a]/15 px-1.5 py-0.25 text-[9px] font-bold text-[#3c276d]">
                    Формула грамматики
                  </span>
                </div>
                <div v-if="item.offer.items?.length" class="mt-1 flex flex-wrap gap-1">
                  <span
                    v-for="entry in item.offer.items"
                    :key="entry.characterId"
                    class="rounded border border-[#a57b45]/60 bg-[#f4e2bc] px-1 py-0.25 text-[9px] font-bold text-[#351a08]"
                  >
                    {{ charGlyph(entry.characterId) }}×{{ entry.quantity }}
                  </span>
                </div>
              </div>
            </div>

            <div v-if="!item.barterTerms?.requiredCharacterIds" class="flex items-center justify-between gap-1.5 border-t border-[#c7a471]/60 pt-1">
              <span
                v-if="item.offer.priceCopper === 0"
                class="inline-flex items-center gap-1 rounded bg-[#24633a]/15 px-1.5 py-0.25 text-[10px] font-extrabold text-[#24633a]"
              >
                <span class="i-mdi-gift-outline text-xs" aria-hidden="true" />
                В дар
              </span>
              <span v-else class="inline-flex items-center gap-0.5 font-mono text-[11px] font-extrabold text-[#6b3c0e]">
                <span class="i-mdi-circle-multiple text-xs text-[#c27b19]" aria-hidden="true" />
                {{ item.offer.priceCopper }}
              </span>

              <span v-if="item.isOwned" class="text-[10px] font-semibold text-[#5f4a28]">
                {{ item.offer.kind === 'character-lesson' ? 'Знак открыт' : item.offer.inkCapacity ? 'Уже улучшено' : 'В коллекции' }}
              </span>
              <span v-else-if="item.remainingStock === 0" class="text-[10px] font-semibold text-[#85603e]">
                Взято
              </span>
              <span v-else-if="item.offer.inkAmount && item.isUnlocked && item.canAfford && !item.canBuy" class="text-[10px] font-semibold text-[#85603e]">
                Флакон полон
              </span>
              <button
                v-else
                type="button"
                :data-coach="`lesson-${item.offer.id}`"
                class="rounded-md border-2 px-2 py-0.5 text-[10px] font-bold transition active:scale-95 disabled:opacity-45"
                :class="item.canBuy
                  ? 'border-[#8c5418] bg-gradient-to-b from-[#fae29c] to-[#dfa63f] text-[#361b07] hover:brightness-105'
                  : 'border-[#8c6b48]/60 bg-[#d9c198] text-[#6d4e2e]'"
                :disabled="!item.canBuy || shop.isBusy"
                @click="handleBuy(item.offer.id, item.offer.title, $event)"
              >
                {{ item.offer.priceCopper === 0 ? 'Принять' : item.canAfford ? 'Купить' : 'Мало меди' }}
              </button>
            </div>

            <ShopLessonBarter
              v-if="shop.barterOffer?.lessonId === item.offer.id"
              :highlighted="isOverBarter"
            />
            <button
              v-else-if="item.barterTerms"
              type="button"
              class="flex items-center justify-between gap-1 rounded-md border border-[#8c5418]/55 bg-[#f7e7c7] px-2 py-1 text-left text-[11px] font-semibold text-[#5b3616] hover:bg-[#fae29c] disabled:opacity-45"
              :data-coach="`barter-${item.offer.id}`"
              :disabled="shop.isBusy"
              @click="openBarter(item.offer.id)"
            >
              <span>{{ item.barterTerms.requiredCharacterIds ? 'Обменять 水 и 日' : 'Обменять таблички' }}</span>
              <span class="i-mdi-swap-horizontal text-sm" aria-hidden="true" />
            </button>
          </div>
        </div>
      </KitScrollbar>
    </div>

    <!-- Farewell Button to welcome next visitor -->
    <div v-if="!onboarding.isChapterZero" class="merchant-footer relative z-10 mt-3 flex shrink-0 items-center justify-between gap-2">
      <span class="hidden text-[10px] font-medium text-[#754822] sm:inline">
        {{ shop.isCharacterMerchant ? 'Можно взять несколько уроков за визит.' : 'Можно купить несколько товаров перед прощанием.' }}
      </span>
      <button
        type="button"
        class="ml-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#391c0a] bg-gradient-to-b from-[#6a3c1f] to-[#4a2611] px-4 py-2 text-xs font-bold text-[#f7e6c4] shadow-[inset_0_1px_0_rgba(255,214,158,0.25),0_3px_6px_rgba(0,0,0,0.3)] transition hover:brightness-110 active:scale-95 disabled:opacity-50"
        :disabled="shop.isBusy"
        @click="handleFarewell"
      >
        <span class="i-mdi-hand-wave-outline text-sm" aria-hidden="true" />
        <span>{{ shop.isCharacterMerchant ? 'Проводить каллиграфа' : 'Проводить монаха' }}</span>
      </button>
    </div>
  </article>
</template>

<style scoped>
.merchant-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
}

.merchant-scrollbar {
  display: flex;
  flex-direction: column;
}

.merchant-scrollbar :deep(.simplebar-wrapper) {
  flex: 0 1 auto;
  min-height: 0;
  width: 100%;
  height: auto;
}

@media (max-height: 540px) {
  .merchant-scroll {
    padding: 15px 10px 8px;
    border-width: 3px;
  }

  .merchant-seal {
    top: -0.75rem;
    width: 1.35rem;
    height: 1.35rem;
    font-size: 10px;
  }

  .merchant-tail {
    top: 26px;
    width: 16px;
    height: 16px;
    left: -10px;
  }

  .merchant-quote {
    display: none;
  }

  .merchant-offers-box {
    margin-top: 6px;
  }

  .merchant-footer {
    margin-top: 6px;
  }

  .merchant-footer button {
    padding: 5px 10px;
    font-size: 11px;
  }
}
</style>
