<script setup lang="ts">
import type { SpellFormulaId } from '@dao-of-ink/domain'
import { buildFormulaGuide } from '@dao-of-ink/domain'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

const emit = defineEmits<{
  close: []
  select: [formulaId: SpellFormulaId | null]
  pickUp: [event: PointerEvent, formulaId: SpellFormulaId | null, glyph: string]
}>()

const inventory = useInventoryStore()
const amulet = useAmuletStore()

const activeTab = ref<'amulets' | 'formulas' | 'phrases' | 'journal'>('formulas')
const showAllPhrases = ref(false)

const phraseGuides = computed(() =>
  amulet.ownedFormulas.map(formula => buildFormulaGuide(formula, {
    knownCharacterIds: showAllPhrases.value && inventory.isCampaignComplete ? undefined : inventory.unlockedCharacters,
    phraseLimit: 2,
  })))

const panelTitle = computed(() => {
  if (activeTab.value === 'phrases')
    return 'Книга фраз'

  if (activeTab.value === 'journal')
    return 'Журнал фраз'

  return activeTab.value === 'amulets' ? 'Готовые' : 'Формулы'
})

watch(() => inventory.isCampaignComplete, (complete) => {
  if (!complete)
    showAllPhrases.value = false
})

watch(() => inventory.craftedAmulets.length, (count) => {
  if (!count && activeTab.value === 'amulets')
    activeTab.value = 'formulas'
})
</script>

