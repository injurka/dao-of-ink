<script setup lang="ts">
import KitCursor from '~/01.kit/kit-cursor/ui/kit-cursor.vue'

defineProps<{ title: string }>()

const emit = defineEmits<{ close: [] }>()
const dialog = useTemplateRef('dialog')

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="guide-title"
    class="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(34rem,calc(100vw-1.5rem))] overflow-auto rounded-2xl border-2 border-[#96643c] bg-[#21150e] p-0 text-amber-50 shadow-[0_24px_92px_#000b] backdrop:bg-black/72"
    @cancel.prevent="emit('close')"
  >
    <KitCursor in-dialog />
    <slot name="art" />
    <div class="px-5 py-5 sm:px-7">
      <h2 id="guide-title" class="m-0 text-xl font-bold text-amber-100 sm:text-2xl">
        {{ title }}
      </h2>
      <slot />
    </div>
  </dialog>
</template>
