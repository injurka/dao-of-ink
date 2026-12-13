<script setup lang="ts">
import type { CoachPlacement } from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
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

    if (!writing.freeTargetId && !writing.hasDraftStrokes) {
      return {
        selectors: ['[data-compendium-char="水"]'],
        title: 'Выберите 水',
        text: 'Кликните по карточке воды — на листе появится её трафарет.',
        placement: 'left',
      }
    }

    if (writing.hasDraftStrokes) {
      return {
        selectors: ['[data-coach="writing-submit"]'],
        title: 'Завершите знак',
        text: 'Нажмите «Создать», чтобы проверить начертание, или сотрите и попробуйте снова.',
        placement: 'top',
      }
    }

    return {
      selectors: ['[data-coach="writing-canvas"]'],
      title: 'Напишите 水 по трафарету',
      text: 'Повторите черты 水 кистью. В первый день тушь не расходуется.',
      placement: 'left',
    }
  }

  if (step === 'sell') {
    if (screen !== 'shop') {
      return {
        selectors: ['[data-coach="go-to-shop"]', '[data-coach="nav-shop"]'],
        title: 'Открылась лавка',
        text: 'К прилавку подошёл первый гость. Перейдите в «Лавку», чтобы продать один 水.',
        placement: 'top',
      }
    }

    if (shop.counterTabletId === 'R-shui') {
      return {
        selectors: ['[data-coach="shop-deliver"]'],
        title: 'Первая продажа',
        text: 'Нажмите «Передать знак» — второй экземпляр 水 останется на полке.',
        placement: 'top',
      }
    }

    return {
      selectors: ['[data-coach="shop-tablet-shui"]', '[data-coach="shop-shelf-toggle"]'],
      title: 'Положите 水 на прилавок',
      text: 'Кликните по табличке 水 или перетащите её в свиток покупателя.',
      placement: 'bottom',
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

  if (onboarding.isMemoryWritingUnlocked && screen === 'writing' && writing.dueCharacterIds.length > 0 && !onboarding.hasSeenHint('writing-memory')) {
    return {
      id: 'writing-memory',
      selectors: ['[data-coach="writing-mode-memory"]'],
      title: 'Письмо по памяти',
      text: 'Число на кнопке — сколько знаков ждут повторения. Вспомните иероглиф без трафарета по смыслу и пиньиню: получите ×3 таблички и +2 Дао за меньше туши.',
      placement: 'right',
      dismissLabel: 'Понятно',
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
