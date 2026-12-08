<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { CraftedAmulet } from '@dao-of-ink/domain'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSegmentedControl from '~/01.kit/kit-segmented-control/ui/kit-segmented-control.vue'
import KitSegmentedOption from '~/01.kit/kit-segmented-control/ui/kit-segmented-option.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'

const emit = defineEmits<{
  (event: 'pointerdownTablet', pointerEvent: PointerEvent, item: CharacterData): void
  (event: 'picked'): void
}>()

const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const shop = useShopStore()

const tierFilter = ref<'all' | 'primitives' | 'composites' | 'amulets'>('all')
const filters = [
  { id: 'all', label: 'Все' },
  { id: 'primitives', label: 'Ключи' },
  { id: 'composites', label: 'Сложн.' },
  { id: 'amulets', label: 'Амулеты' },
] as const

const visibleFilters = computed(() => onboarding.isAmuletUnlocked
  ? filters
  : filters.filter(filter => filter.id !== 'amulets'))
const canOfferNow = computed(() => shop.activeSection === 'counter' && Boolean(shop.currentVisitor) && !shop.isBusy)
const filteredItems = computed(() => {
  if (tierFilter.value === 'amulets')
    return []

  return inventory.entries.filter((item) => {
    if (tierFilter.value === 'primitives' && item.tier !== 0)
      return false

    if (tierFilter.value === 'composites' && item.tier === 0)
      return false

    return true
  })
})

watch(() => onboarding.isAmuletUnlocked, (unlocked) => {
  if (!unlocked && tierFilter.value === 'amulets')
    tierFilter.value = 'all'
}, { immediate: true })

function handleClickTablet(item: CharacterData) {
  if (!canOfferNow.value)
    return

  const placed = shop.placeOnCounter(item.id)
  playUiSound(placed ? 'place' : 'remove')

  if (placed)
    emit('picked')
}
function handleClickAmulet(amulet: CraftedAmulet) {
  if (!canOfferNow.value)
    return

  const placed = shop.placeAmuletOnCounter(amulet.id)
  playUiSound(placed ? 'place' : 'remove')

  if (placed)
    emit('picked')
}
</script>

<template>
  <aside
    aria-label="Мои предметы — полка талисманов"
    class="game-side-panel"
  >
    <header class="shop-shelf-header game-side-panel-header">
      <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
        Мои предметы
      </h2>
      <KitSegmentedControl
        class="mt-2 grid text-[11px]"
        :class="onboarding.isAmuletUnlocked ? 'grid-cols-[repeat(3,minmax(0,1fr))_minmax(max-content,1fr)]' : 'grid-cols-3'"
        aria-label="Категории талисманов"
      >
        <KitSegmentedOption
          v-for="filter in visibleFilters"
          :key="filter.id"
          :selected="tierFilter === filter.id"
          @click="tierFilter = filter.id"
        >
          {{ filter.label }}
          <span v-if="filter.id === 'amulets' && inventory.craftedAmulets.length > 0" class="font-mono text-rose-300">
            {{ inventory.craftedAmulets.length }}
          </span>
        </KitSegmentedOption>
      </KitSegmentedControl>
    </header>

    <KitScrollbar variant="ink" class="min-h-0 flex-1">
      <div v-if="!inventory.isLoaded" class="p-5 text-center text-xs text-amber-200/80">
        Открываем полки…
      </div>

      <!-- Crafted Amulets List -->
      <div v-else-if="tierFilter === 'amulets'" class="flex flex-col gap-2 p-3">
        <button
          v-for="amulet in inventory.craftedAmulets"
          :key="amulet.id"
          type="button"
          :disabled="!canOfferNow"
          class="flex items-center justify-between gap-2 rounded-xl border p-2 text-left transition-colors disabled:opacity-55"
          :class="shop.counterAmuletId === amulet.id
            ? 'border-rose-400/70 bg-rose-500/16'
            : 'border-white/10 bg-white/[0.03] enabled:hover:border-amber-300/45 enabled:hover:bg-amber-300/8'"
          @click="handleClickAmulet(amulet)"
        >
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="text-base font-bold tracking-wider text-amber-100">{{ amulet.text }}</span>
              <span v-if="amulet.withoutStencil" class="rounded bg-rose-500/30 px-1 py-0.25 font-mono text-[9px] font-bold text-rose-100">
                ×2
              </span>
            </div>
            <div class="truncate text-[10px] text-amber-300/85">
              {{ formatPinyin(amulet.pinyin) }}
            </div>
            <div class="truncate text-[10px] text-stone-400">
              {{ amulet.formulaTitle }}
            </div>
          </div>
          <span class="shrink-0 font-mono text-[10px] text-amber-200">
            ~{{ amulet.baseValueCopper }}
          </span>
        </button>

        <div v-if="inventory.craftedAmulets.length === 0" class="flex flex-col items-center gap-2 p-4 text-center text-[11px] text-stone-400">
          <span class="i-mdi-script-text-outline text-xl text-rose-300/75" aria-hidden="true" />
          <p class="m-0 leading-snug">
            Запечатанных амулетов пока нет — соберите предложение в разделе «Алхимия → Амулеты».
          </p>
        </div>
      </div>

      <div v-else-if="filteredItems.length > 0" class="grid grid-cols-2 gap-2 p-3">
        <KitCharacterCard
          v-for="item in filteredItems"
          :key="item.id"
          :char="item.char"
          :pinyin="formatPinyin(item.pinyin)"
          :disabled="item.available <= 0 || !canOfferNow"
          :selected="shop.counterTabletId === item.id"
          :data-coach="item.id === 'C-lin' ? 'shop-tablet-lin' : undefined"
          class="min-h-12"
          @click="handleClickTablet(item)"
          @pointerdown="item.available > 0 && canOfferNow && emit('pointerdownTablet', $event, item)"
        >
          <span :aria-label="`В запасе ${item.available}`" class="whitespace-nowrap font-mono text-emerald-300">×{{ item.available }}</span>
        </KitCharacterCard>
      </div>

      <div v-else class="flex flex-col items-center gap-2 p-4 text-center text-[11px] text-stone-400">
        <span class="i-mdi-brush-variant text-xl text-amber-300/75" aria-hidden="true" />
        <p class="m-0 leading-snug">
          {{ inventory.entries.length === 0 ? 'Полки пусты — напишите знаки в каллиграфии.' : 'В этой категории пока нет знаков.' }}
        </p>
      </div>
    </KitScrollbar>
  </aside>
</template>

<style scoped>
@media (max-height: 540px) {
  .shop-shelf-header {
    padding-block: 0.5rem;
  }
}
</style>
