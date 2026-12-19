<script setup lang="ts">
import type { ScreenName } from '~/02.shared/stores/ui.store'
import KitGameNavigationItem from '~/01.kit/kit-game-navigation/ui/kit-game-navigation-item.vue'
import KitGameNavigation from '~/01.kit/kit-game-navigation/ui/kit-game-navigation.vue'
import { useWheelNavigation } from '~/02.shared/composables/use-wheel-navigation'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import { useDayCycle } from '~/05.widgets/day-cycle/lib/use-day-cycle'

interface ScreenConfig {
  id: ScreenName
  title: string
  hanzi: string
  subtitle: string
  icon: string
}

const uiStore = useUiStore()
const onboarding = useOnboardingStore()
const shop = useShopStore()
const writing = useWritingStore()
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
    subtitle: 'Практика памяти и письмо кистью',
    icon: 'i-mdi-brush',
  },
  scroll: {
    id: 'scroll',
    title: 'Свитки',
    hanzi: '悟道',
    subtitle: 'Постижение загадочных свитков',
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

const isWritingPracticeDone = computed(() => onboarding.isMemoryWritingUnlocked
  && writing.dueCharacterIds.length === 0)

function getScreenBadge(screen: ScreenName): number | string | null {
  if (screen === 'writing')
    return dayCycle.value.dueReviewCount > 0 ? dayCycle.value.dueReviewCount : null

  if (screen === 'shop') {
    if (shop.currentVisitor && uiStore.currentScreen !== 'shop' && !onboarding.isChapterZero)
      return 'К гостю'

    if (dayCycle.value.shopWaitingCount > 0)
      return 'Гости'

    return dayCycle.value.allDone ? 'Итог' : null
  }

  if (screen === 'scroll')
    return dayCycle.value.uncompletedScrollCount > 0 ? dayCycle.value.uncompletedScrollCount : null

  return null
}
function getScreenBadgeTone(screen: ScreenName): 'amber' | 'vermilion' | 'sky' {
  if (screen === 'writing')
    return 'amber'

  if (screen === 'scroll')
    return 'sky'

  return dayCycle.value.allDone ? 'vermilion' : 'amber'
}
function getScreenTitle(screen: ScreenName): string {
  const base = screenConfigs[screen].subtitle

  if (screen === 'writing' && dayCycle.value.dueReviewCount > 0)
    return `${base} · к повторению: ${dayCycle.value.dueReviewCount}`

  if (screen === 'shop' && dayCycle.value.shopWaitingCount > 0)
    return `${base} · у прилавка ждут гости`

  if (screen === 'scroll' && dayCycle.value.uncompletedScrollCount > 0)
    return `${base} · нерасшифровано: ${dayCycle.value.uncompletedScrollCount}`

  return base
}
function selectScreen(screen: ScreenName) {
  if (uiStore.currentScreen === screen || uiStore.isNavigationLocked)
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
        :disabled="uiStore.isNavigationLocked && uiStore.currentScreen !== screen"
        :class="{ 'opacity-65 hover:opacity-100 focus-visible:opacity-100': screen === 'writing' && isWritingPracticeDone && !uiStore.isNavigationLocked }"
        :label="screenConfigs[screen].title"
        :hanzi="screenConfigs[screen].hanzi"
        :icon="screenConfigs[screen].icon"
        :badge="getScreenBadge(screen)"
        :badge-tone="getScreenBadgeTone(screen)"
        :recommended="dayCycle.recommendedScreen === screen"
        :title="uiStore.isNavigationLocked && uiStore.currentScreen !== screen ? uiStore.navigationLockReason ?? undefined : undefined"
        :aria-description="uiStore.isNavigationLocked && uiStore.currentScreen !== screen ? uiStore.navigationLockReason ?? getScreenTitle(screen) : getScreenTitle(screen)"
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
