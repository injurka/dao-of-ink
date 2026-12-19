<script setup lang="ts">
import { isSrsMastered, MASTER_SEAL_BONUS_PERCENT } from '@dao-of-ink/domain'
import { onClickOutside, useEventListener, useResizeObserver } from '@vueuse/core'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import { useDayCycle } from '~/05.widgets/day-cycle/lib/use-day-cycle'

const isLegendOpen = defineModel<boolean>('legendOpen', { required: true })

const uiStore = useUiStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const shop = useShopStore()
const writing = useWritingStore()
const { summary: dayCycle } = useDayCycle()
const hudRef = useTemplateRef<HTMLElement>('hudRef')
const pillRef = useTemplateRef<HTMLElement>('pillRef')

const isCoinsPulsing = ref(false)
const isInkPulsing = ref(false)
const coinsPulseDelay = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const coinsPulseTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const inkPulseTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)

/** Пока день не закрыт — янтарный, когда все дела сделаны — багряный. */
const dayToneClass = computed(() => dayCycle.value.allDone
  ? 'border-rose-300/40 bg-rose-500/18 text-rose-100 hover:bg-rose-500/26'
  : 'border-amber-200/25 bg-white/5 text-[#fce9c4] hover:bg-white/10')
const mastered = computed(() => inventory.unlockedCharacters.filter(id => isSrsMastered(inventory.srsProgress[id])).length)
const accuracy = computed(() => {
  const { attempts, correct } = inventory.studyHistory

  return attempts ? Math.round(correct * 100 / attempts) : null
})
const nextScreen = computed(() => {
  if (shop.visitResult || (dayCycle.value.recommendedScreen === 'writing' && writing.isSrsExhausted))
    return 'shop'

  return dayCycle.value.recommendedScreen
})
const goal = computed(() => {
  if (shop.visitResult)
    return 'Завершите разговор с гостем'

  if (nextScreen.value === 'writing')
    return 'Напишите знак по памяти'

  if (nextScreen.value === 'scroll')
    return 'Соберите знак на свитке'

  if (shop.isDayComplete)
    return 'Подведите итоги смены в лавке'

  return 'Выполните заказ у прилавка'
})

watch(isLegendOpen, (open, wasOpen) => {
  if (wasOpen && !open && onboarding.chapterZeroStep === 'resources')
    void onboarding.markHintSeen('ch0-resources')
}, { flush: 'sync' })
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
watch(() => inventory.ink, (next, prev) => {
  if (!inventory.isLoaded || next === prev)
    return

  clearTimeout(inkPulseTimer.value)
  isInkPulsing.value = true
  inkPulseTimer.value = setTimeout(() => {
    isInkPulsing.value = false
  }, 420)
})

function handlePhaseClick() {
  isLegendOpen.value = false

  const target = nextScreen.value

  if (uiStore.isNavigationLocked || !uiStore.isScreenAvailable(target))
    return

  if (!onboarding.isChapterZero && target === 'writing') {
    writing.isReviewOpen = false
    writing.setMode('srs')
  }

  playUiSound('select')
  uiStore.setScreen(target)
}
function toggleLegend() {
  const open = !isLegendOpen.value
  isLegendOpen.value = open
  playUiSound('select')
}
function syncHudSafeTop() {
  const hud = hudRef.value
  const pill = pillRef.value
  const container = hud?.closest<HTMLElement>('.game-container')

  if (!hud || !pill || !container)
    return

  const gap = window.innerHeight <= 540 ? 6 : 8
  const safeTop = Math.ceil(hud.offsetTop + pill.offsetHeight + gap)
  container.style.setProperty('--hud-safe-top', `${safeTop}px`)
}

onClickOutside(hudRef, () => {
  isLegendOpen.value = false
})
useResizeObserver(pillRef, syncHudSafeTop)
useEventListener(window, 'resize', syncHudSafeTop)
useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isLegendOpen.value)
    isLegendOpen.value = false
})

onMounted(() => {
  void nextTick(syncHudSafeTop)
})
onBeforeUnmount(() => {
  clearTimeout(coinsPulseDelay.value)
  clearTimeout(coinsPulseTimer.value)
  clearTimeout(inkPulseTimer.value)
})
</script>

