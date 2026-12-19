<script setup lang="ts">
import { useChineseSpeech } from '~/02.shared/composables/use-chinese-speech'

const props = withDefaults(defineProps<{
  text: string
  characterId?: string
  pinyin?: string
  rate?: number
  label?: string
  title?: string
  size?: 'xs' | 'sm' | 'md'
}>(), {
  rate: 0.85,
  size: 'sm',
})

const speech = useChineseSpeech()

const speechKey = computed(() => props.characterId ?? props.text)
const active = computed(() => speech.isSpeaking(speechKey.value))
const sizeClass = computed(() => {
  if (props.size === 'xs')
    return props.label ? 'h-6 px-1.5 text-[10px]' : 'h-6 w-6 text-xs'

  if (props.size === 'md')
    return props.label ? 'h-8 px-2.5 text-xs' : 'h-8 w-8 text-base'

  return props.label ? 'h-7 px-2 text-[11px]' : 'h-7 w-7 text-sm'
})

function handleSpeak() {
  void speech.speak(props.text, {
    characterId: props.characterId,
    pinyin: props.pinyin,
    rate: props.rate,
  })
}
</script>

<template>
  <button
    v-if="speech.isSupported(text, pinyin)"
    type="button"
    class="inline-flex min-w-[32px] min-h-[32px] shrink-0 items-center justify-center gap-1 rounded-lg border font-medium transition-all active:scale-95"
    :class="[
      sizeClass,
      active
        ? 'border-amber-300/70 bg-amber-400/25 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
        : 'border-amber-200/20 bg-black/25 text-amber-200/85 hover:border-amber-300/45 hover:bg-amber-400/14 hover:text-amber-100',
    ]"
    :aria-label="title ?? `Прослушать произношение ${text}`"
    @click.stop="handleSpeak"
  >
    <span
      class="transition-transform"
      :class="active ? 'i-mdi-volume-high scale-110 animate-pulse' : 'i-mdi-volume-high'"
      aria-hidden="true"
    />
    <span v-if="label">{{ label }}</span>
  </button>
</template>
