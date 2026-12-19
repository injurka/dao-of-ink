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
import CharacterPickerDetail from '~/05.widgets/character-picker/ui/character-picker-detail.vue'
import CharacterPicker from '~/05.widgets/character-picker/ui/character-picker.vue'

interface Props {
  hideHints?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  hideHints: false,
})

const emit = defineEmits<{
  (event: 'pointerdownTablet', pointerEvent: PointerEvent, item: CharacterData): void
  (event: 'pointerdownAmulet', pointerEvent: PointerEvent, item: CraftedAmulet): void
  (event: 'picked'): void
}>()

const section = defineModel<'signs' | 'amulets'>('section', { required: true })

const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const shop = useShopStore()

const showAmulets = computed(() => !props.hideHints && onboarding.isAmuletUnlocked && section.value === 'amulets')
const canOfferNow = computed(() => Boolean(shop.currentVisitor) && !shop.visitResult && !shop.isBusy)
const canTransferTablet = computed(() => canOfferNow.value || Boolean(shop.barterOffer))
const canTransferAmulet = computed(() => canOfferNow.value && !onboarding.isTutorialActive)
const offeredCharacter = computed(() => inventory.entries.find(item => item.id === shop.counterTabletId))

watch(() => onboarding.isAmuletUnlocked, (unlocked) => {
  if (!unlocked)
    section.value = 'signs'
}, { immediate: true })

function handleClickTablet(item: CharacterData) {
  if (!canTransferTablet.value)
    return

  const placed = shop.barterOffer ? shop.placeBarterTablet(item.id) : shop.placeOnCounter(item.id)
  playUiSound(placed ? 'place' : 'remove')

  if (placed)
    emit('picked')
}
function handleClickAmulet(amulet: CraftedAmulet) {
  if (!canTransferAmulet.value)
    return

  const placed = shop.placeAmuletOnCounter(amulet.id)
  playUiSound(placed ? 'place' : 'remove')

  if (placed)
    emit('picked')
}
</script>

<template>
  <aside
    aria-label="Мои предметы"
    data-coach="shop-shelf"
    class="game-side-panel"
  >
    <header
      v-if="onboarding.isAmuletUnlocked && !hideHints"
      class="shop-shelf-header shrink-0 px-4 pt-2.5"
      :class="{ 'game-panel-header pb-2.5': showAmulets }"
    >
      <KitSegmentedControl class="grid grid-cols-2 text-[11px]" aria-label="Категории предметов">
        <KitSegmentedOption :selected="!showAmulets" @click="section = 'signs'">
          Знаки
        </KitSegmentedOption>
        <KitSegmentedOption :selected="showAmulets" @click="section = 'amulets'">
          Амулеты
          <span v-if="inventory.craftedAmulets.length" class="font-mono text-rose-300">{{ inventory.craftedAmulets.length }}</span>
        </KitSegmentedOption>
      </KitSegmentedControl>
    </header>

    <KitScrollbar v-if="showAmulets" variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-2 p-3">
        <button
          v-for="amulet in inventory.craftedAmulets"
          :key="amulet.id"
          type="button"
          :disabled="!canTransferAmulet"
          class="flex items-center justify-between gap-2 rounded-xl border p-2 text-left transition-colors disabled:opacity-55 enabled:cursor-grab"
          :class="[
            canTransferAmulet && 'touch-none',
            shop.counterAmuletId === amulet.id
              ? 'border-rose-400/70 bg-rose-500/16'
              : 'border-white/10 bg-white/[0.03] enabled:hover:border-amber-300/45 enabled:hover:bg-amber-300/8',
          ]"
          @click="handleClickAmulet(amulet)"
          @pointerdown="canTransferAmulet && emit('pointerdownAmulet', $event, amulet)"
        >
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="amulet-glyph text-base font-bold tracking-wider text-amber-100" lang="zh-Hans">{{ amulet.text }}</span>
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
            Запечатанных амулетов пока нет — соберите предложение в разделе «Амулеты».
          </p>
        </div>
      </div>
    </KitScrollbar>
    <CharacterPicker
      v-else
      class="shop-shelf-picker"
      scope="shop"
      :entries="inventory.entries"
      :hide-controls="onboarding.hideShopShelfControls || hideHints"
    >
      <template v-if="offeredCharacter && !hideHints" #detail>
        <CharacterPickerDetail :character="offeredCharacter" />
      </template>
      <template #tile="{ item }">
        <KitCharacterCard
          layout="compact"
          :char="item.char"
          :pinyin="hideHints ? '···' : formatPinyin(item.pinyin)"
          :quantity="item.available"
          :disabled="item.available <= 0 || !canTransferTablet || (shop.barterOffer !== null && shop.findBarterSlot(item.id) < 0)"
          :class="item.available > 0 && canTransferTablet && (shop.barterOffer === null || shop.findBarterSlot(item.id) >= 0) ? 'touch-none enabled:cursor-grab' : undefined"
          :selected="shop.counterTabletId === item.id"
          :data-coach="item.id === 'R-shui' ? 'shop-tablet-shui' : item.id === 'R-ri' ? 'shop-tablet-sun' : undefined"
          @click="handleClickTablet(item)"
          @pointerdown="item.available > 0 && canTransferTablet && emit('pointerdownTablet', $event, item)"
        />
      </template>
      <template #empty>
        {{ inventory.isLoaded ? 'Полки пусты. Напишите знаки в Каллиграфии.' : 'Открываем полки…' }}
      </template>
    </CharacterPicker>
  </aside>
</template>

<style scoped>
.game-side-panel {
  background: linear-gradient(120deg, #332113e8, #18110df2 70%);
}

.shop-shelf-header + .shop-shelf-picker :deep(.picker-header) {
  padding-top: 0.4rem;
  background: none;
}

@media (max-height: 540px) {
  .shop-shelf-header {
    padding-inline: 0.625rem;
    padding-top: 0.4rem;
  }
}
</style>
