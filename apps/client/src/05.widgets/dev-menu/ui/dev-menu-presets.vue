<script setup lang="ts">
import type { GameStateTools } from '~/04.features/dev-tools/model/use-game-state-tools'
import { allCharacters } from '@dao-of-ink/data'
import { gameStatePresets } from '~/04.features/dev-tools/model/game-state-presets'

const props = defineProps<{ tools: GameStateTools }>()

const previews = gameStatePresets.map(preset => ({
  ...preset,
  totalCopies: Object.values(preset.snapshot.quantities).reduce((total, count) => total + count, 0),
}))
const selectedId = ref('start')
const selectedPreset = computed(() => gameStatePresets.find(preset => preset.id === selectedId.value))

async function applySelectedPreset() {
  if (selectedPreset.value)
    await props.tools.applyPreset(selectedPreset.value)
}
</script>

<template>
  <form class="flex min-h-0 flex-1 flex-col" @submit.prevent="applySelectedPreset">
    <div class="preset-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <fieldset :disabled="tools.state.busy" class="grid min-w-0 grid-cols-1 gap-3 px-4 py-4 sm:grid-cols-2 sm:px-6 sm:py-5">
        <legend class="sr-only">
          Этап игры
        </legend>
        <label v-for="preset in previews" :key="preset.id" class="relative block">
          <input
            v-model="selectedId"
            class="peer sr-only"
            type="radio"
            name="game-state-preset"
            :value="preset.id"
            :aria-labelledby="`preset-title-${preset.id}`"
            :aria-describedby="`preset-description-${preset.id}`"
          >
          <div class="flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.035] p-4 transition hover:border-white/20 peer-checked:border-amber-200/40 peer-checked:bg-amber-200/8 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber-300">
            <div class="flex items-start justify-between gap-2">
              <h3 :id="`preset-title-${preset.id}`" class="text-sm font-semibold text-stone-100">
                {{ preset.title }}
              </h3>
              <span
                class="shrink-0 text-base"
                :class="selectedId === preset.id ? 'i-mdi-radiobox-marked text-amber-300' : 'i-mdi-radiobox-blank text-stone-500'"
                aria-hidden="true"
              />
            </div>
            <p :id="`preset-description-${preset.id}`" class="mb-3 mt-1 flex-1 text-xs leading-relaxed text-stone-400">
              {{ preset.description }}
            </p>
            <dl class="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs">
              <div class="flex flex-wrap items-baseline gap-x-1.5">
                <dt class="text-stone-400">
                  День
                </dt>
                <dd class="font-semibold text-stone-100">
                  {{ preset.snapshot.day }}
                </dd>
              </div>
              <div class="flex flex-wrap items-baseline gap-x-1.5">
                <dt class="text-stone-400">
                  Репутация
                </dt>
                <dd class="font-semibold text-stone-100">
                  {{ preset.snapshot.reputation }}
                </dd>
              </div>
              <div class="flex flex-wrap items-baseline gap-x-1.5">
                <dt class="text-stone-400">
                  Тушь
                </dt>
                <dd class="font-semibold text-stone-100">
                  {{ preset.snapshot.ink }}
                </dd>
              </div>
              <div class="flex flex-wrap items-baseline gap-x-1.5">
                <dt class="text-stone-400">
                  Монеты
                </dt>
                <dd class="font-semibold text-stone-100">
                  {{ preset.snapshot.coins }}
                </dd>
              </div>
              <div class="flex flex-wrap items-baseline gap-x-1.5">
                <dt class="text-stone-400">
                  Знаки
                </dt>
                <dd class="font-semibold text-stone-100">
                  {{ preset.snapshot.unlockedCharacters.length }}/{{ allCharacters.length }}
                </dd>
              </div>
              <div class="flex flex-wrap items-baseline gap-x-1.5">
                <dt class="text-stone-400">
                  Таблички
                </dt>
                <dd class="font-semibold text-stone-100">
                  {{ preset.totalCopies }}
                </dd>
              </div>
            </dl>
          </div>
        </label>
      </fieldset>
    </div>

    <div class="relative z-10 flex shrink-0 flex-col gap-2 border-t border-white/8 bg-black/15 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p id="preset-replace-note" class="text-xs leading-relaxed text-stone-400">
        Заменяет сохранение текущего слота.
      </p>
      <button
        type="submit"
        class="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-200/25 bg-amber-200/10 px-4 py-2.5 text-sm font-semibold text-amber-100 transition hover:border-amber-200/40 hover:bg-amber-200/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
        :disabled="!tools.canApplyPreset || !selectedPreset"
        aria-describedby="preset-replace-note"
      >
        <span class="i-mdi-content-save-outline text-base" aria-hidden="true" />
        Загрузить пресет
      </button>
    </div>
  </form>
</template>

<style scoped>
.preset-scroll {
  scrollbar-color: #a68150 #d0a66318;
}
</style>
