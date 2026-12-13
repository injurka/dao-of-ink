<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters } from '@dao-of-ink/data'
import { MEANING_REVIEW_RULES } from '@dao-of-ink/domain'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

defineProps<{ continueLabel: string }>()
const emit = defineEmits<{ continue: [] }>()

const inventory = useInventoryStore()
const catalog = new Map(allCharacters.map(character => [character.id, character]))

const question = shallowRef<{
  day: number
  target: CharacterData
  reverse: boolean
  choices: string[]
}>()
const answer = ref<string>()
const earned = ref(0)
const saving = ref(false)
const saveFailed = ref(false)
const heading = ref<HTMLElement>()
const continueButton = ref<HTMLButtonElement>()

const correctChoice = computed(() => question.value && choiceText(question.value.target, question.value.reverse))
const remaining = computed(() => inventory.dueMeaningReviewIds.length)

watch([() => inventory.day, () => inventory.dueMeaningReviewIds], ([day, ids]) => {
  const active = question.value

  if (!active || active.day !== day || (answer.value === undefined && !ids.includes(active.target.id)))
    nextQuestion()
}, { immediate: true })

function shuffle<T>(items: readonly T[], seed: number) {
  const shuffled = [...items]

  for (let index = shuffled.length - 1; index > 0; index--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const other = Math.floor(seed / 0x100000000 * (index + 1))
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
  const day = inventory.day
  const target = catalog.get(inventory.dueMeaningReviewIds[0] ?? '')

  answer.value = undefined
  earned.value = 0

  if (target) {
    const reverse = inventory.meaningReviewsToday % 2 === 1
    const choices = new Set([choiceText(target, reverse)])
    // При повторном открытии карточка сохраняет варианты и их порядок.
    let seed = day

    for (const codePoint of target.id)
      seed = Math.imul(seed, 31) + codePoint.charCodeAt(0)

    for (const other of shuffle(allCharacters, seed)) {
      if (choices.size === 4)
        break

      if (other.char !== target.char && other.translation && other.translation !== target.translation)
        choices.add(choiceText(other, reverse))
    }

    question.value = { day, target, reverse, choices: shuffle([...choices], seed + 1) }
  }
  else {
    question.value = undefined
  }

  if (previous)
    void nextTick(() => (continueButton.value ?? heading.value)?.focus())
}
async function trackSave(saved: Promise<void>) {
  saving.value = true
  saveFailed.value = false

  try {
    await saved
  }
  catch {
    saveFailed.value = true
  }
  finally {
    saving.value = false
  }
}
function choose(choice: string) {
  const active = question.value

  if (!active || answer.value !== undefined || saving.value)
    return

  const result = inventory.answerMeaningReview(active.target.id, active.day, choice === correctChoice.value)

  if (!result) {
    nextQuestion()

    return
  }

  answer.value = choice
  earned.value = result.inkEarned
  void trackSave(result.saved)
}
</script>

<template>
  <div class="flex max-h-full min-h-0 min-w-0 flex-1 flex-col gap-2">
    <p v-if="question" class="m-0 shrink-0 px-3 text-center text-xs leading-snug text-sky-100 drop-shadow-sm">
      Одна попытка на знак в день · верный ответ даёт до {{ MEANING_REVIEW_RULES.inkPerCorrectAnswer }} туши
    </p>
    <section class="review-panel pointer-events-auto min-h-0 min-w-0 overflow-y-auto rounded-2xl border border-sky-200/30 p-3 text-sky-50 shadow-xl backdrop-blur-md sm:p-5" aria-label="Повторение">
      <div v-if="question" :key="`${question.target.id}-${question.reverse}`" class="review-card">
        <p v-if="answer === undefined && inventory.ink >= inventory.inkCapacity" class="mb-3 text-center text-xs text-sky-200">
          Флакон полон. Можно вернуться к карточкам после письма.
        </p>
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
        <div
          class="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t pt-2"
          :class="answer === undefined ? 'border-transparent' : 'border-sky-200/12'"
        >
          <p role="status" class="flex h-9 min-w-0 items-center text-xs sm:text-sm">
            <span v-if="answer !== undefined" class="review-feedback">
              <template v-if="saveFailed">
                Ошибка сохранения
              </template>
              <template v-else-if="answer !== correctChoice">
                Неверно<span class="sr-only">. Верный ответ — {{ correctChoice }}</span>
              </template>
              <template v-else-if="earned">
                <span class="inline-flex flex-wrap items-center gap-x-2">
                  Верно
                  <strong class="review-reward inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-cyan-400/16 px-2 py-0.5 text-cyan-100">
                    <span class="i-mdi-water text-cyan-300" aria-hidden="true" />
                    +{{ earned }} туши
                  </strong>
                </span>
              </template>
              <template v-else>
                Верно · резервуар полон
              </template>
            </span>
          </p>
          <button
            type="button"
            class="h-9 min-w-20 rounded-lg px-2 border border-sky-300/50 bg-sky-400/18 text-xs transition-colors enabled:hover:bg-sky-400/30 disabled:opacity-40 sm:text-sm"
            :class="{ invisible: answer === undefined }"
            :aria-label="saveFailed ? 'Сохранить тушь снова' : undefined"
            :disabled="answer === undefined || saving"
            @click="saveFailed ? trackSave(inventory.save()) : nextQuestion()"
          >
            {{ saveFailed ? 'Повторить' : remaining > 0 ? 'Далее' : 'Завершить' }}
          </button>
        </div>
      </div>
      <div v-else-if="inventory.meaningReviewsToday > 0" class="py-4 text-center">
        <h2 ref="heading" tabindex="-1" class="m-0 text-lg font-semibold">
          Повторение на сегодня завершено
        </h2>
        <p class="mb-0 mt-2 text-sm text-sky-200">
          Новая подборка откроется на рассвете.
        </p>
        <button
          ref="continueButton"
          type="button"
          data-coach="writing-review-continue"
          class="mt-4 rounded-lg border border-sky-300/60 bg-sky-400/20 px-4 py-2 text-sm font-semibold text-sky-50 hover:bg-sky-400/30 focus-visible:outline-2 focus-visible:outline-sky-200"
          @click="emit('continue')"
        >
          {{ continueLabel }}
        </button>
      </div>
      <p v-else class="text-sm">
        Изучите первый знак, чтобы начать повторение.
      </p>
    </section>
  </div>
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
