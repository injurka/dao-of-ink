<script setup lang="ts">
import type { ScreenName } from '~/02.shared/stores/ui.store'
import KitGameNavigationItem from '~/01.kit/kit-game-navigation/ui/kit-game-navigation-item.vue'
import KitGameNavigation from '~/01.kit/kit-game-navigation/ui/kit-game-navigation.vue'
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

const screenConfigs: Record<ScreenName, ScreenConfig> = {
  shop: {
    id: 'shop',
    title: 'Лавка',
    hanzi: '茶馆',
    subtitle: 'Посетители, заказы и торговец',
    icon: 'i-mdi-storefront-outline',
  },
  game: {
    id: 'game',
    title: 'Алхимия',
    hanzi: '炼金',
    subtitle: 'Стол слияния иероглифов',
    icon: 'i-mdi-flask-round-bottom',
  },
  writing: {
    id: 'writing',
    title: 'Каллиграфия',
    hanzi: '书法',
    subtitle: 'Написание иероглифов тушью',
    icon: 'i-mdi-brush',
  },
  scroll: {
    id: 'scroll',
    title: 'Свитки',
    hanzi: '悟道',
    subtitle: 'Постижение древних свитков',
    icon: 'i-mdi-script-text',
  },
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
        v-for="(screen, index) in uiStore.screens"
        :key="screen"
        :active="uiStore.currentScreenIndex === index"
        :label="screenConfigs[screen].title"
        :hanzi="screenConfigs[screen].hanzi"
        :icon="screenConfigs[screen].icon"
        :title="screenConfigs[screen].subtitle"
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
