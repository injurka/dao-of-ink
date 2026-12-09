<script setup lang="ts">
import scrollPaperMark from '../../assets/scroll-paper-mark.webp'

interface Props {
  character: string
  sealed?: boolean
}

defineProps<Props>()
</script>

<template>
  <div
    class="relative grid h-13 w-9 shrink-0 place-items-center text-[#3b241b]"
    :class="{ 'saturate-55': sealed }"
  >
    <img
      :src="scrollPaperMark"
      alt=""
      draggable="false"
      class="pointer-events-none absolute h-full max-w-none w-10.5 object-contain"
    >
    <span
      v-if="sealed"
      class="i-mdi-lock-outline relative text-base text-[#842e28]"
      role="img"
      aria-label="Запечатан"
    />
    <span v-else lang="zh" class="relative text-xl leading-none">{{ character }}</span>
    <span v-if="!sealed" class="absolute right-1 bottom-2.5 size-1.25 rounded-sm border border-[#842e28] bg-[#842e28]/25" aria-hidden="true" />
  </div>
</template>
