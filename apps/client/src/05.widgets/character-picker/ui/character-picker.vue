<script setup lang="ts" generic="T extends PickerCharacter">
import type { PickerCharacter, PickerScope } from '../lib/character-picker'
import { useIntersectionObserver } from '@vueuse/core'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { selectPickerCharacters } from '../lib/character-picker'
import { useCharacterPickerStore } from '../model/character-picker.store'
import CharacterPickerControls from './character-picker-controls.vue'

interface Props {
  entries: readonly T[]
  scope: PickerScope
  resultKey?: string
  hideControls?: boolean
}

const props = defineProps<Props>()

const picker = useCharacterPickerStore()
const sentinel = useTemplateRef<HTMLElement>('sentinel')

const scrollElement = shallowRef<HTMLElement | null>(null)

const state = computed(() => picker.panels[props.scope])
const groups = computed(() => selectPickerCharacters(props.entries, state.value.filters, picker.byChapter))
const expandedCount = computed(() => groups.value.reduce((sum, group) => sum + (state.value.collapsedChapters.has(group.label) ? 0 : group.items.length), 0))
const visibleGroups = computed(() => {
  if (props.hideControls)
    return [{ label: '', items: props.entries, collapsed: false }]

  let remaining = state.value.limit

  return groups.value.flatMap((group) => {
    if (state.value.collapsedChapters.has(group.label))
      return [{ label: group.label, items: [], collapsed: true }]

    const items = group.items.slice(0, remaining)
    remaining -= items.length

    return items.length ? [{ label: group.label, items, collapsed: false }] : []
  })
})

watch([
  () => state.value.filters.query,
  () => state.value.filters.kind,
  () => state.value.filters.chapter,
  () => picker.byChapter,
  () => props.resultKey,
], () => {
  picker.resetResults(props.scope)

  if (scrollElement.value)
    scrollElement.value.scrollTop = 0
})

function toggleChapter(label: string) {
  const chapters = state.value.collapsedChapters

  if (!chapters.delete(label))
    chapters.add(label)
}
function handleReady(element: HTMLElement | null) {
  scrollElement.value = element

  if (element)
    element.scrollTop = state.value.scrollTop
}
function rememberScroll(event: Event) {
  if (event.currentTarget instanceof HTMLElement)
    state.value.scrollTop = event.currentTarget.scrollTop
}

useIntersectionObserver(sentinel, ([entry]) => {
  if (scrollElement.value && entry?.isIntersecting)
    picker.showNextBatch(props.scope)
}, { root: scrollElement, rootMargin: '0px 0px 160px 0px' })
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="picker-header game-side-panel-header grid gap-2">
      <slot name="header" />
      <CharacterPickerControls
        v-if="!hideControls"
        v-model:query="state.filters.query"
        v-model:kind="state.filters.kind"
        v-model:chapter="state.filters.chapter"
        v-model:by-chapter="picker.byChapter"
      >
        <slot name="actions" />
      </CharacterPickerControls>
      <slot name="detail" />
    </div>

    <KitScrollbar
      variant="ink"
      class="min-h-0 flex-1"
      @ready="handleReady"
      @scroll="rememberScroll"
    >
      <div v-if="visibleGroups.some(group => group.collapsed || group.items.length)" class="picker-results grid gap-3 p-3 pr-4">
        <section v-for="group in visibleGroups" :key="group.label">
          <h3 v-if="group.label" class="m-0">
            <button
              type="button"
              class="flex w-full items-center justify-between gap-2 rounded-lg border border-amber-200/12 bg-amber-200/5 px-2.5 py-1.5 text-left text-[11px] font-medium text-amber-200/85 transition-colors hover:border-amber-300/35 hover:bg-amber-200/10 focus-visible:outline-2 focus-visible:outline-amber-300"
              :aria-expanded="!group.collapsed"
              @click="toggleChapter(group.label)"
            >
              {{ group.label }}
              <span
                class="i-mdi-chevron-down shrink-0 text-sm motion-safe:transition-transform"
                :class="{ '-rotate-90': group.collapsed }"
                aria-hidden="true"
              />
            </button>
          </h3>
          <div v-if="!group.collapsed" class="picker-grid grid gap-1.5" :class="{ 'mt-1.5': group.label }">
            <slot
              v-for="item in group.items"
              :key="item.id"
              name="tile"
              :item="item"
            />
          </div>
        </section>
        <div
          v-if="state.limit < expandedCount"
          :key="state.limit"
          ref="sentinel"
          class="h-px"
          aria-hidden="true"
        />
      </div>
      <div v-else class="p-4 text-center text-xs leading-relaxed text-stone-400">
        <slot v-if="entries.length === 0" name="empty">
          Здесь пока нет знаков.
        </slot>
        <template v-else>
          Знаки по этим условиям не найдены.
        </template>
      </div>
    </KitScrollbar>
  </div>
</template>

<style scoped>
.picker-grid {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 4.35rem), 1fr));
}

@media (max-height: 540px) {
  .picker-header {
    padding: 0.4rem 0.625rem;
  }

  .picker-results {
    padding: 0.4rem 0.8rem 0.4rem 0.45rem;
  }
}
</style>
