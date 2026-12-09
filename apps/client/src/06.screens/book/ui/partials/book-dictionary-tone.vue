<script setup lang="ts">
import { formatPinyin } from '~/02.shared/lib/format-pinyin'

interface Props {
  pinyin: string
}

const props = defineProps<Props>()

// Контуры словарных тонов по пятиуровневой шкале Чао.
const tones = {
  1: { label: 'Высокий ровный', values: '55', path: 'M6 4 H74' },
  2: { label: 'Восходящий', values: '35', path: 'M6 20 Q46 19 74 4' },
  3: { label: 'Нисходяще-восходящий', values: '214', path: 'M6 28 Q25 44 43 32 T74 12' },
  4: { label: 'Нисходящий', values: '51', path: 'M6 4 Q47 12 74 36' },
  5: { label: 'Нейтральный', values: '', path: '' },
} as const

const readings = computed(() => props.pinyin.split('/').flatMap((reading) => {
  const syllable = reading.trim()
  const parts = /^[a-zü:]+([0-5])?$/i.exec(syllable)

  if (!parts)
    return []

  const tone = (Number(parts[1]) || 5) as keyof typeof tones

  return [{ syllable: formatPinyin(syllable), tone, ...tones[tone] }]
}))
</script>

<template>
  <section v-if="readings.length" class="rounded-xl border border-amber-200/15 bg-black/25 p-3.5">
    <h4 class="m-0 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200">
      <span class="i-mdi-waveform text-sm" aria-hidden="true" />
      Тон знака
    </h4>
    <ul class="m-0 mt-2.5 grid gap-2 p-0 list-none">
      <li v-for="reading in readings" :key="reading.syllable" class="flex items-center gap-3">
        <svg
          v-if="reading.path"
          viewBox="0 0 80 40"
          class="h-9 w-18 shrink-0 text-amber-300"
          aria-hidden="true"
        >
          <path
            d="M4 4 H76 M4 12 H76 M4 20 H76 M4 28 H76 M4 36 H76"
            stroke="currentColor"
            stroke-opacity=".22"
            stroke-dasharray="2 3"
          />
          <path
            :d="reading.path"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
          />
        </svg>
        <div class="grid gap-0.5">
          <span lang="zh-Latn-pinyin" class="text-sm font-semibold text-amber-100">{{ reading.syllable }}</span>
          <span class="text-[11px] leading-snug text-stone-300">
            {{ reading.tone === 5 ? 'Нейтральный тон' : `Тон ${reading.tone} · ${reading.label.toLowerCase()} (${reading.values})` }}
          </span>
        </div>
      </li>
    </ul>
  </section>
</template>
