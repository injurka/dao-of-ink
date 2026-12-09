<script setup lang="ts">
import { formatPinyin } from '~/02.shared/lib/format-pinyin'

type DragPreviewVariant = 'wood' | 'jade' | 'paper'

interface Props {
  active: boolean
  char: string | null
  pinyin?: string
  x: number
  y: number
  rotation?: number
  tiltX?: number
  tiltY?: number
  scale?: number
  isOverTarget?: boolean
  variant?: DragPreviewVariant
}

const props = withDefaults(defineProps<Props>(), {
  pinyin: '',
  rotation: 0,
  tiltX: 0,
  tiltY: 0,
  scale: 1,
  isOverTarget: false,
  variant: 'wood',
})

const variantClasses: Record<DragPreviewVariant, {
  card: string
  cardTarget: string
  frame: string
  pinyin: string
}> = {
  wood: {
    card: 'border-amber-400/80 bg-gradient-to-b from-[#3f2a19] to-[#26180d] text-[#f9ecd2] shadow-[0_14px_32px_rgba(0,0,0,0.62),0_0_16px_rgba(245,158,11,0.28)]',
    cardTarget: 'border-amber-300 shadow-[0_16px_36px_rgba(0,0,0,0.68),0_0_26px_rgba(251,191,36,0.58)]',
    frame: 'border-amber-300/25',
    pinyin: 'text-amber-300',
  },
  jade: {
    card: 'border-emerald-300/75 bg-gradient-to-b from-[#1e3d31] to-[#11251e] text-[#ecfff6] shadow-[0_14px_32px_rgba(0,0,0,0.62),0_0_18px_rgba(92,214,164,0.3)]',
    cardTarget: 'border-emerald-200 shadow-[0_16px_36px_rgba(0,0,0,0.68),0_0_26px_rgba(110,231,183,0.58)]',
    frame: 'border-emerald-200/25',
    pinyin: 'text-emerald-200/90',
  },
  paper: {
    card: 'border-[#f5c85c] bg-gradient-to-b from-[#fff6de] to-[#edd39d] text-[#2b1507] shadow-[0_14px_30px_rgba(0,0,0,0.58),0_0_18px_rgba(255,213,107,0.42)]',
    cardTarget: 'border-[#ffe28a] shadow-[0_16px_34px_rgba(0,0,0,0.64),0_0_28px_rgba(255,222,125,0.72)]',
    frame: 'border-[#b48b54]/55',
    pinyin: 'text-[#754822]',
  },
}

const theme = computed(() => variantClasses[props.variant])
const paperGlyphs = computed(() => props.variant === 'paper' ? Array.from(props.char ?? '') : [])
const formattedPinyin = computed(() => props.pinyin ? formatPinyin(props.pinyin) : '')
const effectiveScale = computed(() => props.scale * (props.isOverTarget ? 1.08 : 0.96))
const cardStyle = computed(() => ({
  left: `${props.x}px`,
  top: `${props.y}px`,
  transform: `translate(-50%, -50%) rotate(${props.rotation}deg) rotateX(${props.tiltY}deg) rotateY(${props.tiltX}deg) scale(${effectiveScale.value})`,
}))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="props.active && props.char"
      aria-hidden="true"
      class="drag-preview-stage pointer-events-none fixed inset-0 z-[110] overflow-hidden"
    >
      <div
        class="drag-preview-card absolute flex min-h-[4.25rem] w-[3.75rem] flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 transition-[border-color,box-shadow] duration-150"
        :class="[theme.card, props.isOverTarget && theme.cardTarget]"
        :style="cardStyle"
      >
        <span
          class="pointer-events-none absolute inset-[3px] rounded-lg border"
          :class="theme.frame"
        />
        <span
          v-if="paperGlyphs.length"
          class="relative grid justify-items-center gap-0.5 py-1.5 text-[1.5rem] font-medium leading-[1.15] [font-family:'Maple_Mono_CN',serif]"
          lang="zh-Hans"
        >
          <span v-for="(glyph, index) in paperGlyphs" :key="index">{{ glyph }}</span>
        </span>
        <span v-else class="relative text-[1.85rem] font-bold leading-none" lang="zh-Hans">
          {{ props.char }}
        </span>
        <span
          v-if="formattedPinyin"
          class="relative mt-0.5 font-mono text-[9px] font-semibold leading-none"
          :class="theme.pinyin"
          lang="zh-Latn-pinyin"
        >
          {{ formattedPinyin }}
        </span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.drag-preview-stage {
  perspective: 600px;
}

.drag-preview-card {
  transform-origin: center center;
  will-change: transform, left, top;
}
</style>
