<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { GameStateTools } from '~/04.features/dev-tools/model/use-game-state-tools'

const props = defineProps<{
  tools: GameStateTools
  character: CharacterData
}>()

const characterState = computed(() => props.tools.characterState(props.character.id))

function updateUnlocked(event: Event) {
  const target = event.target

  if (target instanceof HTMLInputElement)
    void props.tools.setCharacterUnlocked(props.character.id, target.checked)
}

function updateQuantity(event: Event) {
  const target = event.target

  if (!(target instanceof HTMLInputElement))
    return

  const quantity = target.valueAsNumber

  if (!Number.isSafeInteger(quantity) || quantity < 0)
    target.value = String(characterState.value.quantity)

  void props.tools.setCharacterQuantity(props.character.id, quantity)
}
</script>

<template>
  <article class="grid grid-cols-[38px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border border-white/6 bg-white/[0.025] px-2.5 py-2 transition-colors hover:border-white/12 hover:bg-white/[0.045] sm:grid-cols-[42px_minmax(0,1fr)_76px_82px] sm:gap-3 sm:px-3">
    <div class="flex h-10 w-[38px] items-center justify-center rounded-lg border border-amber-100/8 bg-[#2a241c] text-2xl text-amber-50 sm:h-11 sm:w-[42px]" :title="character.translation">
      {{ character.char }}
    </div>

    <div class="min-w-0">
      <div class="truncate text-sm font-medium text-stone-100" :title="character.translation">
        {{ character.translation }}
      </div>
      <div class="mt-0.5 truncate font-mono text-[10px] text-stone-500">
        {{ character.id }} <span class="text-stone-700">·</span> свободно {{ characterState.available }}
      </div>
    </div>

    <label class="flex items-center justify-end gap-1.5 text-[10px] text-stone-400 sm:justify-center sm:text-xs">
      <input
        type="checkbox"
        class="h-3.5 w-3.5 accent-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        :checked="characterState.unlocked"
        :disabled="tools.state.busy"
        :aria-label="`Открыть знак ${character.char}`"
        @change="updateUnlocked"
      >
      <span class="sm:hidden">Откр.</span>
      <span class="hidden sm:inline">Открыт</span>
    </label>

    <label class="sr-only" :for="`quantity-${character.id}`">Количество знака {{ character.char }}</label>
    <input
      :id="`quantity-${character.id}`"
      type="number"
      min="0"
      step="1"
      inputmode="numeric"
      :value="characterState.quantity"
      :disabled="tools.state.busy"
      :aria-label="`Количество знака ${character.char}`"
      class="col-start-3 w-[68px] rounded-lg border border-white/10 bg-black/25 px-2 py-2 text-right text-xs font-semibold text-stone-100 outline-none transition focus:border-amber-200/45 focus:ring-2 focus:ring-amber-200/10 disabled:opacity-45 sm:col-start-auto sm:w-full sm:text-center"
      @change="updateQuantity"
    >
  </article>
</template>