<template>
  <div v-if="isLegendOpen" class="fixed inset-0 z-[55] bg-black/65" aria-hidden="true" />
  <aside
    ref="hudRef"
    aria-label="Ресурсы и прогресс"
    class="global-resource-hud pointer-events-auto absolute left-3 top-3"
    :class="isLegendOpen ? 'z-[60]' : 'z-30'"
  >
    <div
      ref="pillRef"
      class="resource-hud-pill flex items-center gap-2 rounded-xl border-2 border-[#5c3417] bg-[#2a170b]/92 px-2.5 py-1.5 text-xs font-semibold text-[#fce9c4] shadow-lg backdrop-blur-sm"
    >
      <button
        type="button"
        data-coach="hud-day"
        class="inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] font-semibold transition-colors"
        :class="dayToneClass"
        :aria-label="`${dayCycle.label} — ${dayCycle.hint}`"
        :aria-expanded="!onboarding.isChapterZero && isLegendOpen"
        @click="onboarding.isChapterZero ? handlePhaseClick() : toggleLegend()"
      >
        <span :class="dayCycle.icon" class="text-sm" aria-hidden="true" />
        <span class="font-mono">{{ dayCycle.label }}</span>
      </button>

      <template v-if="onboarding.showInk || onboarding.showShopResources">
        <span class="text-[#784b26]">|</span>
        <button
          type="button"
          data-coach="hud-resources"
          class="inline-flex items-center gap-2 rounded-lg px-0.5 py-0.5 transition-colors hover:bg-white/6"
          :disabled="!onboarding.showShopResources"
          :aria-expanded="isLegendOpen"
          aria-label="Ресурсы и прогресс"
          @click="toggleLegend"
        >
          <span
            v-if="onboarding.showShopResources"
            data-shop-coins
            class="inline-flex items-center gap-1 rounded-md px-0.5 font-mono text-[#ffd56b] transition-transform"
            :class="{ 'hud-coins-pulse': isCoinsPulsing }"
          >
            <span class="i-mdi-circle-multiple text-sm" aria-hidden="true" />
            {{ inventory.coins }}
          </span>
          <span
            v-if="onboarding.showInk"
            class="inline-flex items-center gap-1 rounded-md px-0.5 font-mono text-[#e8d2ad] transition-transform"
            :class="{ 'hud-ink-pulse': isInkPulsing }"
          >
            <span class="i-mdi-water-outline text-sm text-amber-300" aria-hidden="true" />
            {{ onboarding.isWritingFreeInk ? '∞' : inventory.ink }}
          </span>
          <span v-if="onboarding.showShopResources" class="inline-flex items-center gap-1 font-mono text-sky-300">
            <span class="i-mdi-yin-yang text-sm" aria-hidden="true" />
            {{ inventory.reputation }}
          </span>
        </button>
      </template>

      <span
        v-if="inventory.hasMasterSealToday"
        class="inline-flex items-center gap-1 rounded-md border border-red-300/60 bg-[#b93324] px-1.5 py-0.5 text-[10px] font-extrabold text-[#fff2d6] shadow-sm"
        :title="`Красная Печать Мастера активна сегодня: +${MASTER_SEAL_BONUS_PERCENT}% меди за все сделки и амулеты`"
      >
        <span aria-hidden="true">印</span>
        <span>+{{ MASTER_SEAL_BONUS_PERCENT }}%</span>
      </span>
    </div>

    <!-- Compact Resource & Phase Legend Popover -->
    <Transition
      enter-active-class="transition-all duration-150 ease-out"
      enter-from-class="opacity-0 -translate-y-1"
      leave-active-class="transition-all duration-120 ease-in"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <div
        v-if="isLegendOpen"
        role="dialog"
        aria-label="Обозначения верхней панели"
        class="absolute left-0 top-full mt-2 max-h-[calc(100dvh-var(--hud-safe-top)-0.75rem)] w-[min(19.5rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-amber-300/35 bg-[#1c130b]/96 p-3 text-xs text-stone-200 shadow-[0_18px_40px_rgba(0,0,0,0.7)] backdrop-blur-md"
      >
        <div class="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
          <span class="font-semibold text-amber-200">Ресурсы и прогресс</span>
          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded text-stone-400 hover:bg-white/10 hover:text-amber-100"
            aria-label="Закрыть справку"
            @click="isLegendOpen = false"
          >
            <span class="i-mdi-close text-xs" aria-hidden="true" />
          </button>
        </div>

        <section v-if="!onboarding.isChapterZero" class="my-2 rounded-lg bg-amber-100/5 p-2.5">
          <h3 class="m-0 text-[11px] font-semibold uppercase tracking-wide text-amber-200">
            Цель дня
          </h3>
          <p class="my-1.5 text-sm text-amber-50">
            {{ goal }}
          </p>
          <button
            type="button"
            class="mb-2 min-h-9 w-full rounded-md bg-amber-200 font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
            :disabled="uiStore.isNavigationLocked"
            @click="handlePhaseClick"
          >
            {{ uiStore.isNavigationLocked ? 'Сначала завершите испытание' : 'Продолжить' }}
          </button>
          <p class="my-1">
            Открыто знаков · {{ inventory.unlockedCharacters.length }} · Освоено · {{ mastered }}
          </p>
          <p v-if="accuracy !== null" class="my-1">
            Точность · {{ accuracy }}% ({{ inventory.studyHistory.correct }} из {{ inventory.studyHistory.attempts }})
          </p>
          <p v-else class="my-1 text-stone-300">
            Точность появится после первой проверки памяти или карточки.
          </p>
          <p class="m-0 text-stone-300">
            Ошибки для разбора · {{ inventory.studyHistory.mistakes.length }}
          </p>
        </section>

        <dl class="m-0 mt-2 space-y-2 text-[11px] leading-snug">
          <div v-if="onboarding.isChapterZero" class="flex items-start gap-2">
            <span :class="dayCycle.icon" class="mt-0.5 shrink-0 text-sm text-amber-200" aria-hidden="true" />
            <div>
              <dt class="font-semibold text-amber-100">
                {{ dayCycle.label }}
              </dt>
              <dd class="m-0 text-stone-300">
                {{ dayCycle.hint }}. Нажмите на день, чтобы перейти к делу.
              </dd>
            </div>
          </div>

          <div v-if="onboarding.showShopResources" class="flex items-start gap-2">
            <span class="i-mdi-circle-multiple mt-0.5 shrink-0 text-sm text-[#ffd56b]" aria-hidden="true" />
            <div>
              <dt class="font-semibold text-[#ffd56b]">
                Медь ({{ inventory.coins }})
              </dt>
              <dd class="m-0 text-stone-300">
                Плата за выполненные заказы. За медь можно купить уроки и припасы.
              </dd>
            </div>
          </div>

          <div v-if="onboarding.showInk" class="flex items-start gap-2">
            <span class="i-mdi-water-outline mt-0.5 shrink-0 text-sm text-amber-300" aria-hidden="true" />
            <div>
              <dt class="font-semibold text-[#e8d2ad]">
                Тушь ({{ inventory.ink }})
              </dt>
              <dd class="m-0 text-stone-300">
                Тратится на письмо кистью. Пополняется за верные ответы на карточках значений и покупками в Лавке.
              </dd>
            </div>
          </div>

          <div v-if="onboarding.showShopResources" class="flex items-start gap-2">
            <span class="i-mdi-yin-yang mt-0.5 shrink-0 text-sm text-sky-300" aria-hidden="true" />
            <div>
              <dt class="font-semibold text-sky-300">
                Дао ({{ inventory.reputation }}) · {{ shop.rank.title }}
              </dt>
              <dd class="m-0 text-stone-300">
                Репутация лавки открывает новых гостей, заказы и товары монаха.
              </dd>
            </div>
          </div>
        </dl>
      </div>
    </Transition>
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

.hud-ink-pulse {
  animation: ink-pop 0.42s cubic-bezier(0.22, 1, 0.36, 1);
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

@keyframes ink-pop {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.18);
  }
  100% {
    transform: scale(1);
  }
}

@media (max-height: 540px) {
  .global-resource-hud {
    top: max(6px, env(safe-area-inset-top, 0px));
    left: max(8px, env(safe-area-inset-left, 0px));
  }

  .resource-hud-pill {
    padding: 2px 7px;
    font-size: 10px;
    gap: 5px;
  }

  .resource-hud-pill button {
    padding-top: 1px;
    padding-bottom: 1px;
    font-size: 10px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hud-coins-pulse,
  .hud-ink-pulse {
    animation: none;
  }
}
</style>
