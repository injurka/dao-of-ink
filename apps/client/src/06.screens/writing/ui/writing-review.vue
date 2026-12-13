<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

const inventory = useInventoryStore()

const question = shallowRef<{
  target: CharacterData
  reverse: boolean
  choices: string[]
}>()
const answer = ref<string>()
const earned = ref(0)
const saving = ref(false)
const saveFailed = ref(false)
const heading = ref<HTMLElement>()

const learned = computed(() => {
  const ids = new Set(inventory.unlockedCharacters)

  return allCharacters.filter(character => ids.has(character.id) && character.translation.trim())
})
const correctChoice = computed(() => question.value && choiceText(question.value.target, question.value.reverse))

watch(learned, () => {
  if (!question.value)
    nextQuestion()
}, { immediate: true })

function shuffle<T>(items: readonly T[]) {
  const shuffled = [...items]

  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))

    const item = shuffled[index]!

    shuffled[index] = shuffled[other]!
    shuffled[other] = item
  }

  return shuffled
}
function choiceText(character: CharacterData, reverse: boolean) {
  return reverse ? character.char : character.translation
}
function nextQuestion() {
  const previous = question.value
  const candidates = learned.value.filter(character => character.id !== previous?.target.id)
  const target = shuffle(candidates)[0] ?? learned.value[0]

  if (!target)
    return

  const reverse = previous ? !previous.reverse : false
  const correct = choiceText(target, reverse)
  const choices = new Set([correct])
  const distractors = [...shuffle(learned.value), ...shuffle(allCharacters)]

  for (const other of distractors) {
    if (choices.size === 4)
      break

    if (other.char !== target.char && other.translation && other.translation !== target.translation)
      choices.add(choiceText(other, reverse))
  }

  question.value = { target, reverse, choices: shuffle([...choices]) }
  answer.value = undefined
  earned.value = 0

  if (previous)
    void nextTick(() => heading.value?.focus())
}
async function saveReward() {
  saving.value = true
  saveFailed.value = false

  try {
    await inventory.save()
  }
  catch {
    saveFailed.value = true
  }
  finally {
    saving.value = false
  }
}
async function choose(choice: string) {
  if (answer.value !== undefined)
    return

  answer.value = choice

  if (choice === correctChoice.value) {
    earned.value = inventory.creditReviewInk()

    if (earned.value > 0)
      await saveReward()
  }
}
</script>

<template>
  <section class="review-panel pointer-events-auto max-h-full min-w-0 flex-1 overflow-y-auto rounded-2xl border border-sky-200/30 p-3 text-sky-50 shadow-xl backdrop-blur-md sm:p-5" aria-label="Повторение">
    <div v-if="question" :key="`${question.target.id}-${question.reverse}`" class="review-card">
      <p class="mb-1 text-center text-xs text-sky-200/85">
        {{ question.reverse ? 'Выберите китайский знак' : 'Выберите перевод' }}
      </p>
      <h2
        ref="heading"
        tabindex="-1"
        class="mb-3 text-center font-semibold"
        :class="question.reverse ? 'text-lg' : 'text-3xl'"
        :lang="question.reverse ? 'ru' : 'zh'"
      >
        {{ question.reverse ? question.target.translation : question.target.char }}
      </h2>
      <div class="grid grid-cols-2 gap-2">
        <button
          v-for="(choice, index) in question.choices"
          :key="choice"
          type="button"
          :lang="question.reverse ? 'zh' : 'ru'"
          :aria-disabled="answer !== undefined"
          class="review-choice min-h-10 break-words rounded-lg border px-2 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-sky-200"
          :style="{ '--choice-delay': `${index * 35}ms` }"
          :class="[
            question.reverse ? 'text-xl' : 'text-sm',
            answer !== undefined && choice === correctChoice
              ? 'review-hit border-cyan-300/80 bg-cyan-400/25 text-cyan-50'
              : answer === choice
                ? 'review-miss border-rose-400/70 bg-rose-950/75'
                : 'border-sky-200/20 bg-sky-950/35 hover:border-sky-300/65 hover:bg-sky-400/12',
          ]"
          @click="choose(choice)"
        >
          {{ choice }}
        </button>
      </div>
      <div v-if="answer !== undefined" class="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p role="status" class="review-feedback text-sm">
          <template v-if="saveFailed">
            Не удалось сохранить тушь.
          </template>
          <template v-else-if="answer !== correctChoice">
            Верный ответ — {{ correctChoice }}
          </template>
          <template v-else>
            <span v-if="earned" class="inline-flex items-center gap-2">
              Верно
              <strong class="review-reward inline-flex items-center gap-1 rounded-full bg-cyan-400/16 px-2 py-0.5 text-cyan-100">
                <span class="i-mdi-water text-cyan-300" aria-hidden="true" />
                +{{ earned }} туши
              </strong>
            </span>
            <span v-else>Верно · резервуар полон</span>
          </template>
        </p>
        <button
          type="button"
          class="rounded-lg border border-sky-300/50 bg-sky-400/18 px-3 py-1.5 text-sm transition-colors hover:bg-sky-400/30 disabled:opacity-50"
          :disabled="saving"
          @click="saveFailed ? saveReward() : nextQuestion()"
        >
          {{ saveFailed ? 'Сохранить снова' : 'Далее' }}
        </button>
      </div>
    </div>
    <p v-else class="text-sm">
      Изучите первый знак, чтобы начать повторение.
    </p>
  </section>
</template>

<style scoped>
.review-panel {
  background:
    radial-gradient(ellipse at 50% 0%, #22648982, transparent 70%),
    linear-gradient(155deg, #10243aef, #101a2be5 70%, #143750f2);
  animation: review-enter 260ms ease-out both;
}

.review-card,
.review-feedback {
  animation: review-enter 240ms ease-out both;
}

.review-choice {
  animation: review-enter 240ms var(--choice-delay) ease-out both;
}

.review-choice.review-hit {
  animation: review-hit 520ms ease-out;
}

.review-choice.review-miss {
  animation: review-miss 280ms ease-out;
}

.review-reward {
  animation: review-hit 650ms ease-out;
}

@keyframes review-enter {
  from {
    transform: translateY(6px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

@keyframes review-hit {
  0% {
    box-shadow: inset 0 0 0 0 #72ebff00;
  }
  30% {
    box-shadow:
      inset 0 0 18px #72ebff60,
      0 0 12px #42c8ff55;
  }
  100% {
    box-shadow: inset 0 0 0 0 #72ebff00;
  }
}

@keyframes review-miss {
  0%,
  100% {
    transform: translateX(0);
  }
  25%,
  75% {
    transform: translateX(-3px);
  }
  50% {
    transform: translateX(3px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .review-panel,
  .review-card,
  .review-choice,
  .review-choice.review-hit,
  .review-choice.review-miss,
  .review-feedback,
  .review-reward {
    animation: none;
  }

  .review-choice {
    transition: none;
  }
}
</style>
