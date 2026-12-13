<script setup lang="ts">
import type { CoachPlacement } from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
import { MEANING_REVIEW_RULES } from '@dao-of-ink/domain'
import KitCoachMark from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

interface Props {
  isResourceLegendOpen: boolean
}

interface CoachConfig {
  id?: string
  selectors: readonly string[]
  title: string
  text: string
  placement: CoachPlacement
  actionLabel?: string
  dismissLabel?: string
  spotlight?: boolean
}

const props = defineProps<Props>()

const ui = useUiStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const writing = useWritingStore()
const shop = useShopStore()

const activeCoach = computed<CoachConfig | null>(() => {
  if (!inventory.isLoaded || props.isResourceLegendOpen)
    return null

  const step = onboarding.step
  const screen = ui.currentScreen

  if (step === 'write') {
    if (screen !== 'writing') {
      return {
        selectors: ['[data-coach="go-to-writing"]', '[data-coach="nav-writing"]'],
        title: 'Пора взять кисть',
        text: 'Перейдите в «Каллиграфию» и пропишите первый знак 水.',
        placement: 'top',
      }
    }

    if (writing.freeTargetId !== 'R-shui') {
      return {
        selectors: ['[data-compendium-char="水"]', '[data-coach="writing-compendium-toggle"]'],
        title: 'Выберите 水',
        text: 'Выберите карточку воды в «Прописях», чтобы открыть трафарет.',
        placement: 'left',
      }
    }

    if (writing.draftStrokeCount >= 4) {
      return {
        selectors: ['[data-coach="writing-submit"]'],
        title: 'Завершите знак',
        text: 'Нажмите «Создать», чтобы проверить начертание.',
        placement: 'top',
      }
    }

    return {
      selectors: ['[data-coach="writing-canvas"]'],
      title: 'Напишите 水 по трафарету',
      text: 'Обведите четыре черты. Первая пропись бесплатна.',
      placement: 'left',
    }
  }

  if (step === 'sell') {
    if (inventory.quantity('R-shui') === 0) {
      return {
        selectors: screen === 'writing'
          ? ['[data-compendium-char="水"]', '[data-coach="writing-compendium-toggle"]']
          : ['[data-coach="nav-writing"]'],
        title: 'Подготовьте табличку 水',
        text: 'Пропишите 水 в Каллиграфии, чтобы пополнить полку.',
        placement: 'top',
      }
    }

    if (screen !== 'shop') {
      return {
        selectors: ['[data-coach="go-to-shop"]', '[data-coach="nav-shop"]'],
        title: 'Открылась лавка',
        text: 'Перейдите в «Лавку» и передайте гостю табличку 水.',
        placement: 'top',
      }
    }

    if (!shop.currentVisitor || shop.isBusy)
      return null

    if (shop.counterTabletId === 'R-shui') {
      return {
        selectors: ['[data-coach="shop-deliver"]'],
        title: 'Первая продажа',
        text: 'Нажмите «Передать знак», чтобы получить оплату.',
        placement: 'top',
      }
    }

    return {
      selectors: ['[data-coach="shop-tablet-shui"]', '[data-coach="shop-shelf-toggle"]'],
      title: 'Положите 水 на прилавок',
      text: 'На полке «Предметы» нажмите на табличку 水 или перетащите её в свиток гостя.',
      placement: 'bottom',
    }
  }

  if (onboarding.isFirstDawnPending) {
    return {
      selectors: screen === 'shop'
        ? ['[data-coach="shop-next-day"]', '[data-coach="shop-counter-tab"]:not([aria-selected="true"])']
        : ['[data-coach="nav-shop"]'],
      title: 'Откройте день 2',
      text: 'На рассвете в Каллиграфии откроются письмо по памяти и повторение за тушь.',
      placement: 'top',
    }
  }

  if (screen === 'writing' && writing.isReviewOpen) {
    if (inventory.dueMeaningReviewIds.length > 0 || inventory.meaningReviewsToday === 0)
      return null

    return {
      selectors: ['[data-coach="writing-review-continue"]'],
      title: 'Следующий шаг',
      text: writing.reviewContinuation.text,
      placement: 'top',
    }
  }

  if (onboarding.isFirstRecallPending) {
    if (screen !== 'writing' || writing.mode !== 'srs') {
      return {
        selectors: [screen === 'writing' ? '[data-coach="writing-mode-memory"]' : '[data-coach="nav-writing"]'],
        title: 'Первый знак по памяти',
        text: 'В «Каллиграфии → Память» попробуйте вспомнить знак по значению и пиньиню.',
        placement: 'top',
      }
    }

    if (writing.isRecognizing)
      return null

    if (writing.isSrsRetry) {
      return {
        selectors: ['[data-coach="writing-next"]'],
        title: 'Вспомните форму знака',
        text: 'Посмотрите на трафарет, затем нажмите «Снова по памяти».',
        placement: 'top',
      }
    }

    if (!writing.canAffordInk && inventory.dueMeaningReviewIds.length > 0) {
      return {
        selectors: ['[data-coach="writing-mode-review"]'],
        title: 'Пополните тушь',
        text: `Верный ответ даёт до ${MEANING_REVIEW_RULES.inkPerCorrectAnswer} туши. Затем вернитесь к письму по памяти.`,
        placement: 'bottom',
      }
    }

    if (writing.draftStrokeCount >= 4) {
      return {
        selectors: ['[data-coach="writing-submit"]'],
        title: 'Проверьте знак',
        text: 'Нажмите «Запечатлеть». За удачную попытку получите таблички и Дао.',
        placement: 'top',
      }
    }

    return {
      selectors: ['[data-coach="writing-canvas"]'],
      title: 'Напишите знак по памяти',
      text: 'Значение и пиньинь указаны рядом с листом. Вспомните и напишите все четыре черты.',
      placement: 'left',
    }
  }

  if (onboarding.isMemoryWritingUnlocked && inventory.dueMeaningReviewIds.length > 0 && !onboarding.hasSeenHint('writing-review')) {
    return {
      id: 'writing-review',
      selectors: [screen === 'writing' ? '[data-coach="writing-mode-review"]' : '[data-coach="nav-writing"]'],
      title: 'Тушь за повторение',
      text: `Откройте «Каллиграфия → Повторение». Верный ответ в дневной подборке даёт до ${MEANING_REVIEW_RULES.inkPerCorrectAnswer} туши.`,
      placement: 'top',
      dismissLabel: 'Позже',
    }
  }

  if (onboarding.isAmuletUnlocked && screen !== 'amulet' && !onboarding.hasSeenHint('amulet-unlocked')) {
    return {
      id: 'amulet-unlocked',
      selectors: ['[data-coach="nav-amulet"]'],
      title: 'Открыта мастерская амулетов',
      text: 'У вас появилась первая грамматическая формула! Теперь можно составлять запечатанные фразы-амулеты для знатных гостей.',
      placement: 'top',
      actionLabel: 'В «Амулеты» →',
      dismissLabel: 'Позже',
    }
  }

  if (screen === 'book' && !onboarding.hasSeenHint('day2-book')) {
    return {
      id: 'day2-book',
      selectors: ['[data-coach="book-toolbar"]'],
      title: 'Книга Дао и базовые ключи',
      text: 'В «Словаре» можно бесплатно открыть ключи уровня 0 — из них в «Свитках» строятся новые составные иероглифы.',
      placement: 'bottom',
      dismissLabel: 'Понятно',
    }
  }

  return null
})

function handleDismiss() {
  const id = activeCoach.value?.id

  if (!id)
    return

  playUiSound('select')
  void onboarding.markHintSeen(id)
}

function handleAction() {
  const id = activeCoach.value?.id

  if (!id)
    return

  playUiSound('select')
  void onboarding.markHintSeen(id)

  if (id === 'amulet-unlocked')
    ui.setScreen('amulet')
}
</script>

<template>
  <KitCoachMark
    v-if="activeCoach"
    :selectors="activeCoach.selectors"
    :title="activeCoach.title"
    :text="activeCoach.text"
    :placement="activeCoach.placement"
    :action-label="activeCoach.actionLabel"
    :dismiss-label="activeCoach.dismissLabel"
    :spotlight="activeCoach.spotlight"
    @dismiss="handleDismiss"
    @action="handleAction"
  />
</template>
