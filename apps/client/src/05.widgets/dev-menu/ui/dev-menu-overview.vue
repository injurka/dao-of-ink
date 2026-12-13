<script setup lang="ts">
import type { GameStateTools } from '~/04.features/dev-tools/model/use-game-state-tools'

const props = defineProps<{ tools: GameStateTools }>()

const resetActions = {
  clear: {
    label: 'Обнулить запасы',
    question: 'Обнулить запасы всех знаков?',
    description: 'Количество станет равным нулю. Ресурсы и отметки «Открыт» сохранятся.',
    run: () => props.tools.clearQuantities(),
  },
  reset: {
    label: 'Сбросить слот',
    question: 'Вернуть слот к начальному состоянию?',
    description: 'Будут сброшены ресурсы, каталог и текущая доска исследования.',
    run: () => props.tools.resetSlot(),
  },
  restart: {
    label: 'Начать игру заново',
    question: 'Сбросить игру и начать с первого запуска?',
    description: 'Весь игровой прогресс будет удалён. Игра перезапустится с первого шага обучения.',
    run: () => props.tools.restartGame(),
  },
}

const confirmation = shallowRef<typeof resetActions[keyof typeof resetActions] | null>(null)
const confirmationButton = ref<HTMLButtonElement | null>(null)
let actionButton: HTMLElement | null = null

function updateResourceDraft(resource: 'ink' | 'coins' | 'reputation' | 'day', event: Event) {
  const target = event.target

  if (target instanceof HTMLInputElement)
    props.tools.setResourceDraft(resource, target.valueAsNumber)
}

function updateBatchQuantity(event: Event) {
  const target = event.target

  if (target instanceof HTMLInputElement)
    props.tools.setBatchQuantity(target.valueAsNumber)
}

async function askForConfirmation(action: keyof typeof resetActions, event: MouseEvent) {
  actionButton = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  confirmation.value = resetActions[action]
  await nextTick()
  confirmationButton.value?.focus()
}

async function cancelConfirmation() {
  confirmation.value = null
  await nextTick()
  actionButton?.focus()
  actionButton = null
}

