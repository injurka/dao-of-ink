<script setup lang="ts">
import type { TreatiseGraphNode } from '@dao-of-ink/domain'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'

interface Props {
  node: TreatiseGraphNode
  revealAll: boolean
  selected?: boolean
  /** null — подсветка не активна; true — знак в родословной, false — вне её. */
  lit?: boolean | null
  /** tile — узел древа (размер задаёт геометрия), chip — плашка страницы без связей. */
  layout?: 'tile' | 'chip'
  /** Древо растёт: знак проявляется на своём месте. */
  entering?: boolean
  /** Задержка проявления при росте древа, мс. */
  enterDelay?: number
}

const props = withDefaults(defineProps<Props>(), {
  selected: false,
  lit: null,
  layout: 'tile',
  entering: false,
  enterDelay: 0,
})

const isUnlocked = computed(() => props.node.slot.isUnlocked)
const isVisible = computed(() => props.revealAll || isUnlocked.value)
const isMastered = computed(() => props.node.slot.isMastered)
const isDue = computed(() => props.node.slot.isDueForReview)

const glyph = computed(() => isVisible.value ? props.node.character.char : '？')

const description = computed(() => {
  const { character, slot, isOwn } = props.node

  if (!isVisible.value)
    return `Пустая страница: ${isOwn ? 'знак' : 'гость из другой ветви'} ступени ${character.tier}, состав не раскрыт. Выберите, чтобы узнать, как восстановить`

  const parts = [`${character.char} ${formatPinyin(character.pinyin)} — ${character.translation}`]

  if (!isOwn)
    parts.push('гость из другой ветви')

  parts.push(!slot.isUnlocked ? 'не открыт' : slot.isWritable ? `память: ${slot.masteryLabel}` : 'тушью не прописывается')

  if (slot.isDueForReview)
    parts.push('ждёт повторения')

  if (slot.restoringScroll)
    parts.push(`восстановлен свитком «${slot.restoringScroll.title}»`)

  return parts.join('. ')
})

const enterStyle = computed(() => props.entering ? { animationDelay: `${props.enterDelay}ms` } : undefined)

const stateClass = computed(() => {
  const frame = props.layout === 'tile' ? 'h-full w-full' : 'h-12 min-w-12 px-2'

  if (!isUnlocked.value) {
    return [
      frame,
      'border-dashed border-white/25 bg-black/35 enabled:hover:border-white/50',
      isVisible.value ? 'text-stone-200' : 'text-stone-500/90',
      props.selected ? 'treatise-node--selected' : '',
      props.lit === false ? 'opacity-30' : '',
    ]
  }

  const tone = isMastered.value
    ? 'border-emerald-400/50 bg-[#18231c] text-emerald-50 hover:border-emerald-300/80'
    : isDue.value
      ? 'treatise-node--due border-amber-300/70 bg-[#2b1f13] text-amber-100 hover:border-amber-200'
      : 'border-amber-300/40 bg-[#281e15] text-amber-100 hover:border-amber-300/85 hover:bg-amber-500/20'

  return [
    frame,
    tone,
    props.node.isOwn ? '' : 'border-dashed bg-black/30',
    props.selected ? 'treatise-node--selected' : '',
    props.entering ? 'treatise-node--entering' : '',
    props.lit === false ? 'opacity-30' : '',
  ]
})
</script>

<template>
  <button
    type="button"
    class="relative flex flex-col items-center justify-center rounded-xl border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
    :class="stateClass"
    :style="enterStyle"
    :aria-pressed="selected"
    :aria-label="description"
    :title="description"
    :data-node-id="node.character.id"
  >
    <span
      class="leading-none"
      :class="node.isOwn ? 'text-[1.35rem]' : 'text-[1.1rem]'"
      lang="zh-Hans"
      aria-hidden="true"
    >
      {{ glyph }}
    </span>

    <span
      v-if="isVisible"
      class="mt-1 max-w-full truncate px-1 font-mono text-[11px] leading-none"
      :class="isMastered ? 'text-emerald-200/85' : 'text-amber-200/85'"
      lang="zh-Latn-pinyin"
      aria-hidden="true"
    >
      {{ formatPinyin(node.character.pinyin) }}
    </span>

    <span
      v-if="isDue"
      class="treatise-node-pulse absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#161210] bg-amber-300"
      aria-hidden="true"
    />
    <span
      v-else-if="isMastered"
      class="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#161210] bg-emerald-400"
      aria-hidden="true"
    />

    <span
      v-if="node.slot.restoringScroll"
      class="absolute -bottom-1.5 -left-1.5 grid h-4 w-4 place-items-center rounded border border-amber-100/55 bg-[#b93324] text-[9px] text-amber-100 shadow"
      aria-hidden="true"
    >
      <span class="i-mdi-scroll" />
    </span>
  </button>
</template>

<style scoped>
.treatise-node--selected {
  outline: 2px solid rgb(255 236 190);
  outline-offset: 2px;
}

.treatise-node--due {
  box-shadow:
    0 0 0 2px rgba(251, 191, 36, 0.16),
    0 0 14px rgba(251, 191, 36, 0.18);
}

/* Рост древа: знак поднимается из земли яруса и проявляется. */
.treatise-node--entering {
  animation: treatise-node-grow 0.5s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.treatise-node-pulse {
  animation: treatise-node-pulse 1.8s ease-in-out infinite;
}

@keyframes treatise-node-grow {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.86);
  }
}

@keyframes treatise-node-pulse {
  50% {
    transform: scale(1.35);
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .treatise-node--entering,
  .treatise-node-pulse {
    animation: none;
  }
}
</style>
