<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'

interface Props {
  over: number | 'hanger' | null
  formulasOpen: boolean
  shelfOpen: boolean
  status: string
  stamping: boolean
  burning: readonly (CharacterData | null)[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  openFormulas: []
  openShelf: []
  slotClick: [index: number]
  pickUp: [event: PointerEvent, character: CharacterData, index: number]
  clear: []
  seal: []
}>()

const amulet = useAmuletStore()

const formulaTitle = computed(() => {
  const formula = amulet.selectedFormula

  if (formula)
    return formula.id === 'F-svo' ? 'Простая фраза' : formula.title

  return amulet.selectedFormulaId === null ? 'Вне урока' : 'Выбрать формулу'
})
const formulaHint = computed(() => {
  const formula = amulet.selectedFormula

  if (formula)
    return `${formula.chineseTitle} · ${formula.shortTitle}`

  return amulet.selectedFormulaId === null ? 'Песочница · без награды' : 'Нажмите, чтобы повесить трафарет'
})
const result = computed(() => {
  if (amulet.freePreview)
    return amulet.freePreview.valid ? amulet.freePreview : null

  return amulet.lastSealedAmulet
})
const isFreePreview = computed(() => Boolean(amulet.freePreview && result.value))
const resultValue = computed(() => amulet.lastSealedAmulet?.baseValueCopper ?? 0)
const hasTablets = computed(() => amulet.slots.some(Boolean))
const rows = computed(() => {
  const count = amulet.selectedFormula ? amulet.maxSlots : Math.max(4, Math.max(amulet.slots.findLastIndex(Boolean), props.burning.findLastIndex(Boolean)) + 2)

  return amulet.slots.slice(0, count).map((character, index) => {
    const cell = amulet.stencilCells[index]
    const hint = cell?.slot
    const label = cell?.offset
      ? 'Второй знак времени'
      : hint?.label.split(' · ')[0] ?? `Гнездо ${index + 1}`

    return {
      character,
      ash: props.burning[index],
      hint,
      label,
      guide: cell?.offset === 0 && hint ? amulet.slotGuides[hint.index] : undefined,
      optional: Boolean(hint?.optional || cell?.offset),
    }
  })
})
</script>

<template>
  <div class="paper-bay flex min-h-0 flex-1 flex-col overflow-hidden px-1 pb-4 pt-1">
    <div class="mx-auto flex h-full min-h-0 w-full max-w-[26rem] flex-col justify-center gap-3">
      <button
        type="button"
        data-amulet-hanger
        class="hanger flex min-h-14 w-full shrink-0 items-center gap-2.5 rounded-2xl border bg-[#18130e]/84 px-3 py-2 text-left backdrop-blur-md transition-colors"
        :data-over="over === 'hanger' || undefined"
        aria-controls="amulet-formulas"
        :aria-expanded="formulasOpen"
        :disabled="amulet.isSealing"
        @click="emit('openFormulas')"
      >
        <span
          class="grid size-9 shrink-0 place-items-center rounded-xl border border-amber-300/25 bg-[#251b13] text-lg font-bold leading-none text-amber-300/90"
          lang="zh-Hans"
          aria-hidden="true"
        >
          符
        </span>
        <span class="min-w-0 flex-1">
          <strong class="block truncate text-sm font-semibold text-amber-100">{{ formulaTitle }}</strong>
          <span class="mt-0.5 block truncate text-[11px] text-stone-400">{{ formulaHint }}</span>
        </span>
        <span class="grid size-8 shrink-0 place-items-center rounded-xl border border-white/12 bg-black/30 text-stone-300">
          <span class="i-mdi-chevron-down text-base transition-transform" :class="{ 'rotate-180': formulasOpen }" aria-hidden="true" />
        </span>
      </button>