async function confirmAction() {
  if (!confirmation.value || props.tools.state.busy)
    return

  await confirmation.value.run()
  await cancelConfirmation()
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <section class="rounded-2xl border border-white/8 bg-white/[0.035] p-4 sm:p-5">
      <div class="mb-4 flex items-start gap-3">
        <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-200/10 text-amber-200">
          <span class="i-mdi-cash-multiple text-lg" aria-hidden="true" />
        </span>
        <div>
          <h3 class="text-sm font-semibold text-stone-100">
            Ресурсы
          </h3>
          <p class="mt-0.5 text-xs leading-relaxed text-stone-400">
            Задайте баланс туши и монет для текущего слота.
          </p>
        </div>
      </div>

      <fieldset :disabled="!tools.isReady || tools.state.busy" class="grid grid-cols-2 gap-3 disabled:opacity-50">
        <label class="text-xs font-medium text-stone-400">
          Тушь
          <span class="relative mt-1.5 block">
            <span class="i-mdi-water-outline pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-amber-300/70" aria-hidden="true" />
            <input
              :value="tools.state.ink"
              type="number"
              min="0"
              step="1"
              inputmode="numeric"
              class="w-full rounded-xl border border-white/10 bg-black/25 py-2.5 pl-9 pr-3 text-sm font-semibold text-stone-100 outline-none transition placeholder:text-stone-600 focus:border-amber-200/50 focus:ring-2 focus:ring-amber-200/10"
              @input="updateResourceDraft('ink', $event)"
            >
          </span>
        </label>
        <label class="text-xs font-medium text-stone-400">
          Монеты
          <span class="relative mt-1.5 block">
            <span class="i-mdi-circle-multiple-outline pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-amber-300/70" aria-hidden="true" />
            <input
              :value="tools.state.coins"
              type="number"
              min="0"
              step="1"
              inputmode="numeric"
              class="w-full rounded-xl border border-white/10 bg-black/25 py-2.5 pl-9 pr-3 text-sm font-semibold text-stone-100 outline-none transition placeholder:text-stone-600 focus:border-amber-200/50 focus:ring-2 focus:ring-amber-200/10"
              @input="updateResourceDraft('coins', $event)"
            >
          </span>
        </label>
        <label class="text-xs font-medium text-stone-400">
          Репутация Дао
          <span class="relative mt-1.5 block">
            <span class="i-mdi-yin-yang pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sky-300/75" aria-hidden="true" />
            <input
              :value="tools.state.reputation"
              type="number"
              min="0"
              step="1"
              inputmode="numeric"
              class="w-full rounded-xl border border-white/10 bg-black/25 py-2.5 pl-9 pr-3 text-sm font-semibold text-stone-100 outline-none transition placeholder:text-stone-600 focus:border-amber-200/50 focus:ring-2 focus:ring-amber-200/10"
              @input="updateResourceDraft('reputation', $event)"
            >
          </span>
        </label>
        <label class="text-xs font-medium text-stone-400">
          День лавки
          <span class="relative mt-1.5 block">
            <span class="i-mdi-white-balance-sunny pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-amber-300/70" aria-hidden="true" />
            <input
              :value="tools.state.day"
              type="number"
              min="0"
              step="1"
              inputmode="numeric"
              class="w-full rounded-xl border border-white/10 bg-black/25 py-2.5 pl-9 pr-3 text-sm font-semibold text-stone-100 outline-none transition placeholder:text-stone-600 focus:border-amber-200/50 focus:ring-2 focus:ring-amber-200/10"
              @input="updateResourceDraft('day', $event)"
            >
          </span>
        </label>
        <button
          type="button"
          class="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200/25 bg-amber-200/10 px-4 py-2.5 text-sm font-semibold text-amber-100 transition hover:border-amber-200/40 hover:bg-amber-200/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
          :disabled="!tools.isReady || tools.state.busy"
          @click="tools.saveResources()"
        >
          <span class="i-mdi-content-save-outline text-base" aria-hidden="true" />
          Сохранить ресурсы
        </button>
      </fieldset>
    </section>

    <section class="rounded-2xl border border-white/8 bg-white/[0.035] p-4 sm:p-5">
      <div class="mb-4 flex items-start gap-3">
        <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-300/10 text-sky-200">
          <span class="i-mdi-auto-fix text-lg" aria-hidden="true" />
        </span>
        <div>
          <h3 class="text-sm font-semibold text-stone-100">
            Массовое количество
          </h3>
          <p class="mt-0.5 text-xs leading-relaxed text-stone-400">
            Установите одинаковый запас для каждого знака каталога.
          </p>
        </div>
      </div>

      <fieldset :disabled="!tools.isReady || tools.state.busy" class="flex flex-col gap-3 disabled:opacity-50 sm:flex-row sm:items-end">
        <label class="min-w-0 flex-1 text-xs font-medium text-stone-400">
          Экземпляров каждому знаку
          <input
            :value="tools.state.bulkQuantity"
            type="number"
            min="0"
            step="1"
            inputmode="numeric"
            class="mt-1.5 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-sm font-semibold text-stone-100 outline-none transition focus:border-sky-200/50 focus:ring-2 focus:ring-sky-200/10"
            @input="updateBatchQuantity"
          >
        </label>
        <button
          type="button"
          class="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-sky-200/20 bg-sky-200/8 px-4 py-2.5 text-sm font-semibold text-sky-100 transition hover:border-sky-200/40 hover:bg-sky-200/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200 disabled:cursor-not-allowed disabled:opacity-45"
          :disabled="!tools.isReady || tools.state.busy"
          @click="tools.applyBatchQuantity()"
        >
          <span class="i-mdi-playlist-check text-base" aria-hidden="true" />
          Применить
        </button>
      </fieldset>
    </section>

    <section class="rounded-2xl border border-white/8 bg-white/[0.035] p-4 sm:p-5">
      <div class="mb-4 flex items-start gap-3">
        <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-300/10 text-emerald-200">
          <span class="i-mdi-school-outline text-lg" aria-hidden="true" />
        </span>
        <div>
          <h3 class="text-sm font-semibold text-stone-100">
            Обучение
          </h3>
          <p class="mt-0.5 text-xs leading-relaxed text-stone-400">
            Закрывает главу 0 и выдаёт тот же набор, что у пресета «После обучения»: знаки, свиток Света, формулу SVO, амулет 你喝水 и стартовые ресурсы.
          </p>
        </div>
      </div>

      <button
        type="button"
        class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200/25 bg-emerald-200/10 px-4 py-2.5 text-sm font-semibold text-emerald-100 transition hover:border-emerald-200/40 hover:bg-emerald-200/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200 disabled:cursor-not-allowed disabled:opacity-45"
        :disabled="!tools.isReady || tools.state.busy"
        @click="tools.skipTutorial()"
      >
        <span class="i-mdi-fast-forward-outline text-base" aria-hidden="true" />
        Пропустить обучение
      </button>
    </section>

    <section class="rounded-2xl border border-rose-200/12 bg-rose-950/10 p-4 sm:p-5">
      <div class="mb-4 flex items-start gap-3">
        <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-300/10 text-rose-200">
          <span class="i-mdi-alert-outline text-lg" aria-hidden="true" />
        </span>
        <div>
          <h3 class="text-sm font-semibold text-stone-100">
            Сброс и очистка
          </h3>
          <p class="mt-0.5 text-xs leading-relaxed text-stone-400">
            Эти действия сразу изменят сохранённое состояние текущего слота.
          </p>
        </div>
      </div>

      <div
        v-if="confirmation"
        class="rounded-xl border border-rose-200/20 bg-black/20 p-3.5"
        role="group"
        aria-label="Подтверждение операции"
      >
        <p class="text-sm font-semibold text-rose-100">
          {{ confirmation.question }}
        </p>
        <p class="mt-1 text-xs leading-relaxed text-stone-400">
          {{ confirmation.description }}
        </p>
        <div class="mt-3 flex justify-end gap-2">
          <button
            ref="confirmationButton"
            type="button"
            class="rounded-lg px-3 py-2 text-xs font-medium text-stone-300 transition hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-amber-300"
            :disabled="tools.state.busy"
            @click="cancelConfirmation()"
          >
            Отмена
          </button>
          <button
            type="button"
            class="rounded-lg border border-rose-200/25 bg-rose-300/12 px-3 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-300/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-200 disabled:opacity-45"
            :disabled="!tools.isReady || tools.state.busy"
            @click="confirmAction()"
          >
            {{ confirmation.label }}
          </button>
        </div>
      </div>

      <div v-show="!confirmation" class="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          class="flex-1 rounded-xl border border-rose-200/15 bg-black/15 px-3 py-2.5 text-left text-xs font-medium text-rose-100/90 transition hover:border-rose-200/30 hover:bg-rose-300/8 focus-visible:outline-2 focus-visible:outline-rose-200 disabled:opacity-45"
          :disabled="!tools.isReady || tools.state.busy"
          @click="askForConfirmation('clear', $event)"
        >
          <span class="i-mdi-broom mr-1.5 align-[-2px]" aria-hidden="true" />
          Обнулить запасы
        </button>
        <button
          type="button"
          class="flex-1 rounded-xl border border-rose-200/15 bg-black/15 px-3 py-2.5 text-left text-xs font-medium text-rose-100/90 transition hover:border-rose-200/30 hover:bg-rose-300/8 focus-visible:outline-2 focus-visible:outline-rose-200 disabled:opacity-45"
          :disabled="!tools.isReady || tools.state.busy"
          @click="askForConfirmation('reset', $event)"
        >
          <span class="i-mdi-backup-restore mr-1.5 align-[-2px]" aria-hidden="true" />
          Сбросить слот
        </button>
        <button
          type="button"
          class="rounded-xl border border-rose-200/25 bg-rose-300/10 px-3 py-2.5 text-left text-xs font-semibold text-rose-100 transition hover:border-rose-200/45 hover:bg-rose-300/15 focus-visible:outline-2 focus-visible:outline-rose-200 disabled:opacity-45 sm:col-span-2"
          :disabled="!tools.isReady || tools.state.busy"
          @click="askForConfirmation('restart', $event)"
        >
          <span class="i-mdi-restart mr-1.5 align-[-2px]" aria-hidden="true" />
          Сбросить игру целиком
        </button>
      </div>
    </section>
  </div>
</template>
