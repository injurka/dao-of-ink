<script setup lang="ts">
import type { InspectionSubmission } from '@dao-of-ink/domain'
import { meaningTags } from '@dao-of-ink/data'
import { finalGuest, getSpellFormulaById, MASTER_SEAL_BONUS_PERCENT, passTrials } from '@dao-of-ink/domain'
import KitPanelScroll from '~/01.kit/kit-panel-scroll/ui/kit-panel-scroll.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'
import DictionaryText from '~/05.widgets/dictionary-link/ui/dictionary-text.vue'
import PassExam from './pass-exam.vue'
import ShopAudioGuest from './shop-audio-guest.vue'
import ShopDaySummary from './shop-day-summary.vue'
import ShopGuestPause from './shop-guest-pause.vue'
import ShopHagglePanel from './shop-haggle-panel.vue'
import ShopInspection from './shop-inspection.vue'
import ShopMerchant from './shop-merchant.vue'
import ShopSpecialChallenge from './shop-special-challenge.vue'
import ShopStudyDialogue from './shop-study-dialogue.vue'
import ShopToneCheck from './shop-tone-check.vue'
import ShopVisitResult from './shop-visit-result.vue'

interface Props {
  isOverScales: boolean
}

defineProps<Props>()

const exam = useTemplateRef('exam')
const inventory = useInventoryStore()
const writing = useWritingStore()
const ui = useUiStore()
const amulets = useAmuletStore()
const onboarding = useOnboardingStore()
const shop = useShopStore()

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

const isGuestPanelReady = computed(() => onboarding.isChapterZero || shop.isGuestPanelReady)
const activeAudioChallenge = computed(() => shop.currentCustomerEntry?.audioChallenge ?? null)
const activeMemoryContext = computed(() => shop.currentCustomerEntry?.memoryContext ?? null)
const hideCounterPinyin = computed(() => Boolean(shop.pendingToneCheck
  || shop.activeHaggle?.kind === 'reading'
  || shop.activeHaggle?.kind === 'tone-contour'
  || activeAudioChallenge.value))
const canRemoveCounterTablet = computed(() => !shop.isBusy && !shop.pendingToneCheck && !shop.activeHaggle)
const requiredFormulaLabel = computed(() => {
  const id = shop.currentVisitor?.requiredFormulaId

  return id ? getSpellFormulaById(id)?.title ?? id : null
})

const workshop = computed(() => {
  const guest = shop.currentVisitor

  if (!guest || shop.hasCounterOffering || onboarding.isChapterZero || ui.isNavigationLocked || activeAudioChallenge.value || shop.currentCustomerEntry?.hasToneCheck)
    return null

  if (guest.requestKind === 'amulet') {
    if (!ui.isScreenAvailable('amulet'))
      return null

    const phrase = guest.studyLine?.target

    if (phrase && inventory.craftedAmulets.some(amulet => amulet.text === phrase))
      return null

    return { label: 'Собрать амулет', target: null }
  }

  if (!ui.isScreenAvailable('writing'))
    return null

  const target = guest.studyLine && guest.acceptedItemIds.length === 1 ? guest.acceptedItemIds[0] : undefined

  if (target && inventory.availableQuantity(target) > 0)
    return null

  return { label: 'К кисти', target: target && inventory.unlockedCharacters.includes(target) ? target : '' }
})

function prepareOrder() {
  if (!workshop.value || ui.isNavigationLocked)
    return

  const target = workshop.value.target

  if (target === null) {
    const formula = amulets.ownedFormulas.find(f => f.id === shop.currentVisitor?.requiredFormulaId)

    if (formula && !amulets.slots.some(Boolean) && !amulets.lastSealedAmulet)
      amulets.selectFormula(formula.id)

    ui.setScreen('amulet')
  }
  else {
    writing.isReviewOpen = false
    writing.setMode('free')

    if (target)
      ui.openWriting(target)
    else
      ui.setScreen('writing')
  }
}

