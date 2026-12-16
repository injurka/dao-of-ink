<script setup lang="ts">
interface Props {
  scale: number
  completedCount: number
  totalCount: number
  hasActiveTarget: boolean
  isCompact: boolean
  isSidebarCollapsed: boolean
}

defineProps<Props>()

const emit = defineEmits<{
  zoomIn: []
  zoomOut: []
  fitWorld: []
  focusActive: []
  toggleSidebar: []
}>()
</script>

<template>
  <div
    class="scroll-map-controls pointer-events-auto flex flex-col items-center gap-1 rounded-2xl border border-amber-200/18 p-1.5 shadow-[0_14px_36px_rgba(0,0,0,0.52)]"
    :class="isCompact ? 'bg-[#18130e]/92' : 'bg-[#18130e]/84 backdrop-blur-[7px]'"
    role="toolbar"
    aria-orientation="vertical"
    aria-label="Управление картой свитков"
  >
    <!-- Atlas mastery counter -->
    <div
      class="flex w-full flex-col items-center gap-0.5 rounded-xl bg-black/28 px-1.5 py-1 text-amber-100/90"
      title="Постигнутые свитки на карте мира"
    >
      <span class="i-mdi-compass-rose text-sm text-amber-300" aria-hidden="true" />
      <span class="font-mono text-[10px] leading-none font-semibold">{{ completedCount }}/{{ totalCount }}</span>
    </div>

    <span class="my-0.5 h-px w-5 bg-white/10" aria-hidden="true" />

    <!-- Zoom controls (vertical rail: + on top, % in center, − on bottom) -->
    <button
      type="button"
      class="map-ctrl-btn grid place-items-center rounded-xl text-stone-200 transition-colors hover:bg-amber-200/15 hover:text-amber-100 active:scale-95"
      :class="isCompact ? 'size-7' : 'size-8'"
      aria-label="Приблизить карту"
      title="Приблизить (+)"
      @click="emit('zoomIn')"
    >
      <span class="i-mdi-plus text-base" aria-hidden="true" />
    </button>

    <span class="min-w-9 text-center font-mono text-[10px] leading-none text-stone-300">
      {{ Math.round(scale * 100) }}%
    </span>

    <button
      type="button"
      class="map-ctrl-btn grid place-items-center rounded-xl text-stone-200 transition-colors hover:bg-amber-200/15 hover:text-amber-100 active:scale-95"
      :class="isCompact ? 'size-7' : 'size-8'"
      aria-label="Отдалить карту"
      title="Отдалить (−)"
      @click="emit('zoomOut')"
    >
      <span class="i-mdi-minus text-base" aria-hidden="true" />
    </button>

    <span class="my-0.5 h-px w-5 bg-white/10" aria-hidden="true" />

    <!-- Overview & focus buttons -->
    <button
      type="button"
      class="map-ctrl-btn grid place-items-center rounded-xl text-stone-200 transition-colors hover:bg-amber-200/15 hover:text-amber-100 active:scale-95"
      :class="isCompact ? 'size-7' : 'size-8'"
      aria-label="Показать всю открытую карту"
      title="Обзор открытой карты (0)"
      @click="emit('fitWorld')"
    >
      <span class="i-mdi-map-search-outline text-base text-emerald-300" aria-hidden="true" />
    </button>

    <button
      type="button"
      class="map-ctrl-btn grid place-items-center rounded-xl text-amber-100 transition-colors hover:bg-amber-200/18 active:scale-95"
      :class="isCompact ? 'size-7' : 'size-8'"
      :aria-label="hasActiveTarget ? 'Перейти к текущему свитку' : 'Вернуться к истоку карты'"
      :title="hasActiveTarget ? 'К текущему свитку' : 'К истоку'"
      @click="emit('focusActive')"
    >
      <span class="i-mdi-crosshairs-gps text-base text-amber-300" aria-hidden="true" />
    </button>

    <template v-if="!isCompact">
      <span class="my-0.5 h-px w-5 bg-white/10" aria-hidden="true" />
      <button
        type="button"
        class="map-ctrl-btn grid size-8 place-items-center rounded-xl text-stone-300 transition-colors hover:bg-amber-200/15 hover:text-amber-100 active:scale-95"
        :aria-label="isSidebarCollapsed ? 'Показать панель знаков и свитков' : 'Свернуть панель для обзора карты'"
        :title="isSidebarCollapsed ? 'Показать панель' : 'Свернуть панель'"
        @click="emit('toggleSidebar')"
      >
        <span :class="isSidebarCollapsed ? 'i-mdi-dock-right' : 'i-mdi-fullscreen'" class="text-base" aria-hidden="true" />
      </button>
    </template>
  </div>
</template>

<style scoped>
@media (max-height: 540px) {
  .scroll-map-controls {
    gap: 0.125rem;
    padding: 0.25rem;
  }
}
</style>