      <div
        data-amulet-paper
        class="frame relative flex min-h-0 flex-col rounded-2xl border border-amber-300/24 bg-gradient-to-b from-[#342317] via-[#241810] to-[#17100b] p-2.5 shadow-[inset_0_1px_0_rgba(255,220,160,0.16)]"
        :data-mastery="amulet.lastSealedAmulet?.withoutStencil || undefined"
        :data-stamping="stamping || undefined"
      >
        <div
          :key="amulet.selectedFormulaId ?? 'freehand'"
          class="sheet relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain rounded-lg px-3 py-3 ring-1 ring-amber-950/60 sm:px-4 sm:py-4"
        >
          <div v-if="stamping" class="paper-thread" aria-hidden="true" />
          <div data-amulet-wave class="placement-wave" aria-hidden="true" />

          <button
            v-if="amulet.selectedFormulaId === undefined"
            type="button"
            data-amulet-placeholder
            :data-over="over === 'hanger' || undefined"
            class="placeholder grid min-h-48 w-full place-items-center content-center gap-2 rounded-md px-4 py-6 text-center text-xs leading-relaxed"
            @click="emit('openFormulas')"
          >
            <span class="i-mdi-script-text-outline text-2xl" aria-hidden="true" />
            <span>Повесьте трафарет на перекладину</span>
          </button>

          <div v-else-if="result" class="relative grid justify-items-center gap-1 py-2">
            <div
              v-for="(glyph, index) in [...result.text]"
              :key="index"
              lang="zh-Hans"
              class="sealed-glyph relative text-center text-[2rem] font-bold leading-tight sm:text-[2.6rem]"
              :style="{ '--ink-delay': `${index * 70}ms` }"
            >
              {{ glyph }}
            </div>
            <div class="mt-2 w-full border-t border-dashed border-[#b0614a]/35 pt-2 text-center text-xs leading-snug text-[#5c4330]">
              <div class="font-mono text-[#8a5a3a]">
                {{ formatPinyin(result.pinyin) }}
              </div>
              <div class="mt-1">
                {{ result.translation }}
              </div>
              <div v-if="isFreePreview" class="mt-2 inline-flex items-center gap-1 rounded-md border border-[#b0614a]/35 bg-[#e8d3a8]/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#8a4a30]">
                <span class="i-mdi-flask-outline text-[11px]" aria-hidden="true" />
                Вне урока · без награды
              </div>
            </div>
            <div class="seal-imprint absolute bottom-1 right-1 grid size-9 place-items-center rounded-[0.2rem] border-2 text-base font-bold" aria-hidden="true">
              印
            </div>
          </div>

          <ol v-else class="relative m-0 grid list-none gap-0 p-0">
            <li v-for="({ character, ash, hint, label, guide, optional }, index) in rows" :key="index" class="row">
              <button
                type="button"
                :data-amulet-slot="index"
                class="paper-slot flex w-full min-w-0 items-center gap-3 rounded-md px-1.5 py-1.5 text-left"
                :class="{ 'touch-none': character }"
                :data-filled="!!character || undefined"
                :data-burning="!!ash || undefined"
                :style="ash ? { '--burn-delay': `${index * 28}ms` } : undefined"
                :data-over="over === index || undefined"
                :aria-label="character ? `${label} · ${character.char}` : label"
                :disabled="amulet.isSealing || burning.length > 0"
                @click="emit('slotClick', index)"
                @pointerdown="character && emit('pickUp', $event, character, index)"
              >
                <span class="cell relative grid size-11 shrink-0 place-items-center sm:size-12">
                  <span v-if="character" class="glyph relative text-[1.75rem] font-bold leading-none sm:text-[2rem]" lang="zh-Hans">{{ character.char }}</span>
                  <span v-else-if="ash" class="glyph burning-glyph relative text-[1.75rem] font-bold leading-none sm:text-[2rem]" aria-hidden="true">{{ ash.char }}</span>
                  <span
                    v-else
                    class="hint-icon relative text-base"
                    :class="hint?.icon ?? 'i-mdi-plus'"
                    aria-hidden="true"
                  />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="label block truncate text-xs font-semibold sm:text-sm">{{ label }}</span>
                  <span v-if="character" class="sub block truncate font-mono text-[11px]">{{ formatPinyin(character.pinyin) }} · {{ character.translation }}</span>
                  <template v-else>
                    <span v-if="optional" class="sub block truncate text-[11px]">По желанию</span>
                    <span v-if="guide?.requirement" class="sub block text-[11px] leading-snug text-[#7a5a43]">{{ guide.requirement }}</span>
                    <span v-if="guide?.suggestions.length" class="mt-1 flex flex-wrap gap-1">
                      <span
                        v-for="suggestion in guide.suggestions.slice(0, 2)"
                        :key="suggestion.lexemeId"
                        class="inline-flex items-center gap-1 rounded-md border border-[#b0614a]/25 bg-[#f6e7c8]/55 px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#6b4a32]"
                      >
                        <b lang="zh-Hans">{{ suggestion.form }}</b>
                        <span class="font-sans">{{ suggestion.translation }}</span>
                      </span>
                    </span>
                  </template>
                </span>
              </button>
            </li>
          </ol>
        </div>
      </div>

