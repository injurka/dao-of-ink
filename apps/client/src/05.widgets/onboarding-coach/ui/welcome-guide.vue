<script setup lang="ts">
import KitSceneAir from '~/01.kit/kit-scene-background/ui/kit-scene-air.vue'
import GuideDialog from './guide-dialog.vue'

defineProps<{ illustration: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <GuideDialog title="Лавка открыта!" @close="emit('close')">
    <template #art>
      <div class="relative h-28 overflow-hidden border-b border-amber-200/25 sm:h-38">
        <img :src="illustration" alt="" class="h-full w-full object-cover object-[50%_42%]">
        <div class="absolute inset-0 bg-gradient-to-t from-[#21150e] via-transparent to-transparent" />
        <KitSceneAir scene="welcome" />
        <span aria-hidden="true" class="absolute bottom-1 left-5 z-10 grid size-11 rotate-[-8deg] place-items-center rounded-lg border-2 border-[#f2b77f] bg-[#892e25] text-2xl text-amber-50 shadow-xl sm:left-7">坊</span>
      </div>
    </template>
    <p class="mb-4 mt-2 text-sm leading-relaxed text-stone-200">
      Добро пожаловать! После ночного ливня вам досталась лавка у чайного навеса.
      Вывеска есть, прилавок есть. Осталось научиться писать то, что мы продаём.
    </p>
    <button
      type="button"
      autofocus
      class="w-full rounded-xl border border-amber-200/65 bg-gradient-to-b from-amber-200 to-[#cc8f3e] px-4 py-2.5 text-sm font-bold text-[#3a1c09] hover:brightness-110"
      @click="emit('close')"
    >
      Открыть лавку
    </button>
  </GuideDialog>
</template>
