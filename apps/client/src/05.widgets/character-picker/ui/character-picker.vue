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
}

const props = defineProps<Props>()

const picker = useCharacterPickerStore()
const sentinel = useTemplateRef<HTMLElement>('sentinel')

const scrollElement = shallowRef<HTMLElement | null>(null)

const state = computed(() => picker.panels[props.scope])
const groups = computed(() => selectPickerCharacters(props.entries, state.value.filters, picker.byChapter))
const count = computed(() => groups.value.reduce((sum, group) => sum + group.items.length, 0))
const visibleGroups = computed(() => {
  let remaining = state.value.limit

  return groups.value.flatMap((group) => {
    const items = group.items.slice(0, remaining)
    remaining -= items.length

    return items.length ? [{ label: group.label, items }] : []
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
      <div v-if="count" class="picker-results grid gap-3 p-3 pr-4">
        <section v-for="group in visibleGroups" :key="group.label">
          <h3 v-if="group.label" class="m-0 mb-1.5 text-[11px] font-medium text-amber-200/85">
            {{ group.label }}
          </h3>
          <div class="picker-grid grid gap-1.5">
            <slot
              v-for="item in group.items"
              :key="item.id"
              name="tile"
              :item="item"
            />
          </div>
        </section>
        <div
          v-if="state.limit < count"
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