      <div v-if="amulet.selectedFormulaId !== undefined" class="flex shrink-0 items-center gap-2.5">
        <div class="inline-flex shrink-0 items-center gap-1 rounded-2xl border border-amber-200/18 bg-[#18130e]/84 p-1 backdrop-blur-md">
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-all active:scale-95"
            :class="shelfOpen
              ? 'border-amber-300/35 bg-amber-400/18 text-amber-100'
              : 'border-transparent text-stone-300 hover:bg-white/6 hover:text-amber-100'"
            aria-controls="amulet-shelf"
            :aria-expanded="shelfOpen"
            @click="emit('openShelf')"
          >
            <span class="i-mdi-view-grid-outline text-base" aria-hidden="true" />
            Полка
          </button>
          <button
            type="button"
            class="grid size-9 place-items-center rounded-xl border border-transparent text-stone-300 transition-all hover:border-rose-400/35 hover:bg-rose-950/40 hover:text-rose-200 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
            aria-label="Снять все таблички"
            title="Снять все таблички"
            :disabled="amulet.isSealing || (!hasTablets && !result)"
            @click="emit('clear')"
          >
            <span class="i-mdi-broom text-lg" aria-hidden="true" />
          </button>
        </div>

        <button
          v-if="result"
          type="button"
          class="primary-btn inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-amber-400/55 bg-[#1c150e]/85 bg-gradient-to-b from-amber-500/30 to-amber-700/24 px-3 text-sm font-semibold text-amber-100 backdrop-blur-md transition-all hover:border-amber-300/85 hover:from-amber-400/40 hover:to-amber-600/32 active:scale-95"
          @click="emit('clear')"
        >
          <span class="i-mdi-file-document-refresh-outline text-base" aria-hidden="true" />
          <span>Новая лента</span>
          <span v-if="isFreePreview" class="inline-flex items-center gap-1 rounded-md border border-amber-200/25 bg-black/30 px-1.5 py-0.5 text-[10px] leading-none text-amber-200/80">
            вне урока
          </span>
          <span v-else class="inline-flex items-center gap-1 rounded-md border border-amber-200/25 bg-black/30 px-1.5 py-0.5 font-mono text-[10px] leading-none text-amber-200">
            <span class="i-mdi-circle-multiple-outline text-[11px]" aria-hidden="true" />
            {{ resultValue }}
          </span>
        </button>
        <button
          v-else
          type="button"
          data-coach="first-amulet-seal"
          class="primary-btn inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-amber-400/55 bg-[#1c150e]/85 bg-gradient-to-b from-amber-500/30 to-amber-700/24 px-3 text-sm font-semibold text-amber-100 backdrop-blur-md transition-all hover:border-amber-300/85 hover:from-amber-400/40 hover:to-amber-600/32 active:scale-95 disabled:pointer-events-none disabled:opacity-55"
          :aria-label="amulet.selectedFormulaId === null ? 'Проверить фразу' : 'Запечатать амулет'"
          :title="amulet.canSeal ? (amulet.selectedFormulaId === null ? 'Проверить фразу без награды' : 'Запечатать амулет') : 'Заполните обязательные гнёзда'"
          :disabled="!amulet.canSeal || amulet.isSealing"
          @click="emit('seal')"
        >
          <span class="text-base" :class="amulet.isSealing ? 'i-mdi-loading animate-spin' : amulet.selectedFormulaId === null ? 'i-mdi-magnify' : 'i-mdi-stamper'" aria-hidden="true" />
          <span>{{ amulet.isSealing ? 'Печать…' : amulet.selectedFormulaId === null ? 'Проверить' : 'Запечатать' }}</span>
        </button>
      </div>

