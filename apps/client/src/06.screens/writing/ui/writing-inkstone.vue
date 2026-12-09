<script setup lang="ts">
import type { InkPreparation } from '@dao-of-ink/domain'
import type { InkstoneStatus } from '~/03.scene/inkstone/create-inkstone-scene'
import { assessPreparedInk, MAX_INKSTONE_DROPS } from '@dao-of-ink/domain'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import inkstoneWood from '../assets/inkstone-wood.webp'

const emit = defineEmits<{ close: [] }>()

const inventory = useInventoryStore()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const sceneHost = useTemplateRef<HTMLElement>('sceneHost')
const lifetime = new AbortController()

const status = ref<InkstoneStatus>({ drops: 0, progress: 0, brushLoaded: false })
const batch = shallowRef<InkPreparation | null>(null)
const loading = ref(true)
const sceneError = ref(false)
const saving = ref(false)
const saveError = ref(false)
const collected = ref(false)
const densityLabels = { light: 'Жидкая тушь', balanced: 'Тушь средней густоты', thick: 'Густая тушь' }
const qualityLabels = { rough: 'Невысокое', good: 'Хорошее', high: 'Высокое' }

const result = computed(() => batch.value && assessPreparedInk(batch.value))
const stage = computed(() => {
  if (result.value)
    return 'Пробный мазок'

  if (status.value.progress >= 1)
    return 'Проверка туши'

  return status.value.drops ? 'Растирание' : 'Подготовка воды'
})
const prompt = computed(() => {
  if (sceneError.value)
    return 'Не удалось открыть сцену. Закройте её и попробуйте снова.'

  if (loading.value)
    return 'Открываем тушечницу…'

  if (collected.value)
    return 'Тушь добавлена в запас.'

  if (result.value)
    return 'Пробный мазок готов. Заберите тушь, чтобы использовать её в письме.'

  if (status.value.brushLoaded)
    return 'Перенесите кисть на бумагу и проведите линию.'

  if (status.value.progress >= 1)
    return 'Возьмите кисть и окуните кончик в тушечницу.'

  if (status.value.progress > 0 || status.value.drops >= MAX_INKSTONE_DROPS)
    return 'Водите бруском по камню плавно, пока тушь не станет готова.'

  if (status.value.drops)
    return 'Нажимайте на пипетку над камнем для новых капель. Затем разотрите брусок.'

  return 'Перетащите пипетку над камнем и отпустите, чтобы добавить воду.'
})

function close() {
  if (!saving.value)
    dialog.value?.close()
}

async function collect() {
  if (!batch.value || saving.value || collected.value)
    return

  saving.value = true
  saveError.value = false

  try {
    collected.value = Boolean(await inventory.collectPreparedInk(batch.value))

    if (collected.value)
      playUiSound('seal')
  }
  catch {
    saveError.value = true
  }
  finally {
    saving.value = false
  }
}

