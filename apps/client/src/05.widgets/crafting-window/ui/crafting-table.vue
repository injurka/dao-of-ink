<script setup lang="ts">
import { VueDraggableNext } from 'vue-draggable-next'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

const inventoryStore = useInventoryStore()
const alchemyStore = useAlchemyStore()

const tableComponents = ref<string[]>([])
const resultMessage = ref('')

async function handleCraft() {
  const res = await alchemyStore.craft(tableComponents.value)

  if (res.success) {
    resultMessage.value = `Успех! Вы создали: ${res.result.char} (${res.result.translation})`
    inventoryStore.addCharacter(res.result.id)
    tableComponents.value = [] // Очищаем стол после успеха
  }
  else {
    resultMessage.value = `Ошибка: ${res.error}`
  }
}
</script>

<template>
  <div class="p-6 max-w-4xl mx-auto bg-amber-50 rounded-lg shadow-md border border-amber-200">
    <h2 class="text-2xl font-bold mb-6 text-amber-900 border-b border-amber-300 pb-2">
      Стол Скрещивания (Алхимия)
    </h2>

    <div v-if="!inventoryStore.isLoaded" class="text-gray-500 mb-4">
      Загрузка инвентаря...
    </div>

    <div v-else class="flex gap-8">
      <!-- Инвентарь (Откуда берем) -->
      <div class="flex-1">
        <h3 class="mb-3 text-lg font-semibold text-amber-800">
          Полки с радикалами:
        </h3>
        <VueDraggableNext
          v-model="inventoryStore.unlockedCharacters"
          :group="{ name: 'items', pull: 'clone', put: false }"
          item-key="id"
          class="flex flex-wrap gap-3 min-h-32 p-4 border-2 border-dashed border-amber-300 bg-white rounded"
        >
          <template #item="{ element }">
            <div class="px-3 py-2 bg-amber-100 border-2 border-amber-400 cursor-move rounded-md font-bold text-lg hover:bg-amber-200 transition-colors shadow-sm">
              {{ element }}
            </div>
          </template>
        </VueDraggableNext>
      </div>

      <!-- Стол крафта (Куда кладем) -->
      <div class="flex-1">
        <h3 class="mb-3 text-lg font-semibold text-amber-800">
          Холст:
        </h3>
        <VueDraggableNext
          v-model="tableComponents"
          group="items"
          item-key="id"
          class="flex flex-wrap gap-3 min-h-32 p-4 border-2 border-dashed border-slate-400 bg-slate-50 rounded"
        >
          <template #item="{ element }">
            <div class="px-3 py-2 bg-slate-200 border-2 border-slate-500 cursor-move rounded-md font-bold text-lg shadow-sm">
              {{ element }}
            </div>
          </template>
        </VueDraggableNext>
      </div>
    </div>

    <div class="mt-8 flex items-center gap-4">
      <button
        class="px-6 py-3 bg-green-600 text-white font-bold rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md"
        :disabled="tableComponents.length < 2"
        @click="handleCraft"
      >
        Соединить
      </button>

      <div v-if="resultMessage" class="flex-1 p-3 rounded-md font-medium" :class="resultMessage.includes('Ошибка') ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'">
        {{ resultMessage }}
      </div>
    </div>
  </div>
</template>
