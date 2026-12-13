<script setup lang="ts">
import { allCharacters, radicalGroups } from '@dao-of-ink/data'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useShopStore } from '~/04.features/shop/model/shop.store'

defineProps<{ highlighted: boolean }>()

const shop = useShopStore()
const error = ref('')
const characters = new Map(allCharacters.map(character => [character.id, character]))
const groups = new Map(radicalGroups.map(group => [group.id, group.name]))
const glyphs = new Map(allCharacters.map(character => [character.id, character.char]))
const requiredIds = computed(() => shop.barterOffer?.terms.requiredCharacterIds)
const isComplete = computed(() => shop.barterPayment.length === shop.barterSlots.length)

watch(() => shop.barterPayment, () => {
  error.value = ''
})

function themeName(id: string) {
  return groups.get(characters.get(id)?.themeGroupId ?? '')
}

function remove(index: number) {
  shop.removeBarterTablet(index)
  playUiSound('remove')
}
async function submit() {
  try {
    if (await shop.submitBarter()) {
      playUiSound('place')

      return
    }

    error.value = 'Предложение изменилось. Проверьте таблички на прилавке.'
  }
  catch {
    error.value = 'Не удалось сохранить обмен.'
  }
}
</script>

<template>
  <section
    v-if="shop.barterOffer"
    data-shop-barter
    :data-coach="`barter-${shop.barterOffer.lessonId}`"
    :aria-label="`Обмен на урок ${shop.barterOffer.glyph}`"
    class="flex flex-col gap-1.5 rounded-lg border p-2 text-[#4c2b13] transition-colors"
    :class="highlighted ? 'border-[#a9641a] bg-[#fae3aa]' : 'border-[#bc955e] bg-[#e7cda2]'"
  >
    <div class="flex items-center justify-between gap-2 text-xs">
      <strong>Обмен на {{ shop.barterOffer.glyph }}</strong>
      <span class="font-mono" aria-live="polite">{{ shop.barterPayment.length }}/{{ shop.barterOffer.terms.tabletCount }}</span>
    </div>

    <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      <div
        v-for="(id, index) in shop.barterSlots"
        :key="index"
        :data-shop-barter-slot="index"
        class="grid min-h-11 place-items-center rounded-lg border text-center"
        :class="id ? 'border-[#9e6e38] bg-[#f7ead0] shadow-sm' : 'border-dashed border-[#9e7947] bg-[#f7ead0]/60'"
      >
        <button
          v-if="id"
          type="button"
          :aria-label="`Убрать ${glyphs.get(id)}`"
          :disabled="shop.isBusy"
          class="relative h-full w-full rounded-lg text-2xl hover:bg-[#fae29c] focus-visible:outline-2 focus-visible:outline-[#754822]"
          @click="remove(index)"
        >
          <span lang="zh-Hans">{{ glyphs.get(id) }}</span>
          <span v-if="shop.barterOffer.terms.themeCount > 1" class="block px-0.5 pb-0.5 text-[9px] leading-tight">{{ themeName(id) }}</span>
          <span aria-hidden="true" class="i-mdi-close absolute right-0.5 top-0.5 text-[10px] text-[#754822]" />
        </button>
        <span v-else-if="requiredIds" lang="zh-Hans" class="text-xl text-[#77562e]">{{ glyphs.get(requiredIds[index]!) }}</span>
        <span v-else class="i-mdi-plus text-sm text-[#77562e]" aria-label="Свободное место" />
      </div>
    </div>

    <p class="m-0 text-[11px] leading-snug">
      Перетащите таблички с полки или нажмите на них.
      <span v-if="shop.barterOffer.terms.themeCount > 1">Нужны знаки из двух ветвей.</span>
    </p>
    <p v-if="error" role="alert" class="m-0 text-[11px] text-[#8c2e1f]">
      {{ error }}
    </p>
    <p v-else-if="isComplete && !shop.canSubmitBarter" role="status" class="m-0 text-[11px] text-[#8c2e1f]">
      Замените одну табличку на знак из другой ветви.
    </p>
    <div class="flex justify-end gap-1.5">
      <button
        v-if="!requiredIds"
        type="button"
        :disabled="shop.isBusy"
        class="rounded-md border border-[#9e7947] px-2 py-1 text-[11px] hover:bg-[#f7ead0]"
        @click="shop.closeBarter()"
      >
        Отмена
      </button>
      <button
        type="button"
        data-coach="confirm-barter"
        :disabled="!shop.canSubmitBarter || shop.isBusy"
        class="rounded-md border border-[#8c5418] bg-gradient-to-b from-[#fae29c] to-[#dfa63f] px-2 py-1 text-[11px] font-bold text-[#361b07] enabled:hover:brightness-105 disabled:opacity-45"
        @click="submit"
      >
        Отдать таблички
      </button>
    </div>
  </section>
</template>
