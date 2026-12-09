<script setup lang="ts">
import type { ScreenName } from '~/02.shared/stores/ui.store'
import KitGameNavigationItem from '~/01.kit/kit-game-navigation/ui/kit-game-navigation-item.vue'
import KitGameNavigation from '~/01.kit/kit-game-navigation/ui/kit-game-navigation.vue'
import { useDayCycle } from '~/02.shared/composables/use-day-cycle'
import { useWheelNavigation } from '~/02.shared/composables/use-wheel-navigation'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'

interface ScreenConfig {
  id: ScreenName
  title: string
  hanzi: string
  subtitle: string
  icon: string
}

const uiStore = useUiStore()
const { summary: dayCycle } = useDayCycle()

const screenConfigs: Record<ScreenName, ScreenConfig> = {
  shop: {
    id: 'shop',
    title: 'Лавка',
    hanzi: '茶馆',
    subtitle: 'Посетители, заказы и торговец',
    icon: 'i-mdi-storefront-outline',
  },
  amulet: {
    id: 'amulet',
    title: 'Амулеты',
    hanzi: '灵符',
    subtitle: 'Составление запечатанных амулетов-фраз',
    icon: 'i-mdi-auto-fix',
  },
  writing: {
    id: 'writing',
    title: 'Каллиграфия',
    hanzi: '书法',
    subtitle: 'Утренняя практика памяти и письмо тушью',
    icon: 'i-mdi-brush',
  },
  scroll: {
    id: 'scroll',
    title: 'Свитки',
    hanzi: '悟道',
    subtitle: 'Вечернее постижение загадочных свитков',
    icon: 'i-mdi-script-text',
  },
  book: {
    id: 'book',
    title: 'Книга Дао',
    hanzi: '道典',
    subtitle: 'Небесный Трактат, словарь и формулы',
    icon: 'i-mdi-book-open-variant',
  },
}

function getScreenBadge(screen: ScreenName): number | string | null {
  if (screen === 'writing')
    return dayCycle.value.morningDueCount > 0 ? dayCycle.value.morningDueCount : null

  if (screen === 'shop') {
    if (dayCycle.value.shopWaitingCount > 0)
      return dayCycle.value.shopWaitingCount

    return dayCycle.value.phase === 'complete' ? 'Итог' : null
  }

  if (screen === 'scroll')
    return dayCycle.value.eveningScrollsCount > 0 ? dayCycle.value.eveningScrollsCount : null

  return null
}

function getScreenBadgeTone(screen: ScreenName): 'amber' | 'vermilion' | 'sky' {
  if (screen === 'writing')
    return 'amber'

  if (screen === 'scroll')
    return 'sky'

  return dayCycle.value.phase === 'complete' ? 'vermilion' : 'amber'
}

function getScreenTitle(screen: ScreenName): string {
  const base = screenConfigs[screen].subtitle

  if (screen === 'writing' && dayCycle.value.morningDueCount > 0)
    return `${base} · к повторению: ${dayCycle.value.morningDueCount}`

  if (screen === 'shop' && dayCycle.value.shopWaitingCount > 0)
    return `${base} · ждут гостей: ${dayCycle.value.shopWaitingCount}`

  if (screen === 'scroll' && dayCycle.value.eveningScrollsCount > 0)
    return `${base} · нерасшифровано: ${dayCycle.value.eveningScrollsCount}`

  return base
}

function selectScreen(screen: ScreenName) {
  if (uiStore.currentScreen === screen)
    return

  playUiSound('select')
  uiStore.setScreen(screen)
}

useWheelNavigation()
</script>

<template>
  <nav aria-label="Разделы игры" class="screen-nav absolute bottom-3.5 left-0 right-0 z-50 flex justify-center pointer-events-none">
    <KitGameNavigation>
      <KitGameNavigationItem
        v-for="screen in uiStore.availableScreens"
        :key="screen"
        :data-coach="`nav-${screen}`"
        :active="uiStore.currentScreen === screen"
        :label="screenConfigs[screen].title"
        :hanzi="screenConfigs[screen].hanzi"
        :icon="screenConfigs[screen].icon"
        :badge="getScreenBadge(screen)"
        :badge-tone="getScreenBadgeTone(screen)"
        :recommended="dayCycle.recommendedScreen === screen"
        :title="getScreenTitle(screen)"
        @click="selectScreen(screen)"
      />
    </KitGameNavigation>
  </nav>
</template>

<style scoped>
@media (max-height: 540px) {
  .screen-nav {
    bottom: 6px;
  }
}
</style>