      <p
        v-if="status"
        role="status"
        class="m-0 shrink-0 rounded-xl border border-amber-200/18 bg-[#18130e]/84 px-3 py-1.5 text-center text-xs leading-snug text-amber-100/90 backdrop-blur-md"
      >
        {{ status }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.sheet {
  scrollbar-width: thin;
  scrollbar-color: #9a6d3e transparent;
}

.hanger {
  border-color: rgb(253 230 138 / 0.18);
}

.hanger:enabled:hover,
.hanger[aria-expanded='true'],
.hanger[data-over] {
  border-color: rgb(252 211 77 / 0.5);
}

.hanger[data-over] {
  box-shadow: 0 0 24px rgb(246 196 91 / 0.28);
}

.frame {
  --ink: #2b1d13;
  --ink-gold: #d3a05d;
  --grid: rgb(176 78 58 / 0.42);
  --grid-soft: rgb(176 78 58 / 0.2);
  transition:
    border-color 200ms,
    box-shadow 200ms;
}

.frame[data-mastery] {
  border-color: rgb(252 211 77 / 0.7);
}

.sheet {
  color: var(--ink);
  background: radial-gradient(ellipse at 50% 38%, #fbf5e7 0%, #f1e6cf 62%, #e4d4b4 100%);
  box-shadow: inset 0 0 24px rgb(68 42 16 / 0.22);
  transform-origin: 50% 0;
  animation: hang-paper 380ms ease-out both;
}

.placeholder {
  color: #8a6a4e;
  border: 1px dashed rgb(138 106 78 / 0.5);
  transition:
    background-color 140ms,
    border-color 140ms,
    color 140ms;
}

.placeholder:hover,
.placeholder[data-over] {
  color: #6b4426;
  border-color: rgb(176 78 58 / 0.6);
  background: rgb(214 170 100 / 0.14);
}

.row + .row {
  border-top: 1px dashed var(--grid-soft);
}

.row {
  padding-block: 0.25rem;
}

.paper-slot {
  transition: background-color 140ms;
}

.cell {
  border: 1px solid var(--grid);
  background:
    linear-gradient(var(--grid-soft), var(--grid-soft)) center / 100% 1px no-repeat,
    linear-gradient(var(--grid-soft), var(--grid-soft)) center / 1px 100% no-repeat;
  transition:
    border-color 140ms,
    background-color 140ms;
}

.cell::before {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
  background:
    linear-gradient(45deg, transparent calc(50% - 0.5px), var(--grid-soft) 50%, transparent calc(50% + 0.5px)),
    linear-gradient(-45deg, transparent calc(50% - 0.5px), var(--grid-soft) 50%, transparent calc(50% + 0.5px));
  opacity: 0.7;
}

.hint-icon {
  color: #a27f5d;
}

.glyph {
  font-family: 'Maple Mono CN', serif;
  color: var(--ink);
}

.label {
  color: #4a3424;
}

.sub {
  color: #8a6a4e;
}

.paper-slot:not([data-filled]) .label {
  color: #7a5c42;
}

.paper-slot:enabled:hover,
.paper-slot:focus-visible,
.paper-slot[data-over] {
  background: rgb(214 170 100 / 0.16);
}

.paper-slot:enabled:hover .cell,
.paper-slot[data-over] .cell {
  border-color: #b0402c;
  background-color: rgb(255 248 230 / 0.6);
}

.paper-slot[data-over] .cell {
  box-shadow: 0 0 0 3px rgb(246 196 91 / 0.35);
}

.paper-slot:enabled:hover .hint-icon,
.paper-slot[data-over] .hint-icon {
  color: #b0402c;
}

.paper-slot[data-filled] {
  cursor: grab;
}

.hanger:focus-visible,
.paper-slot:focus-visible,
.placeholder:focus-visible {
  outline: 2px solid #e2a54a;
  outline-offset: 2px;
}

.sealed-glyph {
  font-family: 'Maple Mono CN', serif;
  color: var(--ink);
}

.frame[data-stamping] .sealed-glyph {
  animation: gild-ink 640ms var(--ink-delay) both;
}

.seal-imprint {
  transform: rotate(-9deg);
  color: #b0402c;
  border-color: #b0402c;
  background: rgb(176 64 44 / 0.08);
  opacity: 0.9;
}

.frame[data-stamping] .seal-imprint {
  animation: stamp-impact 920ms both;
}

.paper-thread {
  position: absolute;
  inset: 0 46% 0 auto;
  width: 8%;
  pointer-events: none;
  background: radial-gradient(ellipse, var(--ink-gold), transparent 70%);
  animation: thread-glint 960ms both;
}

.placement-wave {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  opacity: 0;
  background: linear-gradient(transparent 35%, #fff3c49c 50%, transparent 65%) center / 100% 200%;
}

.frame[data-stamping] {
  border-color: rgb(252 211 77 / 0.8);
  box-shadow: 0 0 42px rgb(246 196 91 / 0.42);
  animation: paper-lift 920ms both;
}

.paper-slot[data-burning] .cell {
  animation: scorched-nest 480ms var(--burn-delay) both;
}

.burning-glyph {
  animation: tablet-embers 480ms var(--burn-delay) both;
}

@keyframes scorched-nest {
  30% {
    background-color: #d9712b80;
    box-shadow:
      inset 0 0 12px #fff2aa,
      0 0 13px #fa7c32ad;
  }
}

@keyframes tablet-embers {
  36% {
    color: #fff3ac;
    text-shadow:
      0 0 6px #cb3b13,
      0 0 14px #f94f1e,
      0 0 22px #fe8738;
  }
  100% {
    transform: translateY(-0.45rem) scale(0.82);
    filter: blur(2px);
    opacity: 0;
  }
}

@keyframes paper-lift {
  45% {
    transform: translateY(-0.2rem) scale(1.015);
  }
  82% {
    transform: translateY(0.06rem);
  }
}

@keyframes hang-paper {
  from {
    opacity: 0;
    transform: translateY(-0.25rem);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes gild-ink {
  0% {
    opacity: 0.2;
  }
  40% {
    opacity: 1;
    color: #8a4b12;
    text-shadow:
      0 0 10px #f2b44a,
      0 0 22px var(--ink-gold);
  }
}

@keyframes stamp-impact {
  0%,
  62% {
    opacity: 0;
    transform: translateY(-0.9rem) rotate(-17deg) scale(1.7);
  }
  82% {
    opacity: 1;
    transform: translateY(0.08rem) rotate(-9deg) scale(0.95);
  }
}

@keyframes thread-glint {
  0% {
    opacity: 0;
    transform: scaleY(0.2);
    transform-origin: top;
  }
  45% {
    opacity: 0.9;
    transform: scaleY(1);
    transform-origin: top;
  }
  100% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sheet,
  .frame,
  .paper-slot[data-burning] .cell,
  .burning-glyph,
  .sealed-glyph,
  .seal-imprint {
    animation: none !important;
  }

  .paper-slot,
  .cell,
  .hanger {
    transition: none;
  }

  .paper-thread {
    display: none;
  }
}
</style>