onMounted(async () => {
  dialog.value?.showModal()

  try {
    const { createInkstoneScene } = await import('~/03.scene/inkstone/create-inkstone-scene')

    if (lifetime.signal.aborted || !sceneHost.value)
      return

    await createInkstoneScene(sceneHost.value, {
      onChange: next => status.value = next,
      onComplete: preparation => batch.value = preparation,
    }, lifetime.signal)
  }
  catch {
    sceneError.value = true
  }
  finally {
    loading.value = false
  }
})
onBeforeUnmount(() => {
  lifetime.abort()
  dialog.value?.close()
})
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="writing-inkstone-title"
    class="inkstone-dialog m-auto max-h-[calc(100dvh-1rem)] w-[min(57rem,calc(100vw-1rem))] overflow-auto rounded-2xl border border-[#986e44]/65 bg-[#241912] p-0 text-[#f5dfbd] shadow-2xl"
    @cancel.prevent="close"
    @close="emit('close')"
    @keydown.stop
  >
    <header class="flex items-center justify-between gap-3 border-b border-[#8b6744]/45 bg-[#2c2017] px-4 py-2.5 sm:px-6 sm:py-3">
      <div>
        <h2 id="writing-inkstone-title" class="m-0 text-lg font-semibold text-[#f6dcad] sm:text-xl">
          Тушечница
        </h2>
        <p class="m-0 text-xs text-[#c8a980]">
          {{ stage }}
        </p>
      </div>
      <button
        type="button"
        aria-label="Вернуться к каллиграфии"
        title="Вернуться к каллиграфии"
        :disabled="saving"
        class="grid size-10 shrink-0 place-items-center rounded-lg border border-[#9f7953]/55 bg-[#3b2b1f] text-[#e2bd88] hover:bg-[#513b29] disabled:opacity-50"
        autofocus
        @click="close"
      >
        <span aria-hidden="true" class="i-mdi-close text-xl" />
      </button>
    </header>

    <div
      ref="sceneHost"
      class="inkstone-surface relative w-full overflow-hidden bg-[#482b1b] bg-cover bg-center"
      :style="{ backgroundImage: `url(${inkstoneWood})` }"
    />

    <section class="grid gap-2 border-t border-[#8b6744]/45 px-4 py-2.5 sm:px-6 sm:py-3">
      <div v-if="result" class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="font-semibold text-[#f6dcad]">
            {{ densityLabels[result.density] }} · +{{ result.amount }} ед.
          </div>
          <div class="text-xs text-[#d3b88f]">
            Качество {{ qualityLabels[result.quality].toLowerCase() }}
          </div>
        </div>
        <button
          type="button"
          class="min-h-9 rounded-lg border border-[#c29051]/75 bg-[#55351f] px-3 py-1 text-sm font-semibold text-[#ffe0ac] hover:bg-[#6e472b] disabled:opacity-50"
          :disabled="saving"
          @click="collected ? close() : collect()"
        >
          {{ collected ? 'К каллиграфии' : saving ? 'Сохраняем…' : saveError ? 'Повторить сохранение' : 'Забрать тушь' }}
        </button>
      </div>

      <div v-else-if="!loading && !sceneError" class="flex items-center justify-between gap-3 text-xs">
        <span class="whitespace-nowrap">Вода {{ status.drops }}/{{ MAX_INKSTONE_DROPS }}</span>
        <div
          role="progressbar"
          aria-label="Готовность туши"
          :aria-valuenow="Math.floor(status.progress * 100)"
          class="h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-[#61462e]"
        >
          <div class="h-full rounded-full bg-[#d2aa70]" :style="{ width: `${status.progress * 100}%` }" />
        </div>
      </div>

      <p role="status" class="m-0 min-h-8 content-center text-xs leading-snug text-[#dec49e]">
        {{ saveError ? 'Не удалось сохранить запас туши. Повторите сохранение.' : prompt }}
      </p>
    </section>
  </dialog>
</template>

<style scoped>
.inkstone-dialog[open] {
  animation: inkstone-approach 280ms cubic-bezier(0.2, 0.75, 0.26, 1) both;
}

.inkstone-dialog::backdrop {
  background: rgb(16 10 8 / 78%);
  backdrop-filter: blur(6px);
}

.inkstone-dialog,
.inkstone-dialog :deep(*) {
  cursor: auto !important;
}

.inkstone-dialog button {
  cursor: pointer !important;
}

.inkstone-surface :deep(canvas) {
  cursor: crosshair !important;
}

.inkstone-surface {
  height: min(46vw, 55dvh, 29rem);
}

@media (max-width: 560px) and (orientation: portrait) {
  .inkstone-surface {
    height: min(125vw, 65dvh);
  }
}

@keyframes inkstone-approach {
  from {
    opacity: 0;
    transform: scale(0.92);
  }
}

@media (prefers-reduced-motion: reduce) {
  .inkstone-dialog[open] {
    animation: none;
  }
}
</style>
