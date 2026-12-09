<script setup lang="ts">
import type { CharacterKind } from '../lib/character-picker'
import { onClickOutside } from '@vueuse/core'
import KitSelect from '~/01.kit/kit-select/ui/kit-select.vue'

const query = defineModel<string>('query', { required: true })
const kind = defineModel<CharacterKind>('kind', { required: true })
const chapter = defineModel<string>('chapter', { required: true })
const byChapter = defineModel<boolean>('byChapter', { required: true })

const controls = useTemplateRef<HTMLElement>('controls')
const toggle = useTemplateRef<HTMLButtonElement>('toggle')
const filterPanel = useTemplateRef<HTMLElement>('filterPanel')
const filterId = useId()

const open = ref(false)
const kindOptions = [
  { value: 'all', label: 'Все' },
  { value: 'keys', label: 'Ключи' },
  { value: 'compounds', label: 'Составные' },
] as const
const chapterOptions = [
  { value: 'all', label: 'Все главы' },
  ...Array.from({ length: 9 }, (_, index) => ({ value: String(index + 1), label: `Глава ${index + 1}` })),
  { value: 'extra', label: 'Вне глав HSK' },
]

async function toggleFilters() {
  open.value = !open.value

  if (open.value) {
    await nextTick()
    filterPanel.value?.querySelector<HTMLButtonElement>('[role="combobox"]')?.focus()
  }
}
function setKind(value: string) {
  const option = kindOptions.find(option => option.value === value)

  if (option)
    kind.value = option.value
}
function closeFilters() {
  if (!open.value)
    return

  open.value = false
  toggle.value?.focus()
}

onClickOutside(controls, () => {
  open.value = false
})
</script>

<template>
  <div class="grid min-w-0 gap-1.5">
    <div class="flex items-center gap-1.5">
      <div class="relative min-w-0 flex-1">
        <span class="i-mdi-magnify pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-stone-500" aria-hidden="true" />
        <input
          v-model="query"
          type="text"
          autocomplete="off"
          class="block h-8 w-full rounded-xl border border-white/10 bg-black/30 pl-8 pr-7 text-xs text-stone-100 outline-none placeholder:text-stone-400 focus:border-amber-300/55"
          placeholder="Иероглиф или пиньинь"
          aria-label="Иероглиф или пиньинь"
        >
        <button
          v-if="query"
          type="button"
          class="absolute right-0 top-0 h-full px-2 text-stone-400 hover:text-stone-100"
          aria-label="Очистить поиск"
          @click="query = ''"
        >
          <span class="i-mdi-close block text-sm" aria-hidden="true" />
        </button>
      </div>

      <div ref="controls" class="relative shrink-0" @keydown.esc.stop="closeFilters">
        <button
          ref="toggle"
          type="button"
          class="flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs transition-colors hover:border-amber-300/50 hover:bg-amber-300/8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          :class="open || kind !== 'all' || chapter !== 'all' || byChapter
            ? 'border-amber-300/38 bg-amber-300/10 text-amber-100'
            : 'border-white/10 bg-black/30 text-stone-300'"
          :aria-controls="filterId"
          :aria-expanded="open"
          @click="toggleFilters"
        >
          <span class="i-mdi-tune-variant text-sm" aria-hidden="true" />
          <span>Фильтры</span>
        </button>

        <Transition name="picker-popover">
          <div
            v-if="open"
            :id="filterId"
            ref="filterPanel"
            class="picker-filters absolute right-0 top-full z-20 mt-1.5 grid w-56 max-w-[calc(100vw-2rem)] gap-2 overflow-auto rounded-xl border border-amber-200/22 bg-[#231b14] p-2.5 text-xs text-stone-200 shadow-xl"
          >
            <div class="grid gap-1">
              Тип знака
              <KitSelect
                :model-value="kind"
                label="Тип знака"
                :options="kindOptions"
                @update:model-value="setKind"
              />
            </div>
            <div class="grid gap-1">
              Глава HSK
              <KitSelect v-model="chapter" label="Глава HSK" :options="chapterOptions" />
            </div>
            <button
              type="button"
              class="rounded-lg border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              :class="byChapter
                ? 'border-amber-400/35 bg-amber-400/15 font-medium text-amber-100'
                : 'border-transparent text-stone-400 hover:bg-white/5 hover:text-amber-100'"
              :aria-pressed="byChapter"
              @click="byChapter = !byChapter"
            >
              Группировка по главам HSK
            </button>
          </div>
        </Transition>
      </div>
    </div>

    <div class="picker-actions flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-snug text-stone-400">
      <button
        v-if="kind !== 'all'"
        type="button"
        class="picker-filter"
        :aria-label="kind === 'keys' ? 'Убрать фильтр «Ключи»' : 'Убрать фильтр «Составные»'"
        @click="kind = 'all'"
      >
        {{ kind === 'keys' ? 'Ключи' : 'Составные' }} <span aria-hidden="true">×</span>
      </button>
      <button
        v-if="chapter !== 'all'"
        type="button"
        class="picker-filter"
        aria-label="Убрать фильтр по главе HSK"
        @click="chapter = 'all'"
      >
        {{ chapter === 'extra' ? 'Вне глав HSK' : `HSK ${chapter}` }} <span aria-hidden="true">×</span>
      </button>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.picker-actions:empty {
  display: none;
}

.picker-filters {
  max-height: min(13.5rem, 42dvh);
  overscroll-behavior: contain;
}

.picker-popover-enter-active,
.picker-popover-leave-active {
  transition:
    opacity 160ms ease,
    transform 180ms ease-out;
}

.picker-popover-leave-active {
  pointer-events: none;
}

.picker-popover-enter-from,
.picker-popover-leave-to {
  opacity: 0;
  transform: translateY(-0.3rem);
}

@media (prefers-reduced-motion: reduce) {
  .picker-popover-enter-active,
  .picker-popover-leave-active {
    transition: none;
  }
}

.picker-filter {
  border-radius: 0.35rem;
  padding: 0.125rem 0.35rem;
  background: #fbbf241a;
  color: #fde68a;
}
</style>
