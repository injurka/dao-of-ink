<script setup lang="ts">
interface Props {
  char: string
  pinyin: string
  translation?: string
  quantity?: number
  /** Знак открыт без ограничений: вместо счётчика показывается X∞. */
  endless?: boolean
  layout?: 'row' | 'tile' | 'compact'
  material?: 'wood' | 'practice' | 'jade' | 'paper'
  selected?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  layout: 'row',
  material: 'wood',
  selected: undefined,
})
</script>

<template>
  <button
    type="button"
    class="character-card relative flex w-full min-w-0 items-center gap-2 rounded-xl border p-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-55"
    :class="[`character-card--${props.material}`, { 'character-card--tile': props.layout !== 'row', 'character-card--compact': props.layout === 'compact' }]"
    :aria-pressed="props.selected"
  >
    <span
      v-if="props.endless || props.quantity !== undefined"
      :aria-label="props.endless ? 'Знак текущего урока: пополняется письмом' : `В запасе ${props.quantity}`"
      class="absolute right-1.5 top-1 whitespace-nowrap font-mono text-[10px] leading-none"
      :class="props.endless ? 'text-sky-300/90' : 'text-emerald-300'"
    >{{ props.endless ? 'X∞' : `X${props.quantity}` }}</span>
    <span class="character-card-glyph grid size-9 shrink-0 place-items-center rounded-lg border text-xl leading-none" lang="zh-Hans">{{ props.char }}</span>
    <span class="min-w-0" :class="props.layout === 'row' ? 'flex-1' : undefined">
      <span
        v-if="props.layout === 'row' && props.translation"
        class="flex items-center justify-between gap-2"
      >
        <span
          class="min-w-0 truncate font-mono text-xs font-medium text-amber-200"
          lang="zh-Latn-pinyin"
        >{{ props.pinyin }}</span>
        <span
          v-if="$slots.default"
          class="character-card-meta flex shrink-0 items-center gap-1.5 text-[10px] leading-snug text-stone-400"
        >
          <slot />
        </span>
      </span>
      <template v-else>
        <span
          class="block font-mono text-xs font-medium text-amber-200"
          :class="props.layout === 'compact' ? 'truncate' : 'break-words'"
          :title="props.layout === 'compact' ? props.pinyin : undefined"
          lang="zh-Latn-pinyin"
        >{{ props.pinyin }}</span>
        <span v-if="$slots.default" class="character-card-meta mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] leading-snug text-stone-400">
          <slot />
        </span>
      </template>
      <span
        v-if="props.translation"
        class="mt-0.5 block truncate text-[11px] leading-snug text-stone-200"
      >{{ props.translation }}</span>
    </span>
  </button>
</template>

<style scoped>
.character-card {
  --card-accent: #dfab67;
  --glyph-fill: #2b2117;
  --glyph-ink: #fff0cb;
  border-color: #ffffff19;
  background-color: #ffffff06;
  outline-color: var(--card-accent);
}

.character-card:enabled:hover,
.character-card[aria-pressed='true'],
.character-card[data-current] {
  border-color: color-mix(in srgb, var(--card-accent) 60%, transparent);
  background-color: color-mix(in srgb, var(--card-accent) 13%, transparent);
}

.character-card-glyph {
  border-color: color-mix(in srgb, var(--card-accent) 27%, transparent);
  background-color: var(--glyph-fill);
  color: var(--glyph-ink);
}

.character-card--tile {
  min-height: 5rem;
  flex-direction: column;
  justify-content: center;
  gap: 0.125rem;
  padding: 0.45rem 0.25rem;
  text-align: center;
  background-image: linear-gradient(145deg, #79492035, #38231250);
  box-shadow: inset 0 1px #e6bd7510;
}

.character-card--tile .character-card-glyph {
  width: auto;
  height: 2rem;
  border: 0;
  background: transparent;
  font-size: 1.8rem;
}

.character-card--tile .character-card-meta {
  position: absolute;
  top: 0.3rem;
  right: 0.35rem;
}

.character-card--compact {
  min-height: 3.8rem;
  padding: 0.3rem 0.25rem 0.25rem;
  background-image: linear-gradient(145deg, color-mix(in srgb, var(--card-accent) 9%, transparent), transparent);
}

.character-card--compact > span:last-child {
  max-width: 100%;
}

.character-card--compact .character-card-glyph {
  width: 1.8rem;
  height: 1.65rem;
  font-size: 1.45rem;
}

.character-card--compact .character-card-meta {
  position: static;
  justify-content: center;
  font-size: 9px;
}

.character-card--practice {
  --card-accent: #a4cae5;
  --glyph-fill: #1e2732;
}

.character-card--practice .character-card-glyph {
  width: auto;
  aspect-ratio: 1;
  border: 1px solid #a4cae545;
  border-radius: 0.125rem;
  background:
    linear-gradient(90deg, transparent calc(50% - 0.5px), #a4cae545 0, #a4cae545 calc(50% + 0.5px), transparent 0),
    linear-gradient(transparent calc(50% - 0.5px), #a4cae545 0, #a4cae545 calc(50% + 0.5px), transparent 0),
    linear-gradient(45deg, transparent calc(50% - 0.5px), #a4cae530 0, #a4cae530 calc(50% + 0.5px), transparent 0),
    linear-gradient(-45deg, transparent calc(50% - 0.5px), #a4cae530 0, #a4cae530 calc(50% + 0.5px), transparent 0),
    var(--glyph-fill);
}

.character-card--jade {
  --card-accent: #a1d6bb;
  --glyph-fill: #19332a;
}

.character-card--jade .character-card-glyph {
  border-radius: 0.7rem 0.35rem;
}

.character-card--paper {
  --glyph-fill: #ead7ac;
  --glyph-ink: #392116;
}

@media (max-height: 540px) {
  .character-card--tile {
    min-height: 4.1rem;
  }

  .character-card--compact {
    min-height: 3.3rem;
  }
}
</style>
