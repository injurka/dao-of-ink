<script setup lang="ts">
import type { DictionaryStructureKind } from '@dao-of-ink/data'
import type { PopoverPlacement } from '../lib/popover-placement'
import { useEventListener, useResizeObserver } from '@vueuse/core'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { getCharacterById, resolvePopoverCharacterInfo } from '../lib/character-popover-data'
import { computePopoverPlacement } from '../lib/popover-placement'
import { useCharacterPopover } from '../model/use-character-popover'

const inventory = useInventoryStore()
const research = useResearchStore()
const ui = useUiStore()
const popover = useCharacterPopover()
const popoverRef = useTemplateRef<HTMLElement>('popoverRef')

const placement = ref<PopoverPlacement | null>(null)
const structureToneClasses: Record<DictionaryStructureKind, string> = {
  'pictograph': 'border-emerald-300/30 bg-emerald-400/12 text-emerald-200',
  'ideograph': 'border-sky-300/30 bg-sky-400/12 text-sky-200',
  'compound-ideograph': 'border-amber-300/30 bg-amber-400/12 text-amber-200',
  'phonosemantic': 'border-purple-300/35 bg-purple-400/14 text-purple-200',
}

const info = computed(() => {
  const id = popover.activeCharacterId.value

  if (!id)
    return null

  const character = getCharacterById(id)
  const canStudyScroll = character ? research.canStudyCharacterScroll(character) : false

  return resolvePopoverCharacterInfo({
    characterId: id,
    unlockedCharacters: inventory.unlockedCharacters,
    isCampaignComplete: inventory.isCampaignComplete,
    canStudyScroll,
  })
})
const shelfQuantity = computed(() => {
  if (!info.value?.isUnlocked)
    return 0

  return inventory.quantity(info.value.character.id)
})
const popoverStyle = computed(() => {
  if (!placement.value)
    return { opacity: '0', left: '0px', top: '0px' }

  return {
    left: `${placement.value.left}px`,
    top: `${placement.value.top}px`,
  }
})

watch([() => popover.activeCharacterId.value, () => popover.anchorElement.value], () => {
  if (!popover.isOpen.value) {
    placement.value = null

    return
  }

  updatePosition()
}, { flush: 'post' })
watch(() => ui.currentScreen, (screen, previous) => {
  if (popover.isOpen.value)
    popover.close()

  popover.restoreReturnFocus(screen, previous)
}, { flush: 'post' })
watch(() => ui.isNavigationLocked, (locked) => {
  if (locked && popover.isOpen.value)
    popover.close()
})

function updatePosition() {
  const anchor = popover.anchorElement.value
  const card = popoverRef.value

  if (!anchor || !card)
    return

  if (!anchor.isConnected) {
    popover.close()

    return
  }

  const rect = anchor.getBoundingClientRect()

  if (rect.width === 0 && rect.height === 0) {
    popover.close()

    return
  }

  if (rect.bottom < 0 || rect.top > window.innerHeight) {
    popover.close()

    return
  }

  placement.value = computePopoverPlacement(rect, { width: card.offsetWidth || 244, height: card.offsetHeight || 180 }, { width: window.innerWidth, height: window.innerHeight })
}
function handlePointerDownOutside(event: PointerEvent) {
  if (!popover.isOpen.value)
    return

  const target = event.target

  if (!(target instanceof Element))
    return

  if (popoverRef.value?.contains(target))
    return

  if (target.closest('[data-dictionary-glyph]'))
    return

  popover.close()
}
function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !popover.isOpen.value)
    return

  event.preventDefault()
  event.stopPropagation()
  popover.close({ restoreFocus: true })
}
function handleScroll(event: Event) {
  if (!popover.isOpen.value)
    return

  if (event.target instanceof Node && popoverRef.value?.contains(event.target))
    return

  updatePosition()
}

useResizeObserver(popoverRef, () => {
  if (popover.isOpen.value)
    updatePosition()
})
useEventListener(window, 'resize', updatePosition)
useEventListener(
  window,
  'scroll',
  handleScroll,
  { capture: true, passive: true },
)
useEventListener(
  window,
  'pointerdown',
  handlePointerDownOutside,
  { capture: true },
)
useEventListener(window, 'keydown', handleKeydown)
</script>

