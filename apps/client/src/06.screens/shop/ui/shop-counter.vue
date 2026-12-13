<script setup lang="ts">
import { meaningTags } from '@dao-of-ink/data'
import { getSpellFormulaById } from '@dao-of-ink/domain'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'
import ShopDaySummary from './shop-day-summary.vue'
import ShopGuestPause from './shop-guest-pause.vue'
import ShopMerchant from './shop-merchant.vue'
import ShopStudyDialogue from './shop-study-dialogue.vue'

defineProps<{
  isOverScales: boolean
}>()

const onboarding = useOnboardingStore()
const shop = useShopStore()

const isStampBursting = ref(false)
const isRejectShaking = ref(false)
const stampTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const rejectTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)

const tagLabels: Record<string, string> = {
  ...Object.fromEntries(meaningTags.map(t => [t.id, t.name])),
  flora: 'Флора и лес',
  wood: 'Дерево',
  earth: 'Земля',
  metal: 'Металл',
  speech: 'Речь',
  warrior: 'Воин',
  vision: 'Зрение',
  perception: 'Внимательность',
  wisdom: 'Мудрость',
  tea: 'Чай',
}

const requiredFormulaLabel = computed(() => {
  const id = shop.currentVisitor?.requiredFormulaId

  return id ? getSpellFormulaById(id)?.title ?? id : null
})

watch(() => shop.lastFeedback?.timestamp, (ts) => {
  if (!ts)
    return

  const fb = shop.lastFeedback

  if (!fb)
    return

  if (fb.kind === 'sale') {
    isStampBursting.value = true
    clearTimeout(stampTimer.value)
    stampTimer.value = setTimeout(() => {
      isStampBursting.value = false
    }, 750)
  }
  else if (fb.kind === 'rejected') {
    isRejectShaking.value = true
    clearTimeout(rejectTimer.value)
    rejectTimer.value = setTimeout(() => {
      isRejectShaking.value = false
    }, 420)
  }
})

function tagLabel(id: string): string {
  return tagLabels[id] ?? id
}

function handleClearScales() {
  if (!shop.hasCounterOffering)
    return

  shop.clearCounter()
  playUiSound('remove')
}

async function handleDeliver() {
  const feedback = await shop.deliverOffer()

  if (!feedback)
    return

  playUiSound(feedback.kind === 'sale' ? 'place' : 'remove')
}

function handleDismiss() {
  shop.dismissVisitor()
  playUiSound('remove')
}

onBeforeUnmount(() => {
  clearTimeout(stampTimer.value)
  clearTimeout(rejectTimer.value)
})
</script>