function tagLabel(id: string): string {
  return tagLabels[id] ?? id
}
function handleClearScales() {
  if (!shop.hasCounterOffering || !canRemoveCounterTablet.value)
    return

  shop.clearCounter()
  playUiSound('remove')
}
async function handleDeliver() {
  if (shop.currentVisitor?.id === finalGuest && shop.counterAmulet?.text === shop.currentVisitor.studyLine?.target && (inventory.progression.passAnswers ?? 0) < passTrials.length) {
    exam.value?.open()

    return
  }

  const feedback = await shop.deliverOffer()

  if (!feedback)
    return

  playUiSound(feedback.kind === 'sale' ? 'coins' : 'remove')
}
async function handleToneCheckAnswer(pinyin: string) {
  const feedback = await shop.answerToneCheck(pinyin)

  if (!feedback)
    return

  playUiSound(feedback.kind === 'sale' ? 'coins' : 'remove')
}
async function handleStartHaggle() {
  playUiSound('select')
  await shop.startHaggle()
}
function handleHaggleAnswer(choiceId: string) {
  const resolution = shop.answerHaggle(choiceId)

  if (!resolution)
    return

  playUiSound(resolution.won ? 'place' : 'remove')
}
async function handleInspectionSubmit(submission: InspectionSubmission) {
  const feedback = await shop.submitInspection(submission)

  if (!feedback)
    return

  playUiSound(feedback.kind === 'sale' ? 'coins' : 'remove')
}
function handleDismiss() {
  shop.dismissVisitor()
  playUiSound('remove')
}
function disableLeavingPanel(element: Element) {
  element.setAttribute('inert', '')
}
</script>

