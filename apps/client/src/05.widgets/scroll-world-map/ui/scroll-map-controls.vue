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
    class="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-amber-200/18 bg-[#18130e]/84 p-1.5 shadow-[0_14px_36px_rgba(0,0,0,0.52)] backdrop-blur-[7px]"
    role="toolbar"
    aria-label="Управление картой свитков"
  >
    <!-- Atlas mastery counter -->
    <div
      class="inline-flex items-center gap-1.5 rounded-xl bg-black/28 px-2.5 py-1.5 text-xs text-amber-100/90"
      title="Постигнутые свитки на карте мира"
    >
      <span class="i-mdi-compass-rose text-sm text-amber-300" aria-hidden="true" />
      <span class="font-mono font-semibold">{{ completedCount }}/{{ totalCount }}</span>
    </div>

    <span class="h-4 w-px bg-white/10" aria-hidden="true" />

    <!-- Zoom controls -->
    <button
      type="button"
      class="grid size-8 place-items-center rounded-xl text-stone-200 transition-colors hover:bg-amber-200/15 hover:text-amber-100"
      aria-label="Отдалить карту"
      title="Отдалить (−)"
      @click="emit('zoomOut')"
    >
      <span class="i-mdi-minus text-base" aria-hidden="true" />
    </button>

    <span class="min-w-10 text-center font-mono text-[11px] text-stone-300">
      {{ Math.round(scale * 100) }}%
    </span>

    <button
      type="button"
      class="grid size-8 place-items-center rounded-xl text-stone-200 transition-colors hover:bg-amber-200/15 hover:text-amber-100"
      aria-label="Приблизить карту"
      title="Приблизить (+)"
      @click="emit('zoomIn')"
    >
      <span class="i-mdi-plus text-base" aria-hidden="true" />
    </button>

    <span class="h-4 w-px bg-white/10" aria-hidden="true" />

    <!-- Overview & focus buttons -->
    <button
      type="button"
      class="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs text-stone-200 transition-colors hover:bg-amber-200/15 hover:text-amber-100"
      aria-label="Показать всю открытую карту"
      title="Обзор открытой карты"
      @click="emit('fitWorld')"
    >
      <span class="i-mdi-map-search-outline text-sm text-emerald-300" aria-hidden="true" />
      <span v-if="!isCompact">Обзор</span>
    </button>

    <button
      type="button"
      class="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs text-amber-100 transition-colors hover:bg-amber-200/18"
      :aria-label="hasActiveTarget ? 'Перейти к текущему свитку' : 'Вернуться к истоку карты'"
      :title="hasActiveTarget ? 'К текущему свитку' : 'К истоку'"
      @click="emit('focusActive')"
    >
      <span class="i-mdi-crosshairs-gps text-sm text-amber-300" aria-hidden="true" />
      <span v-if="!isCompact">{{ hasActiveTarget ? 'К свитку' : 'К истоку' }}</span>
    </button>

    <template v-if="!isCompact">
      <span class="h-4 w-px bg-white/10" aria-hidden="true" />
      <button
        type="button"
        class="grid size-8 place-items-center rounded-xl text-stone-300 transition-colors hover:bg-amber-200/15 hover:text-amber-100"
        :aria-label="isSidebarCollapsed ? 'Показать панель знаков и свитков' : 'Свернуть панель для обзора карты'"
        :title="isSidebarCollapsed ? 'Показать панель' : 'Свернуть панель'"
        @click="emit('toggleSidebar')"
      >
        <span :class="isSidebarCollapsed ? 'i-mdi-dock-right' : 'i-mdi-fullscreen'" class="text-base" aria-hidden="true" />
      </button>
    </template>
  </div>
</template>
