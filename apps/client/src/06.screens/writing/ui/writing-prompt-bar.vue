<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { WRITING_ECONOMY } from '@dao-of-ink/domain'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'

interface Props {
  isSrsMode: boolean
  isPracticeMode?: boolean
  isShiftBonus?: boolean
  shiftBonusCount?: number
  srsCharacter: CharacterData | null
  srsMasteryLabel: string
  hearts: number
  selectedFreeCharacter: CharacterData | null
  isSrsRetry?: boolean
  isGuidedRetry?: boolean
  hasNextSrsCharacter?: boolean
  isRecognizing?: boolean
  waiveInk?: boolean
  guidedTablets?: number
  showShopCta?: boolean
  embedded?: boolean
}

withDefaults(defineProps<Props>(), {
  isPracticeMode: false,
  isShiftBonus: false,
  shiftBonusCount: 0,
  isSrsRetry: false,
  isRecognizing: false,
  waiveInk: false,
  showShopCta: false,
  embedded: false,
})
const emit = defineEmits<{
  dontKnow: []
  skip: []
  goToShop: []
  switchToFree: []
  startBonusSrs: []
  clearSelection: []
}>()
</script>

<template>
  <div
    class="writing-prompt-bar flex items-center justify-between gap-2.5"
    :class="[
      embedded
        ? 'border-b border-white/8 bg-black/24 px-2.5 py-1.5'
        : 'min-h-[3.75rem] rounded-2xl border border-amber-200/18 bg-[#18130e]/82 px-3.5 py-1.5 shadow-[0_12px_30px_rgba(3,8,20,0.45)] backdrop-blur-md',
      { 'flex-wrap': isSrsMode && !srsCharacter },
    ]"
  >
    <!-- SRS Active Prompt -->
    <template v-if="isSrsMode && srsCharacter">
      <div class="flex min-w-0 flex-1 items-center gap-2.5">
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/25 bg-[#251b13] text-lg font-bold leading-none text-amber-300/90"
          lang="zh"
        >
          {{ isSrsRetry ? srsCharacter.char : '?' }}
        </div>

        <div class="min-w-0">
          <div class="flex min-h-6 items-center gap-1.5">
            <strong class="truncate text-sm font-semibold text-amber-100">
              {{ srsCharacter.translation }}
            </strong>
            <span
              class="shrink-0 font-mono text-xs text-amber-300/90"
              lang="zh-Latn-pinyin"
            >
              {{ formatPinyin(srsCharacter.pinyin) }}
            </span>
            <KitSpeakBtn :text="srsCharacter.char" size="xs" />
            <span class="hidden shrink-0 items-center rounded border border-white/12 sm:inline-flex bg-white/6 px-1.5 py-0.5 text-[9px] font-medium leading-none text-stone-300/90">
              {{ srsMasteryLabel }}
            </span>
          </div>
          <div class="mt-0.5 truncate text-[11px] leading-4 text-emerald-300/90">
            <template v-if="isGuidedRetry">
              Запомните образец
            </template>
            <template v-else-if="isSrsRetry">
              По образцу · +{{ WRITING_ECONOMY.epiphanyTabletReward }} табл.
            </template>
            <template v-else-if="isShiftBonus">
              Доп. смена · +{{ WRITING_ECONOMY.shiftBonusTabletReward }} табл.
            </template>
            <template v-else>
              +{{ WRITING_ECONOMY.memoryTabletReward }} табл. · +{{ WRITING_ECONOMY.memoryReputationReward }} Дао
            </template>
          </div>
        </div>
      </div>

      <button
        v-if="!isSrsRetry"
        :disabled="isRecognizing"
        type="button"
        class="min-h-8 shrink-0 rounded-xl border border-white/12 bg-black/30 px-2 text-xs text-stone-300 transition-colors hover:border-amber-200/35 hover:text-amber-100 disabled:opacity-50"
        title="Открыть образец за одно сердечко"
        @click="emit('dontKnow')"
      >
        Не знаю
      </button>
      <button
        v-else-if="!isGuidedRetry"
        :disabled="isRecognizing"
        type="button"
        class="min-h-8 shrink-0 rounded-xl border border-white/12 bg-black/30 px-2 text-xs text-stone-300 transition-colors hover:border-amber-200/35 hover:text-amber-100 disabled:opacity-50"
        title="Пропустить знак без траты туши"
        @click="emit('skip')"
      >
        {{ hasNextSrsCharacter ? 'Следующее слово' : 'Пропустить' }}
      </button>
    </template>

    <!-- SRS Complete -->
    <template v-else-if="isSrsMode">
      <div class="flex min-w-32 flex-1 items-center">
        <div class="min-w-0">
          <div
            class="flex min-h-6 items-center text-xs font-semibold"
            :class="hearts === 0 ? 'text-rose-200' : 'text-emerald-200'"
          >
            {{ hearts === 0 ? 'Сердечки закончились' : 'Утренняя практика завершена' }}
          </div>
          <div class="mt-0.5 truncate text-[11px] leading-4 text-stone-400">
            {{ hearts === 0 ? 'Пополнятся на рассвете.' : 'В очереди больше нет знаков.' }}
          </div>
        </div>
      </div>

      <div class="flex flex-wrap shrink-0 items-center gap-1.5">
        <button
          v-if="hearts > 0 && shiftBonusCount > 0"
          type="button"
          class="rounded-xl border border-emerald-400/40 bg-emerald-500/18 px-2.5 py-1 text-xs font-medium text-emerald-100 transition-colors hover:bg-emerald-500/28"
          @click="emit('startBonusSrs')"
        >
          Повторить ещё (+{{ WRITING_ECONOMY.shiftBonusTabletReward }} табл.)
        </button>
        <button
          type="button"
          data-coach="writing-memory-done"
          class="rounded-xl border border-amber-300/45 bg-amber-400/18 px-2.5 py-1 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/28"
          @click="emit('goToShop')"
        >
          В Лавку
        </button>
        <button
          type="button"
          class="rounded-xl border border-white/15 bg-black/30 px-2.5 py-1 text-xs font-medium text-stone-200 transition-colors hover:border-amber-200/40"
          @click="emit('switchToFree')"
        >
          Свободно
        </button>
      </div>
    </template>

    <!-- Free Practice -->
    <template v-else>
      <div class="flex min-w-0 items-center" :class="embedded ? 'gap-1.5' : 'gap-2.5'">
        <div
          class="flex shrink-0 items-center justify-center rounded-xl border font-bold"
          :class="[
            embedded ? 'h-7 w-7 rounded-lg text-base' : 'h-9 w-9 text-lg',
            selectedFreeCharacter
              ? 'border-amber-300/45 bg-[#2a1f14] text-amber-100'
              : 'border-white/12 bg-black/30 text-amber-300/80',
          ]"
        >
          <template v-if="selectedFreeCharacter">
            {{ selectedFreeCharacter.char }}
          </template>
          <span v-else class="i-mdi-brush-variant text-base" aria-hidden="true" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex min-h-6 items-center gap-1">
            <template v-if="selectedFreeCharacter">
              <span class="shrink-0 font-mono text-amber-300/90" :class="embedded ? 'text-[10px]' : 'text-xs'" lang="zh-Latn-pinyin">
                {{ formatPinyin(selectedFreeCharacter.pinyin) }}
              </span>
              <KitSpeakBtn :text="selectedFreeCharacter.char" size="xs" />
            </template>
            <strong v-else class="truncate text-sm font-semibold text-amber-100">
              {{ isPracticeMode ? 'Тренировка' : 'Свободное письмо' }}
            </strong>
          </div>
          <div class="mt-0.5 truncate leading-4 text-stone-400" :class="embedded ? 'text-[10px]' : 'text-[11px]'">
            {{ selectedFreeCharacter
              ? isPracticeMode
                ? 'Тренировка · без расхода туши · без табличек'
                : waiveInk
                  ? `Учебное · без туши · +${guidedTablets ?? WRITING_ECONOMY.freeTabletReward} табл.`
                  : `+${WRITING_ECONOMY.freeTabletReward} табл. · ${WRITING_ECONOMY.freeInkCost} туши`
              : isPracticeMode
                ? 'Выберите знак справа или пишите любой открытый знак бесплатно'
                : 'Выберите открытый знак справа или напишите его' }}
          </div>
        </div>
      </div>

      <div v-if="showShopCta || selectedFreeCharacter" class="flex shrink-0 items-center gap-1">
        <button
          v-if="showShopCta"
          type="button"
          data-coach="go-to-shop"
          class="rounded-xl border border-amber-300/50 bg-amber-400/20 px-2.5 py-1 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-400/30"
          @click="emit('goToShop')"
        >
          В Лавку →
        </button>
        <DictionaryLink v-if="selectedFreeCharacter && !embedded" :character-id="selectedFreeCharacter.id" class="text-amber-200" />
        <button
          v-if="selectedFreeCharacter && !waiveInk"
          type="button"
          class="inline-flex items-center justify-center rounded-xl border border-white/12 bg-black/30 text-stone-300 transition-colors hover:border-amber-200/35 hover:text-amber-100"
          :class="embedded ? 'h-6 w-6 rounded-lg' : 'h-8 w-8'"
          aria-label="Снять выбор образца"
          @click="emit('clearSelection')"
        >
          <span class="i-mdi-close" :class="embedded ? 'text-xs' : 'text-base'" aria-hidden="true" />
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
@media (max-height: 540px) {
  .writing-prompt-bar {
    min-height: 2.75rem;
    padding: 0.4rem 0.65rem;
    gap: 0.5rem;
    border-radius: 0.875rem;
  }
}
</style>