<template>
  <div class="parchment-scroll-wrap relative flex max-h-full min-h-0 w-full flex-col">
    <PassExam v-if="shop.currentVisitor?.id === finalGuest" ref="exam" @deliver="handleDeliver" />
    <Transition
      name="counter-panel"
      mode="out-in"
      appear
      @before-leave="disableLeavingPanel"
    >
      <ShopVisitResult v-if="shop.visitResult" class="shop-npc-panel shop-interactive-panel" :result="shop.visitResult" />

      <ShopDaySummary v-else-if="shop.isDayComplete" />

      <!-- Wandering Monk visiting right at the same counter! -->
      <ShopMerchant
        v-else-if="shop.currentMerchant && isGuestPanelReady"
        :key="`merchant-${shop.visitorIndex}-${shop.currentMerchant.id}`"
        :is-over-barter="isOverScales"
        class="shop-npc-panel shop-interactive-panel"
      />

      <!-- Counterfeit Inspection Guest («Подделка и хитрые двойники») -->
      <ShopInspection
        v-else-if="shop.currentInspection && isGuestPanelReady"
        :key="`inspection-${shop.visitorIndex}-${shop.currentInspection.id}`"
        :inspection="shop.currentInspection"
        :disabled="shop.isBusy"
        class="shop-npc-panel"
        @submit="handleInspectionSubmit"
        @dismiss="handleDismiss"
      />

      <!-- Urgent Courier («Спешка vs. Качество») or Calligrapher Inspector («Экзамен каллиграфа») -->
      <ShopSpecialChallenge
        v-else-if="(shop.currentUrgentOrder || shop.currentExamVisitor) && isGuestPanelReady"
        :key="`challenge-${shop.visitorIndex}-${shop.currentUrgentOrder?.id ?? shop.currentExamVisitor?.id}`"
        :urgent-order="shop.currentUrgentOrder"
        :exam="shop.currentExamVisitor"
        :disabled="shop.isBusy"
        class="shop-npc-panel"
        @accept="shop.currentUrgentOrder ? shop.acceptUrgentOrder() : shop.acceptCalligraphyExam()"
        @dismiss="handleDismiss"
      />

      <!-- A knowledge check replaces the order instead of extending its scroll. -->
      <ShopToneCheck
        v-else-if="shop.currentVisitor && isGuestPanelReady && shop.pendingToneCheck"
        :key="`tone-${shop.visitorIndex}-${shop.pendingToneCheck.challenge.characterId}`"
        :challenge="shop.pendingToneCheck.challenge"
        :guest-name="shop.currentVisitor.name"
        :disabled="shop.isBusy"
        class="shop-npc-panel shop-interactive-panel parchment-scroll"
        @answer="handleToneCheckAnswer"
      />

      <ShopHagglePanel
        v-else-if="shop.currentVisitor && isGuestPanelReady && shop.activeHaggle"
        :key="`haggle-${shop.visitorIndex}-${shop.activeHaggle.characterId}`"
        :challenge="shop.activeHaggle"
        :guest-name="shop.currentVisitor.name"
        :disabled="shop.isBusy"
        class="shop-npc-panel shop-interactive-panel parchment-scroll"
        @answer="handleHaggleAnswer"
      />

      <!-- Carved Walnut & Cream Parchment Speech Scroll for Buyer -->
      <article
        v-else-if="shop.currentVisitor && isGuestPanelReady"
        :key="`customer-${shop.visitorIndex}-${shop.currentVisitor.id}`"
        data-coach="shop-customer"
        class="shop-npc-panel shop-interactive-panel parchment-scroll relative flex min-h-0 flex-col rounded-2xl border-[4px] bg-gradient-to-b from-[#f7ead0] via-[#f0deb8] to-[#e4ca9a] p-4 text-[#3a1f0c] shadow-[0_20px_48px_rgba(20,9,2,0.68),inset_0_2px_0_rgba(255,252,240,0.85)]"
        :class="shop.currentVisitor.kind === 'special'
          ? 'border-[#6d2618]'
          : shop.currentVisitor.campaign
            ? 'border-[#7c4d14] ring-2 ring-[#e5b34b]/45'
            : 'border-[#4d2911]'"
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
          class="order-seal pointer-events-none absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded border-2 border-[#4d2911] bg-[#b93324] text-xs font-bold text-[#fce8c0] shadow-md"
        >
          印
        </span>

        <!-- Header: Visitor Name, Role & Queue Badge -->
        <header class="relative z-10 flex shrink-0 items-start justify-between gap-2 border-b border-[#b78e58]/55 pb-2">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <h3 class="m-0 text-sm font-bold text-[#351a08] sm:text-base">
                {{ activeAudioChallenge ? activeAudioChallenge.guestName : shop.currentVisitor.name }}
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
              <span
                v-if="activeAudioChallenge"
                class="rounded border border-[#365a77]/60 bg-[#365a77] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#eef6ff]"
              >
                На слух
              </span>
              <span
                v-if="activeMemoryContext"
                class="rounded border border-[#8a5a1f]/65 bg-[#f3d997] px-1.5 py-0.5 text-[9px] font-bold text-[#5b3510]"
              >
                ★ {{ activeMemoryContext.loyaltyLabel }}
              </span>
              <span
                v-if="inventory.hasMasterSealToday"
                class="rounded border border-[#8c271b]/65 bg-[#b93324] px-1.5 py-0.5 text-[9px] font-bold text-[#fff2d6]"
              >
                印 Печать +{{ MASTER_SEAL_BONUS_PERCENT }}%
              </span>
            </div>
            <p class="m-0 text-[11px] font-medium text-[#754822]">
              {{ activeAudioChallenge ? activeAudioChallenge.guestRole : shop.currentVisitor.role }}
            </p>
          </div>
          <span v-if="!onboarding.isChapterZero" class="shrink-0 rounded-lg bg-[#643812]/10 px-2 py-1 text-[11px] font-semibold">
            {{ shop.remainingVisitorsCount > 1 ? 'Есть очередь' : 'Последний гость' }}
          </span>
        </header>

        <KitPanelScroll label="Заказ гостя" class="shop-order-scroll">
          <!-- Memory Ribbon for Returning Guest -->
          <p
            v-if="activeMemoryContext"
            class="relative z-10 m-0 mt-2 rounded-lg border border-[#c4923e]/65 bg-[#f7e7bf]/85 px-2.5 py-1.5 text-[11px] font-medium italic leading-snug text-[#5b3510]"
          >
            «{{ activeMemoryContext.followUpLine }}»
          </p>

          <!-- Audio-Only Guest («У меня в кармане только обрывок…») -->
          <ShopAudioGuest
            v-if="activeAudioChallenge"
            :challenge="activeAudioChallenge"
            :repeats-used="shop.audioRepeatsUsed"
            @repeat="shop.requestAudioRepeat()"
          />

          <!-- Dialogue Story -->
          <p v-else class="scroll-dialogue relative z-10 m-0 mt-2.5 text-xs font-medium leading-relaxed text-[#3a1f0c] sm:text-[13px]">
            <DictionaryText :text="`«${shop.currentVisitor.dialogue}»`" />
          </p>

          <ShopStudyDialogue v-if="shop.currentVisitor.studyLine && !activeAudioChallenge" :line="shop.currentVisitor.studyLine" />

          <!-- Semantic Hint Tags -->
          <div v-if="!activeAudioChallenge && (requiredFormulaLabel || shop.currentVisitor.phraseRequest || shop.currentVisitor.requiredMeaningTags.length)" class="scroll-tags relative z-10 mt-2 flex flex-wrap gap-1">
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
        </KitPanelScroll>
        <!-- Offering Slot + Reward Section (recessed parchment box) -->
        <div class="scroll-offer-box shrink-0 relative z-10 mt-3 rounded-xl border border-[#bd965e]/75 bg-[#ead6ad]/65 p-2.5">
          <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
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
              <button
                v-if="shop.counterAmulet"
                type="button"
                class="group flex max-w-full min-w-0 items-center gap-2.5 text-left"
                :disabled="shop.isBusy"
                aria-label="Нажмите, чтобы убрать амулет"
                @click="handleClearScales"
              >
                <span class="flex min-h-12 min-w-12 items-center justify-center break-all rounded-md border-2 border-[#8c271b] bg-gradient-to-b from-[#fff5dc] to-[#ead09c] px-2 text-lg font-bold tracking-wider text-[#3a1608] shadow-sm" lang="zh-Hans">
                  {{ shop.counterAmulet.text }}
                </span>
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-bold text-[#351a08]">
                      {{ shop.counterAmulet.formulaTitle }}
                    </span>
                    <span v-if="shop.counterAmulet.withoutStencil" class="rounded bg-[#b93324] px-1 py-0.25 font-mono text-[9px] font-bold text-[#fff2d6]">
                      ×2
                    </span>
                  </div>
                  <div class="text-[11px] font-medium text-[#774820]">
                    {{ formatPinyin(shop.counterAmulet.pinyin) }}
                  </div>
                  <div class="text-[10px] text-[#9b3d2c] group-hover:underline">
                    Убрать с прилавка
                  </div>
                </div>
              </button>

              <div v-else-if="shop.counterTablet" class="flex flex-wrap items-center justify-center gap-2.5 text-[#774820]">
                <button
                  type="button"
                  class="group flex items-center gap-2.5 text-left disabled:cursor-default"
                  :disabled="!canRemoveCounterTablet"
                  @click="handleClearScales"
                >
                  <span class="flex h-12 w-10 shrink-0 items-center justify-center rounded-md border-2 border-[#7b4a22] bg-gradient-to-b from-[#fff7e2] to-[#ecd5a4] text-2xl font-bold text-[#2b1507] shadow-sm" lang="zh-Hans">
                    {{ shop.counterTablet.char }}
                  </span>
                  <span class="min-w-0">
                    <span v-if="!hideCounterPinyin" class="block text-xs font-medium" lang="zh-Latn-pinyin">{{ formatPinyin(shop.counterTablet.pinyin) }}</span>
                    <span v-else class="block text-xs font-medium italic text-[#8c4a1d]">Чтение скрыто</span>
                    <span v-if="canRemoveCounterTablet" class="block text-[10px] text-[#9b3d2c] group-hover:underline">Убрать с прилавка</span>
                    <span v-else class="block text-[10px] text-[#7c5328]">Идёт проверка…</span>
                  </span>
                </button>
                <DictionaryLink v-if="!hideCounterPinyin && !shop.isCounterCheckActive" :character-id="shop.counterTablet.id" />
              </div>

              <div v-else class="flex items-center gap-2 text-center text-[#784b24]">
                <span class="i-mdi-card-plus-outline text-xl text-[#9a622a]" aria-hidden="true" />
                <div class="text-left">
                  <div class="text-[11px] font-bold">
                    {{ isOverScales
                      ? 'Отпустите предмет'
                      : shop.currentVisitor.requestKind === 'amulet'
                        ? 'Положите амулет'
                        : 'Положите талисман' }}
                  </div>
                  <button
                    v-if="workshop"
                    type="button"
                    class="mt-1 rounded-lg bg-[#633715] px-3 py-1.5 text-[11px] font-semibold text-amber-50"
                    @click="prepareOrder"
                  >
                    {{ workshop.label }} →
                  </button>
                  <div v-else class="text-[10px] opacity-80">
                    Перетащите с полки или нажмите на предмет
                  </div>
                </div>
              </div>
            </div>

            <!-- Reward Badges + VIP Stamp -->
            <div class="relative flex flex-col items-end gap-1">
              <div class="flex flex-col items-end gap-1" data-shop-reward aria-live="polite">
                <span class="text-[10px] font-medium text-[#734218]">{{ shop.quotedReward ? 'Итого' : 'Базовая награда' }}</span>
                <div class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2.5 py-1 font-mono text-xs font-bold text-[#5a310e]">
                  <span class="i-mdi-circle-multiple text-sm text-[#c27b19]" aria-hidden="true" />
                  <span>{{ shop.quotedReward?.copper ?? shop.currentVisitor.reward.copper }}</span>
                </div>
                <div class="inline-flex items-center gap-1 rounded-lg border border-[#b78e58]/70 bg-[#f8ebd0] px-2.5 py-1 font-mono text-xs font-bold text-[#35536b]">
                  <span class="i-mdi-yin-yang text-sm text-[#35536b]" aria-hidden="true" />
                  <span>+{{ shop.quotedReward?.reputation ?? shop.currentVisitor.reward.reputation }} Дао</span>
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

          <!-- Integrated Knowledge Haggle Bar («Торг за знание») -->
          <button
            v-if="shop.canStartHaggle"
            type="button"
            class="scroll-haggle-trigger group mt-2 flex w-full items-center justify-between gap-2.5 rounded-lg border border-[#a87528]/75 bg-gradient-to-r from-[#f9eccb] via-[#f6e3b0] to-[#f1d58c] px-2.5 py-1.5 text-left shadow-[inset_0_1px_0_rgba(255,252,240,0.85)] transition hover:border-[#8c5418] hover:brightness-[1.03] active:scale-[0.99]"
            @click="handleStartHaggle"
          >
            <span class="flex min-w-0 items-center gap-2">
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#9a621a]/50 bg-[#e6c373]/70 text-[#6e3f0b]">
                <span class="i-mdi-scale-balance text-sm" aria-hidden="true" />
              </span>
              <span class="min-w-0">
                <span class="block text-[11px] font-extrabold leading-tight text-[#432308]">
                  Торг за знание
                </span>
                <span class="scroll-haggle-hint block text-[10px] font-medium leading-tight text-[#78491b]">
                  Вопрос по знаку · верный ответ +1 Дао, промах −15%
                </span>
              </span>
            </span>
            <span class="inline-flex shrink-0 items-center gap-0.5 rounded-md border border-[#8c5418]/45 bg-[#fff7dc]/90 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#6b3c0e] transition-transform group-hover:translate-x-0.5">
              <span>+25%</span>
              <span class="i-mdi-chevron-right text-xs" aria-hidden="true" />
            </span>
          </button>

          <!-- Integrated Haggle Result Banner -->
          <div
            v-else-if="shop.haggleResult && !shop.pendingToneCheck && !shop.activeHaggle"
            class="mt-2 flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]"
            :class="shop.haggleResult.won
              ? 'border-[#2f7d4f]/55 bg-[#e6f5ea]/90 text-[#194d2f]'
              : 'border-[#a34c3c]/55 bg-[#f7dfd6]/90 text-[#7d2412]'"
          >
            <span
              class="shrink-0 text-sm"
              :class="shop.haggleResult.won ? 'i-mdi-check-circle text-[#257a49]' : 'i-mdi-close-circle text-[#b93324]'"
              aria-hidden="true"
            />
            <p class="m-0 min-w-0 flex-1 leading-snug">
              <strong class="font-extrabold">{{ shop.haggleResult.bonusLabel }}</strong>
              <span class="opacity-90"> — «{{ shop.haggleResult.dialogue }}»</span>
            </p>
          </div>
        </div>

        <!-- Tactile Carved Buttons (Image 2 exact contrast: dark walnut Reject + bright golden Accept!) -->
        <div
          class="scroll-actions relative z-10 mt-3 grid shrink-0 gap-2.5"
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
            <span>{{ shop.counterAmulet || (!shop.counterTablet && shop.currentVisitor.requestKind === 'amulet') ? 'Передать амулет' : 'Передать знак' }}</span>
          </button>
        </div>
      </article>

      <ShopGuestPause v-else-if="shop.isAwaitingNextGuest" class="shop-npc-panel" />

      <div
        v-else-if="!shop.currentVisitor && !shop.currentMerchant && !shop.currentInspection && !shop.currentUrgentOrder && !shop.currentExamVisitor"
        class="rounded-2xl border-[3px] border-[#4d2911] bg-[#f4e6c8]/95 px-6 py-4 text-xs font-semibold text-[#4d2911] shadow-xl"
      >
        Открываем ставни лавки…
      </div>
    </Transition>
  </div>
</template>

<style scoped>
[data-coach='shop-customer']::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: url('~/01.kit/kit-scene-background/assets/rice-paper.svg') repeat;
  mix-blend-mode: multiply;
  opacity: 0.18;
  box-shadow: inset 0 0 22px #93441955;
}
.order-seal {
  box-shadow:
    0 3px 6px #4e0e0255,
    inset 0 0 0 1px #ffdc8a8c;
  rotate: -6deg;
}
@media (prefers-reduced-motion: no-preference) {
  .order-seal {
    animation: stamp-order 470ms cubic-bezier(0.22, 0.7, 0.33, 1) both;
  }
}
@keyframes stamp-order {
  0%,
  28% {
    opacity: 0;
    transform: scale(1.7);
  }
  60% {
    opacity: 1;
    transform: scale(0.89);
  }
  82% {
    transform: scale(1.05);
  }
  100% {
    transform: scale(1);
  }
}

/* The stage owns the available height; the panel body owns its overflow. */
.parchment-scroll-wrap > :deep(.shop-interactive-panel) {
  flex: 0 1 auto;
  min-height: 0;
  max-height: 100%;
  overflow-wrap: anywhere;
}

/* Other encounters already have their own layout. Let their entire card
   scroll when it is too tall, without losing the decorative seal or tail. */
.parchment-scroll-wrap:has(> :not(.shop-interactive-panel)) {
  overflow: hidden auto;
  overscroll-behavior: contain;
  touch-action: pan-y pinch-zoom;
  scrollbar-width: thin;
  scrollbar-color: #9a6b3e transparent;
  padding-block: 0.875rem 0.25rem;
  padding-inline: 0.875rem;
  margin-inline: -0.875rem;
  width: calc(100% + 1.75rem);
}

.parchment-scroll-wrap:has(> :not(.shop-interactive-panel)) > :deep(*) {
  flex-shrink: 0;
}

.counter-panel-enter-active {
  transition:
    opacity 260ms ease-out,
    transform 260ms ease-out;
}

.counter-panel-leave-active {
  transition:
    opacity 180ms ease-in,
    transform 180ms ease-in;
}

@media (prefers-reduced-motion: no-preference) {
  .counter-panel-enter-from,
  .counter-panel-leave-to {
    opacity: 0;
    transform: translateY(8px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .counter-panel-enter-active,
  .counter-panel-leave-active {
    transition: none;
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

  .scroll-offer-box {
    margin-top: 6px;
    padding: 5px 8px;
  }

  .scroll-haggle-trigger {
    margin-top: 5px;
    padding: 4px 8px;
  }

  .scroll-actions {
    margin-top: 6px;
    gap: 6px;
  }

  [data-shop-scales] {
    min-height: 48px;
    padding: 3px 6px;
  }

  .scroll-actions button {
    min-height: 34px;
    padding: 5px 8px;
    font-size: 11px;
  }
}
</style>
