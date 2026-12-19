<script setup lang="ts">
import type { GameState } from '@dao-of-ink/infrastructure'
import { exportGame, parseBackup } from '@dao-of-ink/infrastructure'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

const inventory = useInventoryStore()
const file = useTemplateRef<HTMLInputElement>('file')
const pending = shallowRef<Omit<GameState, 'id'> | null>(null)
const message = ref('')
const busy = ref(false)

function download() {
  const data = new Blob([exportGame(inventory.corruptSlot ?? inventory.snapshot())], { type: 'application/json' })
  const link = document.createElement('a')
  link.download = `dao-of-ink-day-${inventory.day}.json`
  link.href = URL.createObjectURL(data)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

async function choose() {
  const input = file.value
  const selected = input?.files?.[0]

  if (!selected || !input)
    return

  input.value = ''
  pending.value = null
  message.value = ''
  busy.value = true

  try {
    if (selected.size > 16 * 1024 * 1024)
      throw new Error('Размер файла')

    pending.value = parseBackup(await selected.text())
  }
  catch {
    message.value = 'Не удалось прочитать копию. Выберите сохранение Dao of Ink в формате JSON до 16 МБ.'
  }
  finally {
    busy.value = false
  }
}

async function restore() {
  if (!pending.value || busy.value)
    return

  busy.value = true

  try {
    await inventory.importSnapshot(pending.value)
  }
  catch {
    busy.value = false
    message.value = 'Не удалось записать копию.'
  }
}
</script>

<template>
  <section class="mt-4 rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
    <h3 class="m-0 mb-2 text-sm text-amber-100">
      {{ inventory.corruptSlot ? 'Восстановление из копии' : `Сохранение · день ${inventory.day}` }}
    </h3>
    <div class="flex flex-wrap gap-2">
      <button
        type="button"
        class="rounded-lg bg-amber-200/15 px-3 py-2"
        :disabled="busy"
        @click="download"
      >
        {{ inventory.corruptSlot ? 'Скачать исходные данные' : 'Скачать копию' }}
      </button>
      <button
        type="button"
        class="rounded-lg bg-white/10 px-3 py-2"
        :disabled="busy"
        @click="file?.click()"
      >
        Выбрать файл
      </button>
      <input
        ref="file"
        type="file"
        accept=".json,application/json"
        hidden
        @change="choose"
      >
    </div>
    <p v-if="message" role="alert" class="mt-2 text-rose-200">
      {{ message }}
    </p>
    <div v-if="pending" class="mt-3">
      <p>День {{ pending.day }} · {{ pending.unlockedCharacters.length }} зн. · {{ pending.coins }} меди</p>
      <p class="my-2 text-amber-200">
        Текущий прогресс будет заменён. Сначала скачайте его копию.
      </p>
      <button
        type="button"
        class="mr-2 rounded-lg bg-white/10 px-3 py-2"
        :disabled="busy"
        @click="pending = null"
      >
        Отмена
      </button>
      <button
        type="button"
        class="rounded-lg bg-rose-900 px-3 py-2"
        :disabled="busy"
        @click="restore"
      >
        Заменить прогресс
      </button>
    </div>
  </section>
</template>
