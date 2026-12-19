<script setup lang="ts">
import { passTrials } from '@dao-of-ink/domain'
import KitCursor from '~/01.kit/kit-cursor/ui/kit-cursor.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'

const emit = defineEmits<{ deliver: [] }>()
defineExpose({ open })

const inventory = useInventoryStore()
const exam = useTemplateRef('exam')

const hint = ref('')

const busy = ref(false)
const index = ref(inventory.progression.passAnswers ?? 0)
const trial = computed(() => passTrials[index.value])

async function answer(choice: string) {
  if (busy.value)
    return

  busy.value = true

  try {
    const correct = await inventory.answerPassTrial(index.value, choice)

    if (correct)
      index.value++

    hint.value = correct ? '' : trial.value.hint
    playUiSound(correct ? 'seal' : 'remove')
  }
  finally {
    busy.value = false
  }
}
function finish() {
  exam.value?.close()
  emit('deliver')
}
function open() {
  exam.value?.showModal()
}
</script>

<template>
  <dialog ref="exam" class="m-auto max-w-[94vw] w-[480px] max-h-[92dvh] rounded-2xl bg-[#f0dfbe] text-[#3b2417] shadow-xl border-4 border-[#a86833] p-5 backdrop:bg-black/70" aria-label="Последняя почта">
    <KitCursor in-dialog />
    <div class="flex items-center justify-between mb-3">
      <h2 class="font-serif font-bold text-xl">
        Последняя почта · {{ index }}/{{ passTrials.length }}
      </h2>
      <button class="p-2" aria-label="Отложить" @click="exam?.close()">
        <span class="i-mdi-close block" />
      </button>
    </div>
    <template v-if="trial">
      <p class="mb-4">
        {{ trial.prompt }}
      </p>
      <button
        v-for="choice in trial.options"
        :key="choice"
        class="block w-full mb-2 p-2 rounded-lg text-lg font-bold bg-[#fff4dd] hover:bg-[#ffce84] border border-[#ac8248]"
        :disabled="busy"
        @click="answer(choice)"
      >
        {{ choice }}
      </button>
      <p v-if="hint" role="status" class="text-[#8f3426]">
        {{ hint }} Попробуйте ещё раз.
      </p>
    </template>
    <template v-else>
      <div class="text-center font-serif text-5xl text-[#9c3521]">
        信
      </div>
      <p class="my-4">
        Все пять посланий сверены. Глашатай ставит печать перевала. Осталось передать письмо Мэй.
      </p>
      <button class="w-full bg-[#8d351f] text-amber-50 rounded-lg py-3" :disabled="busy" @click="finish">
        Отправить письмо
      </button>
    </template>
  </dialog>
</template>
