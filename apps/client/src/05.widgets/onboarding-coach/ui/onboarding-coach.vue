<script setup lang="ts">
import type { CoachPlacement } from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
import { WRITING_ECONOMY } from '@dao-of-ink/domain'
import KitCoachMark from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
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
const research = useResearchStore()
const writing = useWritingStore()
const shop = useShopStore()

const activeCoach = computed<CoachConfig | null>(() => {
  if (!inventory.isLoaded || props.isResourceLegendOpen)
    return null

  const step = onboarding.step
  const screen = ui.currentScreen

  if (step === 'scroll') {
    if (screen !== 'scroll') {
      return {
        selectors: ['[data-coach="nav-scroll"]'],
        title: 'Свиток первого дня',
        text: 'Откройте раздел «Свитки», чтобы постичь знак 林 (Лес).',
        placement: 'top',
      }
    }

    if (research.isLoading)
      return null

    if (research.activeScroll?.id !== 'scroll-lin') {
      return {
        selectors: [
          '[data-coach="scrolls-tab"][aria-selected="false"]',
          '[data-coach="mystery-scrolls"][aria-pressed="false"]',
          '[data-coach="unroll-forest"]',
          '[data-coach="scroll-panel-toggle"]',
        ],
        title: 'Раскройте свиток «Лес» (林)',
        text: 'В панели «Знаки и свитки» откройте «Свитки» → «Именные свитки» и нажмите «Развернуть» у свитка Леса.',
        placement: 'left',
      }
    }

    const hasPlacedTablet = research.activeGrid.some(node => node.type === 'empty' && Boolean(node.character))

    if (!hasPlacedTablet) {
      return {
        selectors: ['[data-coach="scroll-tablet-bn"]', '[data-coach="symbols-tab"][aria-selected="false"]', '[data-coach="scroll-panel-toggle"]'],
        title: 'Соедините знаки на столе',
        text: 'Соедините верхнее и нижнее 木 с центром 林: чередуйте 木 и 本 в пустых гексах.',
        placement: 'left',
      }
    }

    if (!research.isFinished) {
      return {
        selectors: ['.research-board-container'],
        title: 'Доведите цепь до всех краёв',
        text: 'Заполните оставшиеся гексы между обоими якорями 木 и центром 林 (чередуя 木 и 本).',
        placement: 'right',
      }
    }

    return null
  }

  if (step === 'write') {
    if (screen !== 'writing') {
      return {
        selectors: ['[data-coach="go-to-writing"]', '[data-coach="nav-writing"]'],
        title: 'Пора взять кисть',
        text: 'Свиток раскрыт! Перейдите в «Каллиграфию» и напишите второй знак 林.',
        placement: 'top',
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
      title: 'Напишите 林 по трафарету',
      text: 'Повторите черты 林 кистью. В первый день тушь не расходуется.',
      placement: 'left',
    }
  }

  if (step === 'sell') {
    if (screen !== 'shop') {
      return {
        selectors: ['[data-coach="go-to-shop"]', '[data-coach="nav-shop"]'],
        title: 'Открылась лавка',
        text: 'К прилавку подошёл первый гость. Перейдите в «Лавку», чтобы продать один 林.',
        placement: 'top',
      }
    }

    if (shop.counterTabletId === 'C-lin') {
      return {
        selectors: ['[data-coach="shop-deliver"]'],
        title: 'Первая продажа',
        text: 'Нажмите «Передать знак» — второй экземпляр 林 останется на полке.',
        placement: 'top',
      }
    }

    return {
      selectors: ['[data-coach="shop-tablet-lin"]', '[data-coach="shop-shelf-toggle"]'],
      title: 'Положите 林 на прилавок',
      text: 'Кликните по табличке 林 или перетащите её в свиток покупателя.',
      placement: 'bottom',
    }
  }

  if (inventory.day >= 2 && !onboarding.hasSeenHint('day2-hud')) {
    return {
      selectors: ['[data-coach="hud-resources"]'],
      title: 'Панель дня и ресурсов',
      text: 'Нажмите на счётчики меди, туши и Дао, чтобы узнать, для чего нужен каждый ресурс.',
      placement: 'bottom',
      spotlight: true,
    }
  }

  if (inventory.day === 2 && !onboarding.hasSeenHint('day2-memory-complete')) {
    const memoryCoach = getMemoryCoach()

    if (memoryCoach)
      return memoryCoach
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

  if (inventory.day > 2 && screen === 'writing' && writing.dueCharacterIds.length > 0 && !onboarding.hasSeenHint('writing-memory')) {
    return {
      id: 'writing-memory',
      selectors: ['[data-coach="writing-mode-memory"]'],
      title: 'Утреннее письмо по памяти',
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

function getMemoryCoach(): CoachConfig | null {
  const hasDueSigns = writing.dueCharacterIds.length > 0

  if (ui.currentScreen !== 'writing') {
    return hasDueSigns
      ? {
          selectors: ['[data-coach="nav-writing"]'],
          title: 'Утро в каллиграфии',
          text: 'Откройте «Каллиграфию». В разделе «Память» вас ждут знаки для повторения.',
          placement: 'top',
        }
      : null
  }

  if (writing.mode !== 'srs') {
    return {
      selectors: ['[data-coach="writing-mode-memory"]'],
      title: 'Откройте «Память»',
      text: 'Здесь нужно вспомнить иероглиф по значению и пиньиню и написать его без образца.',
      placement: 'bottom',
    }
  }

  if (!hasDueSigns) {
    return {
      selectors: ['[data-coach="writing-memory-done"]'],
      title: 'Утренняя практика завершена',
      text: 'Вернитесь в лавку, чтобы заняться покупателями.',
      placement: 'bottom',
    }
  }

  if (writing.isSrsRetry) {
    return {
      selectors: ['[data-coach="writing-next"]'],
      title: 'Ошибаться можно',
      text: `Нажмите «Далее», чтобы отложить знак без расхода туши. Или напишите его целиком по образцу и нажмите «Запечатлеть». За успешный повтор спишется ${WRITING_ECONOMY.epiphanyInkCost} туши.`,
      placement: 'top',
    }
  }

  if (writing.hasDraftStrokes) {
    return {
      selectors: ['[data-coach="writing-submit"]'],
      title: 'Запечатлейте знак',
      text: 'Закончив все черты, нажмите «Запечатлеть», чтобы проверить, что удалось вспомнить.',
      placement: 'top',
    }
  }

  return {
    selectors: ['[data-coach="writing-canvas"]'],
    title: 'Вспомните иероглиф',
    text: 'Посмотрите на значение и пиньинь в задании. Напишите знак по памяти на листе.',
    placement: 'left',
  }
}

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
