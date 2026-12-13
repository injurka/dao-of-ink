<script setup lang="ts">
import { useDevToolsStore } from '~/04.features/dev-tools/model/dev-tools.store'
import DevMenuPanel from './dev-menu-panel.vue'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
}>()

const devToolsStore = useDevToolsStore()
const trigger = ref<HTMLButtonElement | null>(null)

const isOpen = computed({
  get: () => devToolsStore.isOpen,
  set: (value: boolean) => {
    if (value)
      devToolsStore.open()
    else
      devToolsStore.close()
  },
})

watch(() => props.modelValue, (value) => {
  if (value === devToolsStore.isOpen)
    return

  if (value)
    devToolsStore.open()
  else
    devToolsStore.close()

  if (devToolsStore.isOpen !== value)
    emit('update:modelValue', devToolsStore.isOpen)
})

watch(() => devToolsStore.isOpen, (value) => {
  if (value !== props.modelValue)
    emit('update:modelValue', value)
}, { immediate: true })

watch(isOpen, async (open) => {
  await nextTick()

  if (open) {
    document.querySelector<HTMLElement>('[data-dev-menu-close]')?.focus()
  }
  else {
    trigger.value?.focus({ preventScroll: true })
  }
})

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'F8' && !event.repeat) {
    event.preventDefault()
    isOpen.value = !isOpen.value

    return
  }

  if (!isOpen.value)
    return

  const panel = document.getElementById('dev-menu-panel')
  const isInsidePanel = panel?.contains(document.activeElement) ?? false

  if (event.key === 'Escape' && (devToolsStore.isModalMode || isInsidePanel)) {
    event.preventDefault()
    isOpen.value = false

    return
  }

  if (!devToolsStore.isModalMode || event.key !== 'Tab')
    return

  const focusable = panel?.querySelectorAll<HTMLElement>('button:enabled, input:enabled:not([type="radio"]), input[type="radio"]:checked:enabled, select:enabled, [tabindex]:not([tabindex="-1"])')
  const first = focusable?.[0]
  const last = focusable?.[focusable.length - 1]

  if (!first || !last)
    return

  if (!isInsidePanel) {
    event.preventDefault()
    const target = event.shiftKey ? last : first
    target.focus()
  }
  else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  }
  else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <button
    ref="trigger"
    type="button"
    aria-label="Dev"
    class="dev-menu-trigger fixed bottom-3 left-3 inline-flex items-center gap-2 rounded-full border border-amber-200/20 bg-[#211b14]/90 px-3.5 py-2 text-xs font-semibold tracking-wide text-amber-100 shadow-lg shadow-black/30 backdrop-blur transition-colors hover:border-amber-200/45 hover:bg-[#302518] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
    :class="isOpen ? 'z-[99]' : 'z-[102]'"
    :aria-expanded="isOpen"
    aria-controls="dev-menu-panel"
    @click="isOpen = !isOpen"
  >
    <span class="i-mdi-tune-variant text-base text-amber-300" aria-hidden="true" />
    <span class="dev-menu-label">Dev</span>
    <kbd class="dev-menu-kbd ml-1 rounded border border-white/15 bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-stone-300">F8</kbd>
  </button>

  <Transition
    enter-active-class="transition-opacity duration-200 ease-out"
    enter-from-class="opacity-0"
    leave-active-class="transition-opacity duration-150 ease-in"
    leave-to-class="opacity-0"
  >
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[100]"
      :class="{ 'pointer-events-none': !devToolsStore.isModalMode }"
      @keydown.stop="onKeydown"
    >
      <button
        v-if="devToolsStore.isModalMode"
        type="button"
        tabindex="-1"
        aria-label="Закрыть меню разработчика"
        class="absolute inset-0 h-full w-full cursor-auto bg-black/55 backdrop-blur-[2px]"
        @click="isOpen = false"
      />
      <DevMenuPanel class="pointer-events-auto" @close="isOpen = false" />
    </div>
  </Transition>
</template>

<style scoped>
@media (max-height: 540px) {
  .dev-menu-trigger {
    bottom: 6px;
    left: 8px;
    padding: 4px 10px;
    font-size: 11px;
    gap: 6px;
  }

  .dev-menu-kbd {
    display: none;
  }
}

@media (max-width: 520px) {
  .dev-menu-label,
  .dev-menu-kbd {
    display: none;
  }
}
</style>
