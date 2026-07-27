<script setup lang="ts">
import HanziWriter from 'hanzi-writer'
import { onMounted, ref, watch } from 'vue'

const props = defineProps<{
  character: string
}>()

const writerRef = ref<HTMLElement | null>(null)
const message = ref('Нажмите на кнопку, чтобы начать тест!')
let writer: HanziWriter | null = null

watch(() => props.character, (newChar) => {
  if (writer && newChar) {
    writer.setCharacter(newChar)
  }
})

onMounted(() => {
  if (writerRef.value && props.character) {
    writer = HanziWriter.create(writerRef.value, props.character, {
      width: 200,
      height: 200,
      padding: 10,
      showOutline: true,
      strokeAnimationSpeed: 1.5,
      delayBetweenStrokes: 100,
      strokeColor: '#000000',
      outlineColor: '#ddd',
      drawingColor: '#333',
    })
  }
})

function animate() {
  if (writer)
    writer.animateCharacter()
}
function startQuiz() {
  if (writer) {
    message.value = 'Рисуйте прямо по сетке!'
    writer.quiz({
      onComplete: () => {
        message.value = 'Отлично! Вы написали правильно. +3 Туши!'
      },
      onMistake: () => {
        message.value = 'Ой! Ошибка в порядке или направлении черт.'
      },
    })
  }
}
</script>

<template>
  <div class="flex flex-col items-center p-6 max-w-sm mx-auto bg-amber-50 rounded-lg shadow-md border border-amber-200">
    <h2 class="text-xl font-bold mb-4 text-amber-900 border-b border-amber-300 w-full text-center pb-2">
      Режим Каллиграфии
    </h2>

    <!-- Сетка для Hanzi Writer -->
    <div
      ref="writerRef"
      class="bg-white border-2 border-amber-400 rounded-md shadow-inner cursor-crosshair mb-6 relative"
      style="background-image: linear-gradient(transparent 49%, #fcd34d 49%, #fcd34d 51%, transparent 51%), linear-gradient(90deg, transparent 49%, #fcd34d 49%, #fcd34d 51%, transparent 51%);"
    />

    <div class="flex gap-3 mb-4 w-full">
      <button class="flex-1 px-3 py-2 bg-amber-200 text-amber-900 font-medium rounded hover:bg-amber-300 transition-colors" @click="animate">
        Показать
      </button>
      <button class="flex-1 px-3 py-2 bg-red-600 text-white font-medium rounded hover:bg-red-700 transition-colors shadow" @click="startQuiz">
        Тест Памяти
      </button>
    </div>

    <div class="text-center h-10 font-medium flex items-center justify-center w-full rounded" :class="message.includes('Отлично') ? 'text-green-600 bg-green-50' : message.includes('Ошибка') ? 'text-red-600 bg-red-50' : 'text-amber-800'">
      {{ message }}
    </div>
  </div>
</template>
