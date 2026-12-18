<script setup lang="ts">
import type { StudyExample } from '@dao-of-ink/data'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'

interface Props {
  example: StudyExample
}

defineProps<Props>()
</script>

<template>
  <div class="rounded-xl border border-amber-200/16 bg-black/25 p-3 sm:p-4">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="m-0 break-words text-xl font-bold leading-relaxed tracking-wide text-amber-50 sm:text-2xl" lang="zh-Hans">
          {{ example.chinese }}
        </p>
        <p class="m-0 mt-1 text-sm text-amber-300/90" lang="zh-Latn-pinyin">
          {{ formatPinyin(example.pinyin) }}
        </p>
      </div>
      <KitSpeakBtn :text="example.chinese" :pinyin="example.pinyin" size="md" />
    </div>
    <p class="m-0 mt-2 text-sm text-stone-200">
      {{ example.translation }}
    </p>
    <ul v-if="example.parts?.length" class="m-0 mt-3 flex flex-wrap gap-2 p-0 list-none">
      <li
        v-for="([chinese, role], index) in example.parts"
        :key="index"
        class="flex flex-wrap items-baseline gap-x-1.5 rounded-lg border border-amber-300/20 bg-amber-400/8 px-2 py-1 text-xs text-stone-200"
      >
        <span class="font-semibold text-amber-200" lang="zh-Hans">{{ chinese }}</span>
        {{ role }}
      </li>
    </ul>
    <p v-if="example.referenceOnly" class="m-0 mt-2 text-xs leading-relaxed text-stone-400">
      Пример живой речи · вне ограничений этого трафарета
    </p>
    <p v-if="example.note" class="m-0 mt-2 text-xs leading-relaxed text-stone-300">
      {{ example.note }}
    </p>
  </div>
</template>
