<script setup lang="ts">
import { useEventListener } from '@vueuse/core'

interface Props {
  label: string
  options: readonly { value: string, label: string }[]
  placeholder?: string
  disabled?: boolean
}

const props = defineProps<Props>()
const model = defineModel<string>({ required: true })

const trigger = useTemplateRef('trigger')
const popup = useTemplateRef('popup')
const popupId = useId()
const expanded = ref(false)
const activeIndex = ref(0)

const selectedIndex = computed(() => props.options.findIndex(option => option.value === model.value))
const selectedLabel = computed(() => props.options[selectedIndex.value]?.label ?? props.placeholder ?? props.label)

watch(() => props.disabled, (disabled) => {
  if (disabled)
    popup.value?.hidePopover()
})

function positionPopup() {
  const button = trigger.value
  const menu = popup.value

  if (!button || !menu?.matches(':popover-open'))
    return

  const edge = 8
  const gap = 5
  const bounds = button.getBoundingClientRect()
  const width = Math.min(Math.max(bounds.width, 200), window.innerWidth - 2 * edge)

  if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) {
    menu.hidePopover()

    return
  }

  menu.style.width = `${width}px`

  const below = window.innerHeight - bounds.bottom - gap - edge
  const above = bounds.top - gap - edge
  const openUpward = below < menu.scrollHeight + 2 && above > below

  menu.style.left = `${Math.max(edge, Math.min(bounds.left, window.innerWidth - width - edge))}px`
  menu.style.maxHeight = `${openUpward ? above : below}px`
  menu.style.top = openUpward ? 'auto' : `${bounds.bottom + gap}px`
  menu.style.bottom = openUpward ? `${window.innerHeight - bounds.top + gap}px` : 'auto'
}
function highlight(index: number) {
  activeIndex.value = Math.max(0, Math.min(index, props.options.length - 1))
  popup.value?.children[activeIndex.value]?.scrollIntoView({ block: 'nearest' })
}
function togglePopup() {
  if (popup.value?.matches(':popover-open')) {
    popup.value.hidePopover()

    return
  }

  popup.value?.showPopover({ source: trigger.value ?? undefined })
  positionPopup()
  highlight(Math.max(0, selectedIndex.value))
}
function syncExpanded() {
  expanded.value = popup.value?.matches(':popover-open') ?? false
}
function choose(index: number) {
  const option = props.options[index]

  if (!option)
    return

  model.value = option.value
  popup.value?.hidePopover()
  trigger.value?.focus({ preventScroll: true })
}
function onKeydown(event: KeyboardEvent) {
  const isOpen = popup.value?.matches(':popover-open')

  if (event.key === 'Tab') {
    popup.value?.hidePopover()

    return
  }

  if (event.key === 'Escape' && isOpen) {
    event.preventDefault()
    event.stopPropagation()
    popup.value?.hidePopover()

    return
  }

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()

    if (isOpen)
      highlight(activeIndex.value + (event.key === 'ArrowDown' ? 1 : -1))
    else
      togglePopup()
  }
  else if (isOpen && (event.key === 'Home' || event.key === 'End')) {
    event.preventDefault()
    highlight(event.key === 'Home' ? 0 : props.options.length - 1)
  }
  else if (isOpen && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault()
    choose(activeIndex.value)
  }
}

useEventListener(window, 'resize', positionPopup)
useEventListener(
  window,
  'scroll',
  (event) => {
    if (event.target !== popup.value)
      positionPopup()
  },
  { capture: true, passive: true },
)
</script>

<template>
  <div class="min-w-0">
    <button
      ref="trigger"
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      :aria-label="label"
      :aria-expanded="expanded"
      :aria-controls="popupId"
      :popovertarget="popupId"
      :aria-activedescendant="expanded ? `${popupId}-${activeIndex}` : undefined"
      :aria-describedby="`${popupId}-value`"
      :disabled="disabled || options.length === 0"
      class="flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-amber-300/30 bg-[#251b11] px-2.5 py-1.5 text-left text-xs text-amber-100 transition-colors enabled:hover:border-amber-300/55 enabled:hover:bg-[#302315] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-50"
      @click.prevent="togglePopup"
      @keydown="onKeydown"
    >
      <span :id="`${popupId}-value`" class="truncate">{{ selectedLabel }}</span>
      <span class="i-mdi-chevron-down shrink-0 text-sm text-amber-200 transition-transform" :class="{ 'rotate-180': expanded }" aria-hidden="true" />
    </button>
    <ul
      :id="popupId"
      ref="popup"
      popover="auto"
      role="listbox"
      :aria-label="label"
      class="kit-select-options fixed inset-auto m-0 list-none overflow-y-auto overscroll-contain rounded-xl border border-amber-300/35 bg-[#231910] p-1 text-xs text-amber-50 shadow-[0_12px_30px_rgba(0,0,0,0.65)] [scrollbar-color:#a68150_#231910]"
      @toggle="syncExpanded"
    >
      <li
        v-for="(option, index) in options"
        :id="`${popupId}-${index}`"
        :key="option.value"
        role="option"
        :aria-selected="option.value === model"
        class="flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 hover:bg-amber-400/16"
        :class="index === activeIndex ? 'bg-amber-300/14 text-amber-100' : 'text-stone-200'"
        @mousedown.prevent
        @click="choose(index)"
      >
        <span>{{ option.label }}</span>
        <span v-if="option.value === model" class="i-mdi-check shrink-0 text-sm text-amber-300" aria-hidden="true" />
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* Меню в верхнем слое находится поверх игрового курсора. */
.kit-select-options {
  cursor: default !important;
}

.kit-select-options * {
  cursor: pointer !important;
}
</style>
