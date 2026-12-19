<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import KitCursor from '~/01.kit/kit-cursor/ui/kit-cursor.vue'
import { preferences } from '~/02.shared/lib/game-preferences'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import SaveManager from './save-manager.vue'

const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')

const canToggleFullscreen = !('electronAPI' in window) && document.fullscreenEnabled
const isFullscreen = ref(document.fullscreenElement === document.documentElement)
const fullscreenError = ref(false)
const isOpen = ref(false)
const isConfirming = ref(false)
const isBusy = ref(false)
const error = ref<string | null>(null)

/** Обучение пропускается только пока глава 0 не закрыта. */
const canSkip = computed(() => inventory.isLoaded && inventory.progressionStep?.chapter === 0)

function open() {
  isOpen.value = true
  isConfirming.value = false
  error.value = null
  fullscreenError.value = false
  playUiSound('select')
  dialog.value?.showModal()
}

function close() {
  if (isBusy.value)
    return

  dialog.value?.close()
}

async function toggleFullscreen() {
  fullscreenError.value = false

  try {
    if (isFullscreen.value) {
      await document.exitFullscreen()

      return
    }

    close()
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  }
  catch {
    fullscreenError.value = true

    if (dialog.value && !dialog.value.open)
      dialog.value.showModal()
  }
}

async function skipTutorial() {
  if (isBusy.value)
    return

  isBusy.value = true
  error.value = null

  try {
    if (!await inventory.skipTutorial())
      throw new Error('Обучение уже пройдено')

    onboarding.syncScreenForState()
    playUiSound('select')
    isConfirming.value = false
    dialog.value?.close()
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Не удалось пропустить обучение'
  }
  finally {
    isBusy.value = false
  }
}

useEventListener(document, 'fullscreenchange', () => {
  isFullscreen.value = document.fullscreenElement === document.documentElement
})
</script>

<template>
  <button
    type="button"
    aria-label="Настройки"
    class="settings-trigger pointer-events-auto absolute z-30 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#5c3417] bg-[#2a170b]/92 px-2 py-1.5 text-xs font-semibold text-[#fce9c4] shadow-lg backdrop-blur-sm transition-colors hover:border-amber-200/40 hover:bg-[#33200f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
    @click="open"
  >
    <span class="i-mdi-cog-outline text-base text-amber-300" aria-hidden="true" />
    <span class="settings-trigger-label hidden sm:inline">Настройки</span>
  </button>

  <dialog
    ref="dialog"
    aria-labelledby="settings-title"
    class="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(30rem,calc(100vw-1.5rem))] overflow-auto rounded-2xl border-2 border-[#96643c] bg-[#21150e] p-0 text-amber-50 shadow-[0_24px_92px_#000b] backdrop:bg-black/72"
    @cancel.prevent="close"
    @close="isOpen = false"
  >
    <KitCursor in-dialog />
    <div class="px-5 py-5 sm:px-6">
      <div class="flex items-start justify-between gap-3">
        <h2 id="settings-title" class="m-0 text-xl font-bold text-amber-100">
          Настройки
        </h2>
        <button
          type="button"
          class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-stone-300 transition hover:border-amber-200/30 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-45"
          aria-label="Закрыть настройки"
          :disabled="isBusy"
          @click="close"
        >
          <span class="i-mdi-close text-lg" aria-hidden="true" />
        </button>
      </div>

      <div v-if="canToggleFullscreen" class="mt-4">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/25 bg-amber-200/10 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:border-amber-200/40 hover:bg-amber-200/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          :disabled="isBusy"
          @click="toggleFullscreen"
        >
          <span :class="isFullscreen ? 'i-mdi-fullscreen-exit' : 'i-mdi-fullscreen'" class="text-base" aria-hidden="true" />
          {{ isFullscreen ? 'Выйти из полноэкранного режима' : 'Во весь экран' }}
        </button>
        <p v-if="fullscreenError" class="mt-2 text-xs text-rose-200" role="alert">
          Не удалось переключить полноэкранный режим
        </p>
      </div>

      <section class="mt-4 grid gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
        <label class="flex items-center justify-between gap-3 py-1">
          Звуки игры
          <input v-model="preferences.sound" class="size-5 accent-amber-400" type="checkbox">
        </label>
        <label class="flex items-center justify-between gap-3 py-1">
          Эффекты над интерфейсом
          <input v-model="preferences.effects" class="size-5 accent-amber-400" type="checkbox">
        </label>
        <label class="grid gap-1">
          Громкость произношения · {{ preferences.speechVolume }}%
          <input
            v-model.number="preferences.speechVolume"
            type="range"
            min="5"
            max="100"
            step="5"
            class="w-full accent-amber-400"
          >
        </label>
      </section>
      <SaveManager v-if="isOpen && inventory.isLoaded" />
      <section class="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
        <div class="flex items-start gap-2.5">
          <span class="i-mdi-school-outline mt-0.5 shrink-0 text-lg text-amber-200" aria-hidden="true" />
          <div class="min-w-0">
            <h3 class="m-0 text-sm font-semibold text-stone-100">
              Обучение
            </h3>
            <p v-if="canSkip" class="mt-1 text-xs leading-relaxed text-stone-400">
              Глава 0 закрывается сразу: знаки 水, 日, 月, 明, 你 и 买, свиток Света, формула SVO и амулет
              你买水 останутся у вас. Вернуться в обучение будет нельзя.
            </p>
            <p v-else class="mt-1 text-xs leading-relaxed text-stone-400">
              Обучение пройдено.
            </p>

            <div v-if="canSkip && !isConfirming" class="mt-2.5">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/25 bg-amber-200/10 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:border-amber-200/40 hover:bg-amber-200/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                @click="isConfirming = true"
              >
                <span class="i-mdi-fast-forward-outline text-base" aria-hidden="true" />
                Пропустить обучение
              </button>
            </div>

            <div
              v-if="canSkip && isConfirming"
              class="mt-2.5 rounded-lg border border-rose-200/20 bg-black/25 p-3"
              role="group"
              aria-label="Подтверждение пропуска обучения"
            >
              <p class="m-0 text-xs font-semibold text-rose-100">
                Точно пропустить обучение?
              </p>
              <p class="m-0 mt-1 text-[11px] leading-relaxed text-stone-400">
                Глава 0 закроется навсегда. День станет шестым, а тушь, медь и Дао пополнятся до стартовых.
              </p>
              <div class="mt-2.5 flex justify-end gap-2">
                <button
                  type="button"
                  class="rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-300 transition hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-45"
                  :disabled="isBusy"
                  @click="isConfirming = false"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200/25 bg-rose-300/12 px-2.5 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-300/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-200 disabled:opacity-45"
                  :disabled="isBusy"
                  @click="skipTutorial"
                >
                  <span v-if="isBusy" class="i-mdi-loading animate-spin text-base" aria-hidden="true" />
                  Пропустить
                </button>
              </div>
            </div>

            <p v-if="error" class="mt-2 text-xs text-rose-200" role="alert">
              {{ error }}
            </p>
          </div>
        </div>
      </section>
    </div>
  </dialog>
</template>

<style scoped>
.settings-trigger {
  top: max(0.75rem, env(safe-area-inset-top, 0px));
  right: calc(env(safe-area-inset-right, 0px) + clamp(1rem, 2vw, 1.5rem));
}

@media (max-height: 540px) {
  .settings-trigger {
    top: max(6px, env(safe-area-inset-top, 0px));
    right: calc(env(safe-area-inset-right, 0px) + max(16px, 2vw));
    padding: 3px 6px;
  }

  .settings-trigger-label {
    display: none;
  }
}
</style>
