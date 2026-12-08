<script setup lang="ts">
import type { CoachPlacement } from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
import KitCoachMark from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

interface CoachConfig {
  id?: string
  selectors: readonly string[]
  title: string
  text: string
  placement: CoachPlacement
  actionLabel?: string
  dismissLabel?: string
}

const ui = useUiStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const alchemy = useAlchemyStore()
const writing = useWritingStore()
const shop = useShopStore()

const activeCoach = computed<CoachConfig | null>(() => {
  if (!inventory.isLoaded)
    return null

  const step = onboarding.step
  const screen = ui.currentScreen

  if (step === 'craft') {
    if (screen !== 'game')
      return null

    const slots = alchemy.tableSlots
    const muCount = slots.filter(slot => slot.id === 'R-mu').length

    if (muCount >= 2 && slots.length === 2) {
      return {
        selectors: ['[data-coach="alchemy-fuse"]'],
        title: 'Соедините два дерева',
        text: 'Нажмите «Соединить» — из двух 木 родится новый знак.',
        placement: 'top',
      }
    }

    if (slots.length > 0 && muCount < slots.length) {
      if (slots.length >= 2) {
        return {
          selectors: ['[data-coach="alchemy-fuse"]'],
          title: 'Проверьте сочетание',
          text: 'Можно попробовать соединить или нажать на табличку в круге, чтобы вернуть её на полку.',
          placement: 'top',
        }
      }

      return {
        selectors: ['[data-coach="alchemy-tablet-mu"]', '[data-coach="alchemy-shelf-toggle"]'],
        title: 'Попробуйте два 木',
        text: 'Положите рядом два 木 — чтобы убрать знак из круга, просто нажмите на него.',
        placement: 'bottom',
      }
    }

    if (muCount === 1) {
      return {
        selectors: ['[data-coach="alchemy-tablet-mu"]', '[data-coach="alchemy-shelf-toggle"]'],
        title: 'Добавьте второе 木',
        text: 'Кликните по табличке 木 ещё раз или перетащите её в круг.',
        placement: 'bottom',
      }
    }

    return {
      selectors: ['[data-coach="alchemy-tablet-mu"]', '[data-coach="alchemy-shelf-toggle"]'],
      title: 'Два дерева — один лес',
      text: 'Кликните или перетащите в круг две таблички 木. Значение и озвучка — над полкой.',
      placement: 'bottom',
    }
  }

  if (step === 'write') {
    if (screen !== 'writing') {
      return {
        selectors: ['[data-coach="go-to-writing"]', '[data-coach="nav-writing"]'],
        title: 'Открылась кисть',
        text: 'Перейдите в «Каллиграфию» и напишите второй экземпляр 林.',
        placement: 'top',
      }
    }

    if (writing.hasDraftStrokes) {
      return {
        selectors: ['[data-coach="writing-submit"]'],
        title: 'Завершите знак',
        text: 'Нажмите «Создать», чтобы проверить рисунок, или сотрите и попробуйте снова.',
        placement: 'top',
      }
    }

    return {
      selectors: ['[data-coach="writing-canvas"]'],
      title: 'Напишите 林 кистью',
      text: 'Повторите черты 林 по трафарету. На этом шаге попытки не тратят тушь.',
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

  // Одноразовые пояснения со 2-го дня (не блокируют свободу выбора)
  if (onboarding.isMemoryWritingUnlocked && screen === 'writing' && !onboarding.hasSeenHint('writing-memory')) {
    return {
      id: 'writing-memory',
      selectors: ['[data-coach="writing-mode-memory"]'],
      title: 'Утреннее письмо по памяти',
      text: 'Число на кнопке — сколько знаков ждут повторения. Вспомните иероглиф без трафарета по смыслу и пиньиню: получите ×3 таблички и +2 Дао за меньше туши.',
      placement: 'right',
      dismissLabel: 'Понятно',
    }
  }

  if (inventory.day >= 2 && screen !== 'writing' && !onboarding.hasSeenHint('day2-hud')) {
    return {
      id: 'day2-hud',
      selectors: ['[data-coach="hud-pill"]'],
      title: 'Панель дня и ресурсов',
      text: 'Слева — фаза дня (клик ведёт к делу), далее медь для монаха, тушь для кисти и Дао для роста лавки. Нажмите на счётчики, чтобы открыть справку.',
      placement: 'bottom',
      actionLabel: writing.dueCharacterIds.length > 0 ? 'К «Памяти» →' : undefined,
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

  if (id === 'day2-hud')
    ui.setScreen('writing')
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
    @dismiss="handleDismiss"
    @action="handleAction"
  />
</template>
