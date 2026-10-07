<script setup lang="ts">
import { publicAsset } from '~/02.shared/lib/public-asset'
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { useWheelNavigation } from '~/02.shared/composables/use-wheel-navigation'
import { useUiStore } from '~/02.shared/stores/ui.store'

interface ScreenConfig {
  id: ScreenName
  title: string
  subtitle: string
  image?: string
  icon: string
}

const uiStore = useUiStore()

const screenConfigs: Record<ScreenName, ScreenConfig> = {
  game: {
    id: 'game',
    title: 'Алхимия',
    subtitle: 'Лаборатория',
    image: publicAsset('icons/screen-game.jpg'),
    icon: 'i-mdi-flask-round-bottom',
  },
  writing: {
    id: 'writing',
    title: 'Каллиграфия',
    subtitle: 'Написание',
    icon: 'i-mdi-brush',
  },
  scroll: {
    id: 'scroll',
    title: 'Свитки',
    subtitle: 'Постижение',
    image: publicAsset('icons/screen-scroll.jpg'),
    icon: 'i-mdi-script-text',
  },
}

useWheelNavigation()
</script>

<template>
  <div class="absolute bottom-8 left-0 right-0 z-50 flex items-center justify-center gap-4 pointer-events-none">
    <!-- Prev button -->
    <button
      class="w-10 h-10 flex items-center justify-center rounded-full bg-slate-900/80 text-amber-200/80 backdrop-blur-md border border-amber-900/40 hover:bg-slate-800/90 hover:text-amber-300 hover:border-amber-500/60 transition-all pointer-events-auto hover:scale-110 active:scale-95 shadow-lg disabled:opacity-30 disabled:pointer-events-none disabled:scale-100"
      :disabled="uiStore.currentScreenIndex === 0"
      title="Предыдущий экран"
      @click="uiStore.prevScreen()"
    >
      <div class="i-mdi-chevron-left text-xl" />
    </button>

    <!-- Navigation items with section images -->
    <div class="flex gap-2 pointer-events-auto bg-slate-950/85 p-1.5 rounded-full backdrop-blur-md border border-amber-950/60 shadow-[0_4px_24px_rgba(0,0,0,0.7)]">
      <button
        v-for="(screen, index) in uiStore.screens"
        :key="screen"
        class="relative group flex items-center gap-2.5 px-3.5 py-1.5 rounded-full transition-all duration-300 pointer-events-auto"
        :class="[
          uiStore.currentScreenIndex === index
            ? 'bg-amber-500/20 text-amber-200 border border-amber-500/60 shadow-[0_0_14px_rgba(245,158,11,0.35)] scale-105'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/80 border border-transparent',
        ]"
        :title="screenConfigs[screen]?.subtitle || screen"
        @click="uiStore.setScreen(screen)"
      >
        <!-- Section Image Thumbnail with active glow ring -->
        <div
          class="relative w-7 h-7 rounded-full overflow-hidden flex-shrink-0 border transition-all duration-300"
          :class="[
            uiStore.currentScreenIndex === index
              ? 'border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.7)] scale-110'
              : 'border-slate-700/60 group-hover:border-amber-400/60',
          ]"
        >
          <img
            v-if="screenConfigs[screen]?.image"
            :src="screenConfigs[screen]?.image"
            :alt="screenConfigs[screen]?.title"
            class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-115"
          >
          <div
            v-else
            class="w-full h-full flex items-center justify-center bg-gradient-to-br from-amber-900/50 to-slate-900"
          >
            <div class="text-amber-200/80 text-base" :class="screenConfigs[screen]?.icon" />
          </div>
        </div>

        <!-- Section Title -->
        <span class="text-xs font-medium tracking-wide whitespace-nowrap">
          {{ screenConfigs[screen]?.title || screen }}
        </span>
      </button>
    </div>

    <!-- Next button -->
    <button
      class="w-10 h-10 flex items-center justify-center rounded-full bg-slate-900/80 text-amber-200/80 backdrop-blur-md border border-amber-900/40 hover:bg-slate-800/90 hover:text-amber-300 hover:border-amber-500/60 transition-all pointer-events-auto hover:scale-110 active:scale-95 shadow-lg disabled:opacity-30 disabled:pointer-events-none disabled:scale-100"
      :disabled="uiStore.currentScreenIndex === uiStore.screens.length - 1"
      title="Следующий экран"
      @click="uiStore.nextScreen()"
    >
      <div class="i-mdi-chevron-right text-xl" />
    </button>
  </div>
</template>