<template>
  <Teleport to="#game-overlays" defer>
    <Transition name="glyph-popover">
      <section
        v-if="popover.isOpen.value && info"
        ref="popoverRef"
        role="dialog"
        :aria-label="`Справка о знаке ${info.character.char}`"
        class="glyph-popover pointer-events-auto fixed w-[min(15.25rem,calc(100vw-1rem))] rounded-xl border border-amber-300/38 bg-gradient-to-b from-[#241a11]/98 to-[#17100a]/98 text-stone-100 shadow-[0_18px_42px_rgba(0,0,0,0.74),0_0_16px_rgba(245,158,11,0.14),inset_0_1px_0_rgba(255,236,195,0.14)] backdrop-blur-md"
        :style="popoverStyle"
      >
        <div class="max-h-[calc(100dvh-1rem)] space-y-2 overflow-y-auto overscroll-contain p-2.5">
          <!-- Header: Glyph Tile + Translation + Pinyin + Audio -->
          <div class="flex items-start gap-2">
            <div
              class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 text-[1.4rem] font-bold leading-none shadow-inner"
              :class="info.isVisible
                ? 'border-[#b78952] bg-gradient-to-b from-[#f7e8c6] to-[#e4c890] text-[#351a08]'
                : 'border-amber-200/25 bg-[#2a1f16] text-amber-200/85'"
              lang="zh-Hans"
            >
              {{ info.character.char }}
              <span
                v-if="!info.isVisible"
                class="i-mdi-lock-outline absolute -bottom-1 -right-1 rounded-full border border-amber-200/30 bg-[#1a120c] p-0.5 text-[8px] text-amber-200/90"
                aria-hidden="true"
              />
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-1">
                <h4 class="m-0 text-[11px] font-bold leading-snug text-amber-50">
                  {{ info.isVisible ? info.character.translation : 'Неизвестный знак' }}
                </h4>
                <div class="flex shrink-0 items-center gap-0.5">
                  <button
                    v-if="popover.canGoBack.value"
                    type="button"
                    class="inline-flex h-5 w-5 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-white/10 hover:text-amber-100"
                    aria-label="Назад к предыдущему знаку"
                    @click="popover.goBack()"
                  >
                    <span class="i-mdi-arrow-left text-xs" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    class="inline-flex h-5 w-5 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-white/10 hover:text-amber-100"
                    aria-label="Закрыть справку о знаке"
                    @click="popover.close({ restoreFocus: true })"
                  >
                    <span class="i-mdi-close text-xs" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div v-if="info.isVisible" class="mt-0.5 flex flex-wrap items-center gap-1">
                <span
                  class="rounded border border-amber-300/35 bg-amber-400/15 px-1.25 py-0.5 font-mono text-[10px] font-semibold leading-none text-amber-200"
                  lang="zh-Latn-pinyin"
                >
                  {{ info.formattedPinyin }}
                </span>
                <KitSpeakBtn
                  :text="info.character.char"
                  :character-id="info.character.id"
                  size="xs"
                />
              </div>
              <p v-else class="m-0 mt-0.5 text-[9.5px] text-stone-400">
                Ещё не открыт в Книге Дао
              </p>
            </div>
          </div>

          <!-- Compact Meta Pills -->
          <div v-if="info.isVisible" class="flex flex-wrap items-center gap-1 text-[8.5px]">
            <span class="rounded border border-white/10 bg-black/30 px-1.25 py-0.25 font-mono text-stone-300">
              {{ info.hskLabel }}
            </span>
            <span class="rounded border border-white/10 bg-black/30 px-1.25 py-0.25 text-stone-300">
              {{ info.strokeLabel }}
            </span>
            <span
              v-if="info.structureBadge"
              class="inline-flex items-center gap-0.75 rounded border px-1.25 py-0.25 font-medium"
              :class="structureToneClasses[info.structureBadge.kind]"
            >
              <span>{{ info.structureBadge.label }}</span>
              <span lang="zh-Hans" class="opacity-80">{{ info.structureBadge.chinese }}</span>
            </span>
          </div>

          <!-- Tone Contour Row -->
          <div v-if="info.isVisible && info.tones.length" class="space-y-0.75 rounded-lg border border-amber-200/12 bg-black/28 px-2 py-1">
            <div v-for="reading in info.tones" :key="reading.syllable" class="flex items-center gap-2">
              <svg
                v-if="reading.path"
                viewBox="0 0 48 26"
                class="h-4.5 w-8.5 shrink-0 text-amber-300"
                aria-hidden="true"
              >
                <path
                  d="M2 4 H46 M2 9.5 H46 M2 15 H46 M2 20.5 H46 M2 24 H46"
                  stroke="currentColor"
                  stroke-opacity=".18"
                  stroke-dasharray="2 2.5"
                />
                <path
                  :d="reading.path"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                />
              </svg>
              <div class="min-w-0 text-[9.5px] leading-snug">
                <span v-if="info.tones.length > 1" class="mr-1 font-mono font-semibold text-amber-200" lang="zh-Latn-pinyin">
                  {{ reading.syllable }}
                </span>
                <span class="font-semibold text-amber-100">
                  {{ reading.tone === 5 ? 'Нейтральный тон' : `Тон ${reading.tone}` }}
                </span>
                <span v-if="reading.tone !== 5" class="text-stone-300">
                  · {{ reading.label }}
                </span>
                <span v-if="reading.values" class="ml-0.75 font-mono text-[8.5px] text-stone-400">
                  ({{ reading.values }})
                </span>
              </div>
            </div>
          </div>

          <!-- Keys / Radicals / Base Radical Etymology -->
          <div v-if="info.keys.length" class="space-y-1">
            <div class="flex items-center gap-1 text-[8.5px] font-semibold uppercase tracking-wider text-amber-200/85">
              <span class="i-mdi-shape-outline text-[10px]" aria-hidden="true" />
              <span>{{ info.isVisible ? 'Ключи и состав' : 'Ключи для свитка' }}</span>
            </div>
            <div class="flex flex-wrap gap-1">
              <template v-for="(keyItem, index) in info.keys" :key="`${keyItem.glyph}-${index}`">
                <button
                  v-if="keyItem.characterId"
                  type="button"
                  class="flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-left transition-colors"
                  :class="keyItem.isUnlocked
                    ? 'border-amber-200/20 bg-amber-400/8 hover:border-amber-300/50 hover:bg-amber-400/14'
                    : 'border-dashed border-white/12 bg-black/25 hover:border-amber-200/35'"
                  @click="popover.inspectKey(keyItem.characterId)"
                >
                  <span lang="zh-Hans" class="text-xs font-bold leading-none text-amber-100">{{ keyItem.glyph }}</span>
                  <span v-if="keyItem.translation" class="flex flex-col text-[8.5px] leading-tight">
                    <span class="font-medium text-stone-200">{{ keyItem.translation }}</span>
                    <span class="flex items-center gap-0.75 text-stone-400">
                      <span v-if="keyItem.pinyin" lang="zh-Latn-pinyin" class="font-mono">{{ keyItem.pinyin }}</span>
                      <span v-if="keyItem.role === 'semantic'" class="text-emerald-300/90">· смысл</span>
                      <span v-else-if="keyItem.role === 'phonetic'" class="text-purple-300/90">· звук</span>
                    </span>
                  </span>
                  <span
                    v-if="!keyItem.isUnlocked"
                    class="i-mdi-lock-outline shrink-0 text-[9px] text-stone-400"
                    aria-hidden="true"
                  />
                </button>
                <span
                  v-else
                  lang="zh-Hans"
                  class="rounded-md border border-white/10 bg-black/25 px-1.5 py-0.5 text-xs font-bold leading-none text-amber-100"
                >
                  {{ keyItem.glyph }}
                </span>
              </template>
            </div>
          </div>

          <div v-else-if="info.isVisible && (info.themeGroupName || info.briefNote)" class="space-y-0.75">
            <div class="flex items-center gap-1 text-[8.5px] font-semibold uppercase tracking-wider text-amber-200/85">
              <span class="i-mdi-compass-outline text-[10px]" aria-hidden="true" />
              <span>Базовый ключ{{ info.themeGroupName ? ` · ${info.themeGroupName}` : '' }}</span>
            </div>
            <p v-if="info.briefNote" class="m-0 line-clamp-2 text-[9.5px] leading-snug text-stone-300">
              {{ info.briefNote }}
            </p>
          </div>

          <p
            v-if="!info.isVisible"
            class="m-0 rounded-md border border-dashed border-white/12 bg-black/25 px-2 py-1 text-[9.5px] leading-snug text-stone-300"
          >
            {{ info.lockedHint }}
          </p>

          <!-- Footer Action: Open in Book of Dao -->
          <div class="flex items-center justify-between gap-1.5 border-t border-amber-200/12 pt-1.5">
            <span
              v-if="shelfQuantity > 0"
              class="shrink-0 rounded border border-emerald-400/20 bg-emerald-500/12 px-1.25 py-0.5 font-mono text-[8.5px] font-semibold text-emerald-300"
            >
              На полке ×{{ shelfQuantity }}
            </span>
            <button
              type="button"
              class="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-300/45 bg-gradient-to-b from-amber-400/26 to-amber-500/14 px-2.5 py-1 text-[10px] font-semibold text-amber-100 shadow-[inset_0_1px_0_rgba(255,244,214,0.2)] transition-all hover:border-amber-300/70 hover:from-amber-400/36 hover:to-amber-500/22 active:scale-97"
              :class="shelfQuantity > 0 ? 'ml-auto' : 'w-full'"
              @click="popover.openInBook()"
            >
              <span class="i-mdi-book-open-page-variant-outline text-xs" aria-hidden="true" />
              <span>{{ shelfQuantity > 0 ? 'В Книгу Дао' : 'Перейти в Книгу Дао' }}</span>
              <span class="i-mdi-arrow-right text-xs" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </Transition>
  </Teleport>
</template>

<style scoped>
.glyph-popover-enter-active {
  transition:
    opacity 150ms ease-out,
    transform 150ms ease-out;
}

.glyph-popover-leave-active {
  transition:
    opacity 110ms ease-in,
    transform 110ms ease-in;
}

@media (prefers-reduced-motion: no-preference) {
  .glyph-popover-enter-from,
  .glyph-popover-leave-to {
    opacity: 0;
    transform: translateY(4px) scale(0.98);
  }
}

@media (prefers-reduced-motion: reduce) {
  .glyph-popover-enter-active,
  .glyph-popover-leave-active {
    transition: none;
  }
}
</style>
