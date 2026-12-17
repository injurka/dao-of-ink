<script setup lang="ts">
import type { CustomerStudyLineData } from '@dao-of-ink/data'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import DictionaryText from '~/05.widgets/dictionary-link/ui/dictionary-text.vue'

interface Props {
  line: CustomerStudyLineData
}

defineProps<Props>()
</script>

<template>
  <section class="mt-2 space-y-2 border-t border-[#b78e58]/45 pt-2">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="m-0 text-sm font-bold text-[#3a1f0c]" lang="zh-Hans">
          <DictionaryText :text="line.chinese" />
        </p>
        <p class="m-0 font-mono text-[11px] text-[#714521]" lang="zh-Latn-pinyin">
          {{ formatPinyin(line.pinyin) }}
        </p>
        <p class="m-0 text-[11px] text-[#4e2b11]">
          {{ line.translation }}
        </p>
      </div>
      <KitSpeakBtn
        :text="line.chinese"
        :pinyin="line.pinyin"
        size="xs"
        title="Прослушать реплику на китайском"
      />
    </div>

    <div class="flex flex-wrap items-center gap-1">
      <span class="mr-1 text-[10px] font-semibold text-[#714521]">Надпись</span>
      <DictionaryText :text="line.target" />
    </div>
  </section>
</template>