<template>
  <aside id="amulet-formulas" aria-label="Готовые амулеты и формулы" class="game-side-panel">
    <div class="game-side-panel-header">
      <div class="flex items-center justify-between gap-2">
        <h2 class="m-0 text-sm font-semibold text-amber-100">
          {{ panelTitle }}
        </h2>
        <button
          type="button"
          class="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-white/10"
          aria-label="Закрыть формулы"
          @click="emit('close')"
        >
          <span class="i-mdi-close" aria-hidden="true" />
        </button>
      </div>

      <div
        class="mt-2 flex gap-1 rounded-xl border border-white/8 bg-black/25 p-1"
        role="group"
        aria-label="Раздел амулетов"
      >
        <button
          v-if="inventory.craftedAmulets.length > 0"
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
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors"
          :class="activeTab === 'phrases' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="activeTab = 'phrases'"
        >
          Фразы
        </button>
        <button
          type="button"
          class="flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors"
          :class="activeTab === 'journal' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          @click="activeTab = 'journal'"
        >
          Журнал
        </button>
      </div>
    </div>

    <KitScrollbar v-if="activeTab === 'amulets'" variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-2 p-3">
        <article
          v-for="item in inventory.craftedAmulets"
          :key="item.id"
          class="rounded-xl border border-amber-200/18 bg-white/[0.03] p-2.5"
        >
          <div class="flex flex-wrap items-start gap-x-2 gap-y-1">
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

    <KitScrollbar v-else-if="activeTab === 'formulas'" variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-3 p-3">
        <div class="relative">
          <button
            type="button"
            class="formula-stencil flex w-full flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2.5 text-left text-xs font-semibold text-amber-50"
            :disabled="amulet.isSealing"
            :aria-pressed="amulet.selectedFormulaId === null"
            @click="emit('select', null)"
            @pointerdown="emit('pickUp', $event, null, '符')"
          >
            <span>Вне урока</span>
            <span class="text-[11px] font-normal text-amber-200">Проверка без награды</span>
          </button>
        </div>
        <article
          v-for="formula in amulet.ownedFormulas"
          :key="formula.id"
          class="relative"
        >
          <button
            type="button"
            class="formula-stencil grid w-full gap-2 px-3 py-2.5 text-left text-amber-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
            :disabled="amulet.isSealing"
            :aria-pressed="amulet.selectedFormulaId === formula.id"
            @click="emit('select', formula.id)"
            @pointerdown="emit('pickUp', $event, formula.id, formula.chineseTitle)"
          >
            <span class="flex flex-wrap items-start gap-x-2 gap-y-1">
              <span class="text-xs font-semibold">{{ formula.id === 'F-svo' ? 'Простая фраза' : formula.title }}</span>
              <span v-if="formula.id === 'F-svo'" class="border border-amber-200/35 px-1 text-[9px] text-amber-200">SVO</span>
              <span class="shrink-0 text-[11px] text-amber-300" lang="zh-Hans">{{ formula.chineseTitle }}</span>
            </span>

            <span class="flex flex-wrap gap-1" aria-hidden="true">
              <span
                v-for="slot in formula.slots"
                :key="slot.index"
                class="grid size-6 place-items-center rounded border border-amber-200/35 bg-[#1a100a] text-xs text-amber-200/85 shadow-[inset_0_2px_3px_#0009]"
                :class="{ 'border-dashed': slot.optional }"
              >
                <span :class="slot.icon" />
              </span>
            </span>

            <span class="flex min-h-6 flex-wrap items-baseline gap-x-1.5 pr-5 leading-snug">
              <span class="text-sm font-bold tracking-wider text-amber-100" lang="zh-Hans">{{ formula.exampleChinese }}</span>
              <span class="text-[11px] text-stone-300">{{ formula.exampleTranslation }}</span>
            </span>
          </button>
          <KitSpeakBtn
            :text="formula.exampleChinese"
            size="xs"
            class="absolute bottom-2.5 right-3"
          />
        </article>
      </div>
    </KitScrollbar>

    <KitScrollbar v-else-if="activeTab === 'phrases'" variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-3 p-3">
        <div class="flex items-center justify-between gap-2">
          <p class="m-0 text-[10px] leading-snug text-stone-400">
            {{ inventory.isCampaignComplete
              ? (showAllPhrases ? 'Справочник: все слова, даже те, чьи знаки ещё не открыты.' : 'Только слова из открытых знаков.')
              : 'Полный справочник откроется после Девятой главы.' }}
          </p>
          <button
            v-if="inventory.isCampaignComplete"
            type="button"
            class="shrink-0 rounded-lg border border-amber-200/25 bg-black/20 px-2 py-1 text-[10px] font-medium text-amber-100 transition-colors hover:bg-amber-200/10"
            @click="showAllPhrases = !showAllPhrases"
          >
            {{ showAllPhrases ? 'Только доступные' : 'Все слова' }}
          </button>
        </div>

        <p v-if="!phraseGuides.length" class="text-xs leading-relaxed text-stone-400">
          Купите первую формулу — и здесь появится пространство фраз: какие слова подходят к каждому гнезду.
        </p>

        <article
          v-for="guide in phraseGuides"
          :key="guide.formulaId"
          class="rounded-xl border border-amber-200/18 bg-white/[0.03] p-2.5"
        >
          <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span class="text-xs font-semibold text-amber-100">{{ guide.title }}</span>
            <span class="text-[10px] text-amber-300" lang="zh-Hans">{{ guide.chineseTitle }}</span>
          </div>

          <div class="mt-1 text-[11px] leading-snug text-stone-300">
            <span class="font-bold text-amber-100" lang="zh-Hans">{{ guide.example.text }}</span>
            · {{ guide.example.translation }}
          </div>

          <ul class="mt-2 grid list-none gap-1.5 p-0">
            <li v-for="slot in guide.slots" :key="slot.slotIndex" class="text-[10px] leading-snug">
              <span class="font-semibold text-stone-200">{{ slot.label }}</span>
              <span class="text-stone-400"> — {{ slot.requirement }}</span>
              <span v-if="slot.suggestions.length" class="mt-0.5 flex flex-wrap gap-1">
                <span
                  v-for="suggestion in slot.suggestions"
                  :key="suggestion.lexemeId"
                  class="inline-flex items-center gap-1 rounded border border-amber-200/15 bg-black/20 px-1 py-0.5 text-[9px] text-stone-300"
                >
                  <b class="font-mono text-amber-100" lang="zh-Hans">{{ suggestion.form }}</b>
                  {{ suggestion.translation }}
                </span>
              </span>
            </li>
          </ul>

          <div v-if="guide.phrases.length" class="mt-2 grid gap-1 border-t border-white/8 pt-1.5">
            <div v-for="phrase in guide.phrases" :key="phrase.text" class="text-[10px] leading-snug text-stone-300">
              <span class="font-mono text-amber-100" lang="zh-Hans">{{ phrase.text }}</span>
              · {{ phrase.translation }}
            </div>
          </div>
        </article>
      </div>
    </KitScrollbar>

    <KitScrollbar v-else variant="ink" class="min-h-0 flex-1">
      <div class="flex flex-col gap-2 p-3">
        <p v-if="!inventory.phraseJournal.length" class="text-xs leading-relaxed text-stone-400">
          Здесь появятся фразы, которые вы собрали в уроках и песочнице. Продажа амулета их не удаляет.
        </p>

        <article
          v-for="entry in inventory.phraseJournal"
          :key="entry.text"
          class="rounded-xl border border-amber-200/18 bg-white/[0.03] p-2.5"
        >
          <div class="flex flex-wrap items-start justify-between gap-1">
            <span class="text-lg font-bold tracking-wider text-amber-100" lang="zh-Hans">{{ entry.text }}</span>
            <span
              class="rounded px-1.5 py-0.5 text-[9px] font-semibold"
              :class="entry.source === 'lesson' ? 'bg-amber-300/20 text-amber-100' : 'bg-stone-400/20 text-stone-300'"
            >
              {{ entry.source === 'lesson' ? 'урок' : 'вне урока' }}
            </span>
          </div>
          <div class="font-mono text-[10px] text-amber-300/90">
            {{ formatPinyin(entry.pinyin) }}
          </div>
          <div class="mt-0.5 text-[11px] leading-snug text-stone-300">
            {{ entry.translation }}
          </div>
          <div class="mt-1 flex items-center justify-between gap-2 border-t border-white/8 pt-1 text-[10px] text-stone-400">
            <span class="truncate">{{ entry.formulaTitle }}</span>
            <span class="shrink-0">
              {{ entry.times }}× ·
              <template v-if="entry.lastDay !== entry.firstDay">день {{ entry.firstDay }}–{{ entry.lastDay }}</template>
              <template v-else>день {{ entry.firstDay }}</template>
            </span>
          </div>
        </article>
      </div>
    </KitScrollbar>
  </aside>
</template>

<style scoped>
.formula-stencil {
  touch-action: none;
  border: 1px solid #926b3b;
  border-radius: 0.4rem;
  background: linear-gradient(165deg, #533820, #302116 72%);
  box-shadow:
    inset 0 1px #ffe2a12b,
    0 2px #150d08;
}

.formula-stencil:hover,
.formula-stencil[aria-pressed='true'] {
  border-color: #e9b86c;
  background: linear-gradient(165deg, #6a4523, #392618 72%);
}

.formula-stencil[aria-pressed='true'] {
  box-shadow:
    inset 0 0 0 1px #e9b86c,
    0 2px #150d08;
}
</style>
