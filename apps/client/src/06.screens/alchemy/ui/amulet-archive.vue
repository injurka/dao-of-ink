<script setup lang="ts">
import type { SpellFormulaId } from '@dao-of-ink/domain'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

interface Props {
  embedded?: boolean
}

withDefaults(defineProps<Props>(), {
  embedded: false,
})

const uiStore = useUiStore()
const inventory = useInventoryStore()
const amulet = useAmuletStore()

const activeTab = ref<'amulets' | 'formulas'>('amulets')

const showFormulas = computed(() => {
  return amulet.ownedFormulas.length > 0
    && (inventory.craftedAmulets.length === 0 || activeTab.value === 'formulas')
})

function goToShop() {
  playUiSound('select')
  uiStore.setScreen('shop')
}

function toggleFormula(formulaId: SpellFormulaId) {
  amulet.selectFormula(amulet.selectedFormulaId === formulaId ? null : formulaId)
  playUiSound('select')
}
</script>

<template>
  <aside
    aria-label="Готовые амулеты и формулы"
    :class="embedded ? 'flex min-h-0 flex-1 flex-col' : 'game-side-panel'"
  >
    <div
      v-if="!embedded || (inventory.craftedAmulets.length > 0 && amulet.ownedFormulas.length > 0)"
      class="game-side-panel-header"
      :class="{ 'py-1.5': embedded }"
    >
      <h2 v-if="!embedded" class="m-0 text-sm font-semibold tracking-wide text-amber-100">
        {{ showFormulas && inventory.craftedAmulets.length === 0 ? 'Формулы' : 'Амулеты' }}
      </h2>

      <div
        v-if="inventory.craftedAmulets.length > 0 && amulet.ownedFormulas.length > 0"
        class="flex gap-1 rounded-xl border border-white/8 bg-black/25 p-1"
        :class="embedded ? 'mt-0' : 'mt-3'"
        role="group"
        aria-label="Раздел амулетов"
      >
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors"
          :class="activeTab === 'amulets' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="activeTab = 'amulets'"
        >
          Готовые
        </button>
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors"
          :class="activeTab === 'formulas' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="activeTab = 'formulas'"
        >
          Формулы
        </button>
      </div>
    </div>

    <KitScrollbar v-if="!showFormulas" variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-2 p-3">
        <article
          v-for="item in inventory.craftedAmulets"
          :key="item.id"
          class="rounded-xl border border-amber-200/18 bg-white/[0.03] p-2.5"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-lg font-bold tracking-wider text-amber-100">
                  {{ item.text }}
                </span>
                <span
                  v-if="item.withoutStencil"
                  class="rounded bg-rose-500/25 px-1.5 py-0.25 font-mono text-[9px] font-bold text-rose-100"
                  title="Собрано по памяти без трафарета — двойная цена"
                >
                  ×2
                </span>
              </div>
              <div class="font-mono text-[10px] text-amber-300/90">
                {{ formatPinyin(item.pinyin) }}
              </div>
              <div class="mt-0.5 truncate text-[11px] text-stone-300">
                {{ item.translation }}
              </div>
            </div>

            <KitSpeakBtn :text="item.text" size="xs" />
          </div>

          <div class="mt-2 flex items-center justify-between gap-2 border-t border-white/8 pt-1.5 text-[10px]">
            <span class="text-stone-400">{{ item.formulaTitle }}</span>
            <span class="inline-flex items-center gap-0.5 font-mono font-semibold text-amber-200">
              <span class="i-mdi-circle-multiple text-xs text-amber-300" aria-hidden="true" />
              ~{{ item.baseValueCopper }}
            </span>
          </div>
        </article>
      </div>
    </KitScrollbar>

    <KitScrollbar v-else variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-2.5 p-3">
        <article
          v-for="formula in amulet.ownedFormulas"
          :key="formula.id"
          class="rounded-xl border border-amber-300/30 bg-amber-400/[0.05] p-3"
        >
          <div class="flex items-center justify-between gap-2">
            <h3 class="m-0 text-xs font-semibold text-amber-100">
              {{ formula.title }}
            </h3>
            <span class="font-mono text-[11px] text-amber-300/80">
              {{ formula.chineseTitle }}
            </span>
          </div>
          <p class="m-0 mt-1 text-[11px] leading-snug text-stone-400">
            {{ formula.note }}
          </p>
          <div class="mt-2 flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-black/30 px-2 py-1 text-[11px]">
            <div>
              <span class="font-semibold text-amber-100">{{ formula.exampleChinese }}</span>
              <span class="ml-1.5 text-[10px] text-stone-400">{{ formula.exampleTranslation }}</span>
            </div>
            <KitSpeakBtn :text="formula.exampleChinese" size="xs" />
          </div>
          <div class="mt-2 flex justify-end">
            <button
              type="button"
              class="rounded-lg border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-medium text-amber-100 transition-colors hover:bg-amber-400/25"
              @click="toggleFormula(formula.id)"
            >
              {{ amulet.selectedFormulaId === formula.id ? 'Снять трафарет' : 'Наложить трафарет' }}
            </button>
          </div>
        </article>
      </div>
    </KitScrollbar>

    <div v-if="inventory.craftedAmulets.length > 0" class="shrink-0 border-t border-white/8 bg-black/25 p-2.5">
      <button
        type="button"
        class="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/14 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/24"
        @click="goToShop"
      >
        <span class="i-mdi-storefront-outline text-sm text-amber-300" aria-hidden="true" />
        <span>Отнести амулеты в Лавку</span>
      </button>
    </div>
  </aside>
</template>