<template>
  <div v-if="shop.isDayComplete || shop.currentMerchant || shop.currentVisitor || shop.isAwaitingNextGuest" class="parchment-scroll-wrap relative flex max-h-full min-h-0 w-full flex-col">
    <ShopDaySummary v-if="shop.isDayComplete" />

    <!-- Wandering Monk visiting right at the same counter! -->
    <ShopMerchant
      v-else-if="shop.currentMerchant"
      :key="`merchant-${shop.visitorIndex}-${shop.currentMerchant.id}`"
      :is-over-barter="isOverScales"
      :class="shop.isGuestPanelReady ? 'visitor-card-enter' : 'panel-pending'"
    />

    <!-- Carved Walnut & Cream Parchment Speech Scroll for Buyer -->
    <article
      v-else-if="shop.currentVisitor"
      :key="`customer-${shop.visitorIndex}-${shop.currentVisitor.id}`"
      data-coach="shop-customer"
      class="parchment-scroll relative flex flex-col rounded-2xl border-[4px] bg-gradient-to-b from-[#f7ead0] via-[#f0deb8] to-[#e4ca9a] p-4 text-[#3a1f0c] shadow-[0_20px_48px_rgba(20,9,2,0.68),inset_0_2px_0_rgba(255,252,240,0.85)]"
      :class="[
        shop.isGuestPanelReady ? 'visitor-card-enter' : 'panel-pending',
        shop.currentVisitor.kind === 'special'
          ? 'border-[#6d2618]'
          : shop.currentVisitor.campaign
            ? 'border-[#7c4d14] ring-2 ring-[#e5b34b]/45'
            : 'border-[#4d2911]',
        isRejectShaking ? 'scroll-reject' : '',
      ]"
    >
      <!-- Left Speech Tail pointing directly to the NPC standing behind the counter -->
      <span
        aria-hidden="true"
        class="speech-tail pointer-events-none absolute -left-[13px] top-12 hidden h-6 w-6 rotate-45 border-b-[4px] border-l-[4px] bg-[#f3e3c2] md:block"
        :class="shop.currentVisitor.kind === 'special'
          ? 'border-[#6d2618]'
          : shop.currentVisitor.campaign
            ? 'border-[#7c4d14]'
            : 'border-[#4d2911]'"
      />

      <!-- Decorative Red Chinese Seal mounted at top center -->
      <span
        aria-hidden="true"
        class="pointer-events-none absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded border-2 border-[#4d2911] bg-[#b93324] text-xs font-bold text-[#fce8c0] shadow-md"
      >
        印
      </span>

      <!-- Header: Visitor Name, Role & Queue Badge -->
      <header class="relative z-10 flex items-start justify-between gap-2 border-b border-[#b78e58]/55 pb-2">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <h3 class="m-0 text-sm font-bold text-[#351a08] sm:text-base">
              {{ shop.currentVisitor.name }}
            </h3>
            <span
              v-if="shop.currentVisitor.campaign"
              class="inline-flex items-center gap-1 rounded border border-[#9a621a]/65 bg-gradient-to-r from-[#fae29c]/90 to-[#edd08a]/90 px-1.5 py-0.5 text-[10px] font-extrabold text-[#572d08] shadow-sm"
            >
              <span class="i-mdi-compass-rose text-xs text-[#9c341d]" aria-hidden="true" />
              <span>История · Глава {{ shop.currentVisitor.campaign.chapter }} · {{ shop.currentVisitor.campaign.sceneTitle }}</span>
            </span>
            <span
              v-if="shop.currentVisitor.kind === 'special'"
              class="rounded border border-[#b93324]/50 bg-[#b93324] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#fff2d6]"
            >
              Особый гость
            </span>
            <span
              v-if="shop.currentVisitor.requestKind === 'amulet'"
              class="rounded border border-[#5f2b78]/50 bg-[#5f2b78] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#f8ebff]"
            >
              Заказ на амулет
            </span>
          </div>
          <p class="m-0 text-[11px] font-medium text-[#754822]">
            {{ shop.currentVisitor.role }}
          </p>
        </div>
      </header>

      <!-- Dialogue Story -->
      <p class="scroll-dialogue relative z-10 m-0 mt-2.5 text-xs font-medium leading-relaxed text-[#3a1f0c] sm:text-[13px]">
        «{{ shop.currentVisitor.dialogue }}»
      </p>

      <ShopStudyDialogue v-if="shop.currentVisitor.studyLine" :line="shop.currentVisitor.studyLine" />

      <!-- Semantic Hint Tags -->
      <div class="scroll-tags relative z-10 mt-2 flex flex-wrap gap-1">
        <span
          v-if="requiredFormulaLabel"
          class="rounded border border-[#6e3a88]/55 bg-[#e6d1f0]/80 px-2 py-0.5 text-[10px] font-bold text-[#4a1e63]"
        >
          ✦ {{ requiredFormulaLabel }}
        </span>
        <span
          v-if="shop.currentVisitor.phraseRequest"
          class="rounded border border-[#8a5a1f]/55 bg-[#f3dfb4]/80 px-2 py-0.5 text-[10px] font-bold text-[#5b3510]"
        >
          Смысл: {{ shop.currentVisitor.phraseRequest.label }}
        </span>
        <span
          v-for="tag in shop.currentVisitor.requiredMeaningTags"
          :key="tag"
          class="rounded border border-[#b78e58]/60 bg-[#e9d5aa]/75 px-2 py-0.5 text-[10px] font-semibold text-[#633816]"
        >
          # {{ tagLabel(tag) }}
        </span>
      </div>

      <!-- Offering Slot + Reward Section (recessed parchment box) -->
      <div class="scroll-offer-box relative z-10 mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#bd965e]/75 bg-[#ead6ad]/65 p-2.5 sm:grid-cols-[1fr_auto] sm:items-center">
        <!-- Dropzone inside Scroll as well as Counter Mat -->
        <div
          data-shop-scales
          class="relative flex min-h-[68px] items-center justify-center rounded-lg border-2 border-dashed px-3 py-1.5 transition-all"
          :class="isOverScales
            ? 'border-[#c97a16] bg-[#fff4d2]/90 shadow-[0_0_18px_rgba(245,180,55,0.45)]'
            : shop.hasCounterOffering
              ? 'border-[#8a511e] bg-[#fbf1da]/95'
              : 'border-[#a57b45]/65 bg-[#f4e5c3]/65'"
        >
          <div
            v-if="isStampBursting"
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div class="stamp-burst h-12 w-12 rounded-full border-4 border-[#c93728] bg-[#c93728]/20" />
          </div>

          <button
            v-if="shop.counterAmulet"
            type="button"
            class="group flex items-center gap-2.5 text-left"
            title="Нажмите, чтобы убрать амулет"
            @click="handleClearScales"
          >
            <span class="flex min-h-12 min-w-12 items-center justify-center break-all rounded-md border-2 border-[#8c271b] bg-gradient-to-b from-[#fff5dc] to-[#ead09c] px-2 text-lg font-bold tracking-wider text-[#3a1608] shadow-sm" lang="zh-Hans">
              {{ shop.counterAmulet.text }}
            </span>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="truncate text-xs font-bold text-[#351a08]">
                  {{ shop.counterAmulet.formulaTitle }}
                </span>
                <span v-if="shop.counterAmulet.withoutStencil" class="rounded bg-[#b93324] px-1 py-0.25 font-mono text-[9px] font-bold text-[#fff2d6]">
                  ×2
                </span>
              </div>
              <div class="truncate text-[11px] font-medium text-[#774820]">
                {{ formatPinyin(shop.counterAmulet.pinyin) }}
              </div>
              <div class="text-[10px] text-[#9b3d2c] group-hover:underline">
                Убрать с прилавка
              </div>
            </div>
          </button>

          <div v-else-if="shop.counterTablet" class="flex flex-wrap items-center justify-center gap-2.5 text-[#774820]">
            <button type="button" class="group flex items-center gap-2.5 text-left" @click="handleClearScales">
              <span class="flex h-12 w-10 shrink-0 items-center justify-center rounded-md border-2 border-[#7b4a22] bg-gradient-to-b from-[#fff7e2] to-[#ecd5a4] text-2xl font-bold text-[#2b1507] shadow-sm" lang="zh-Hans">
                {{ shop.counterTablet.char }}
              </span>
              <span class="min-w-0">
                <span class="block text-xs font-medium" lang="zh-Latn-pinyin">{{ formatPinyin(shop.counterTablet.pinyin) }}</span>
                <span class="block text-[10px] text-[#9b3d2c] group-hover:underline">Убрать с прилавка</span>
              </span>
            </button>
            <DictionaryLink :character-id="shop.counterTablet.id" />
          </div>

          <div v-else class="flex items-center gap-2 text-center text-[#784b24]">
            <span class="i-mdi-card-plus-outline text-xl text-[#9a622a]" aria-hidden="true" />
            <div class="text-left">
              <div class="text-[11px] font-bold">
                {{ isOverScales
                  ? 'Отпустите талисман!'
                  : shop.currentVisitor.requestKind === 'amulet'
                    ? 'Выберите амулет справа (вкладка «Амулеты»)'
                    : 'Положите талисман' }}
              </div>
              <div class="text-[10px] opacity-80">
                Тяните справа или на лист прилавка
              </div>
            </div>
          </div>
        </div>

        <!-- Reward Badges + VIP Stamp -->
        <div class="relative flex items-center justify-between gap-2 sm:flex-col sm:items-end">
          <div class="flex items-center gap-2 sm:flex-col sm:items-end sm:gap-1">
            <div class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2.5 py-1 font-mono text-xs font-bold text-[#5a310e]">
              <span class="i-mdi-circle-multiple text-sm text-[#c27b19]" aria-hidden="true" />
              <span>{{ shop.currentVisitor.reward.copper }}</span>
            </div>
            <div class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2.5 py-1 font-mono text-xs font-bold text-[#35536b]">
              <span class="i-mdi-yin-yang text-sm text-[#35536b]" aria-hidden="true" />
              <span>+{{ shop.currentVisitor.reward.reputation }} Дао</span>
            </div>
          </div>

          <!-- Tilted Red Stamp for Special VIP or Story Guest -->
          <div
            v-if="shop.currentVisitor.kind === 'special'"
            class="pointer-events-none hidden -rotate-6 rounded border-2 border-[#b93324]/80 px-2 py-0.5 text-center text-[9px] font-extrabold uppercase leading-tight tracking-wider text-[#b93324]/90 sm:block"
          >
            Важный<br>гость
          </div>
          <div
            v-else-if="shop.currentVisitor.campaign"
            class="pointer-events-none hidden -rotate-6 rounded border-2 border-[#9a5414]/80 px-2 py-0.5 text-center text-[9px] font-extrabold uppercase leading-tight tracking-wider text-[#7c3d0c]/90 sm:block"
          >
            Встреча<br>Глава {{ shop.currentVisitor.campaign.chapter }}
          </div>
        </div>
      </div>

      <!-- Tactile Carved Buttons (Image 2 exact contrast: dark walnut Reject + bright golden Accept!) -->
      <div
        class="scroll-actions relative z-10 mt-3 grid gap-2.5"
        :class="onboarding.isTutorialActive ? 'grid-cols-1' : 'grid-cols-2'"
      >
        <button
          v-if="!onboarding.isTutorialActive"
          type="button"
          class="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#391c0a] bg-gradient-to-b from-[#6a3c1f] to-[#4a2611] px-3 py-2 text-xs font-bold text-[#f7e6c4] shadow-[inset_0_1px_0_rgba(255,214,158,0.25),0_3px_6px_rgba(0,0,0,0.3)] transition hover:brightness-110 active:scale-95 disabled:opacity-50"
          :disabled="shop.isBusy"
          @click="handleDismiss"
        >
          <span class="i-mdi-close text-sm" aria-hidden="true" />
          <span>{{ shop.nextDismissPenalty > 0 ? `Отказать (−${shop.nextDismissPenalty} Дао)` : 'Отказать' }}</span>
        </button>

        <button
          type="button"
          data-coach="shop-deliver"
          class="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#8c5418] bg-gradient-to-b from-[#fae29c] via-[#f1c866] to-[#d99d36] px-3 py-2 text-xs font-extrabold text-[#361b07] shadow-[inset_0_1px_0_rgba(255,250,225,0.85),0_4px_12px_rgba(180,115,24,0.38)] transition hover:brightness-105 active:scale-95 disabled:opacity-50"
          :disabled="!shop.hasCounterOffering || shop.isBusy"
          @click="handleDeliver"
        >
          <span class="i-mdi-check-bold text-sm" aria-hidden="true" />
          <span>{{ shop.counterAmulet ? 'Передать амулет' : 'Передать знак' }}</span>
        </button>
      </div>
    </article>

    <ShopGuestPause v-else-if="shop.isAwaitingNextGuest" />

    <div class="scroll-feedback shrink-0" :class="{ 'mt-2 min-h-[44px]': !shop.isDayComplete }">
      <Transition
        enter-active-class="transition-opacity duration-150 ease-out"
        enter-from-class="opacity-0"
        leave-active-class="transition-opacity duration-120 ease-in"
        leave-to-class="opacity-0"
        mode="out-in"
      >
        <div
          v-if="shop.lastFeedback && (!shop.isDayComplete || shop.lastFeedback.kind === 'dismissed')"
          :key="shop.lastFeedback.timestamp"
          role="status"
          class="flex min-h-[44px] items-center justify-between gap-2.5 rounded-xl border-2 px-3 py-1.5 text-xs shadow-lg backdrop-blur-md"
          :class="shop.lastFeedback.kind === 'rejected'
            ? 'border-[#8f2c20] bg-[#3b1410]/92 text-[#fde4dc]'
            : shop.lastFeedback.kind === 'dismissed'
              ? ['border-[#613c20] bg-[#2a190d]/90 text-[#e8d2ad]', { 'mt-2': shop.isDayComplete }]
              : 'border-[#c48d34] bg-[#291b0d]/92 text-[#fef0cc]'"
        >
          <p class="m-0 min-w-0 flex-1 break-words font-medium">
            <strong v-if="shop.lastFeedback.bonusLabel" class="mr-1.5 text-[#ffd56b]">★ {{ shop.lastFeedback.bonusLabel }}:</strong>
            {{ shop.lastFeedback.dialogue }}
          </p>
          <span v-if="(shop.lastFeedback.reputationDelta ?? 0) < 0" class="shrink-0 font-mono text-[11px] font-bold text-rose-300">
            {{ shop.lastFeedback.reputationDelta }} Дао
          </span>
          <span
            v-if="shop.lastFeedback.copperDelta"
            class="shrink-0 font-mono text-[11px] font-bold"
            :class="shop.lastFeedback.copperDelta > 0 ? 'text-[#ffd56b]' : 'text-rose-300'"
          >
            {{ shop.lastFeedback.copperDelta > 0 ? `+${shop.lastFeedback.copperDelta}` : shop.lastFeedback.copperDelta }}м
          </span>
        </div>
      </Transition>
    </div>
  </div>

  <div v-else class="rounded-2xl border-[3px] border-[#4d2911] bg-[#f4e6c8]/95 px-6 py-4 text-xs font-semibold text-[#4d2911] shadow-xl">
    Открываем ставни лавки…
  </div>
</template>

<style scoped>
.panel-pending {
  opacity: 0;
}

.visitor-card-enter {
  animation:
    visitor-card-appear 0.3s ease-out,
    var(--visitor-feedback-animation, none);
}

@keyframes visitor-card-appear {
  from {
    opacity: 0;
    translate: 0 10px;
  }
}

.stamp-burst {
  animation: stamp-expand 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.scroll-reject {
  --visitor-feedback-animation: scroll-shudder 0.38s cubic-bezier(0.36, 0.07, 0.19, 0.97);
}

@keyframes scroll-shudder {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-6px);
  }
  45% {
    transform: translateX(5px);
  }
  70% {
    transform: translateX(-3px);
  }
  85% {
    transform: translateX(2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .visitor-card-enter,
  .stamp-burst {
    animation: none;
  }
}

@keyframes stamp-expand {
  0% {
    transform: scale(0.4);
    opacity: 0.95;
  }
  100% {
    transform: scale(2.8);
    opacity: 0;
  }
}

@media (max-height: 540px) {
  .parchment-scroll {
    padding: 8px 10px;
    border-width: 3px;
  }

  .speech-tail {
    top: 26px;
    width: 16px;
    height: 16px;
    left: -10px;
  }

  .scroll-dialogue {
    margin-top: 5px;
    font-size: 11px;
    line-height: 1.3;
  }

  .scroll-tags {
    display: none;
  }

  .scroll-offer-box {
    margin-top: 6px;
    padding: 5px 8px;
  }

  .scroll-actions {
    margin-top: 6px;
    gap: 6px;
  }

  .scroll-actions button {
    padding: 5px 8px;
    font-size: 11px;
  }

  .scroll-feedback {
    margin-top: 4px;
    height: 32px;
  }
}
</style>
