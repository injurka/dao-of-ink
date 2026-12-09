<script setup lang="ts">
import type { CustomerStudyLineData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'

interface Props {
  line: CustomerStudyLineData
}

defineProps<Props>()

const ui = useUiStore()
const onboarding = useOnboardingStore()
const characterIds = new Map(allCharacters.map(character => [character.char, character.id]))

function openCharacter(char: string) {
  const id = characterIds.get(char)

  if (!id)
    return

  playUiSound('select')
  void onboarding.discoverBook()
  ui.openDictionary(id)
}
</script>

<template>
  <section class="mt-2 space-y-2 border-t border-[#b78e58]/45 pt-2">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="m-0 text-sm font-bold text-[#3a1f0c]" lang="zh-Hans">
          {{ line.chinese }}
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
        size="xs"
        title="Прослушать реплику на китайском"
      />
    </div>

    <div class="flex flex-wrap items-center gap-1">
      <span class="mr-1 text-[10px] font-semibold text-[#714521]">Надпись</span>
      <button
        v-for="(char, index) in [...line.target]"
        :key="index"
        type="button"
        class="min-w-6 rounded border border-[#a97642] bg-[#f7ead0] px-1 text-center text-base leading-tight text-[#3a1f0c] hover:bg-[#fffaf0]"
        :title="`Открыть в словаре «${char}»`"
        lang="zh-Hans"
        @click="openCharacter(char)"
      >
        {{ char }}
      </button>
    </div>
  </section>
</template>
