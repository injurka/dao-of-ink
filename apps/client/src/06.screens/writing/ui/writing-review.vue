<script setup lang="ts">
import type { ReviewQuizItem, ReviewQuizMode, ReviewQuizQuestion } from '@dao-of-ink/domain'
import { allCharacters, lexicon } from '@dao-of-ink/data'
import {
  buildReviewQuizQuestion,
  characterToQuizItem,
  getFreePracticeReviewIds,
  getUnlockedCompoundLexemes,
  MEANING_REVIEW_RULES,
} from '@dao-of-ink/domain'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

type ReviewFilter = 'all' | 'chars' | 'words'

interface QueueEntry {
  id: string
  kind: 'char' | 'word'
}

interface ActiveQuestion {
  day: number
  reviewId: string
  itemKind: 'char' | 'word'
  isFreePractice: boolean
  quiz: ReviewQuizQuestion
}

defineProps<{ continueLabel: string }>()
const emit = defineEmits<{ continue: [] }>()

const inventory = useInventoryStore()

const catalog = new Map(allCharacters.map(character => [character.id, character]))
const fallbackCatalog = allCharacters.map(characterToQuizItem)
const filter = ref<ReviewFilter>('all')
const freePracticeQueue = ref<QueueEntry[]>([])
const isFreePractice = ref(false)
const sessionStep = ref(0)
const question = shallowRef<ActiveQuestion>()
const answer = ref<string>()
const earned = ref(0)
const saving = ref(false)
const saveFailed = ref(false)
const heading = ref<HTMLElement>()
const continueButton = ref<HTMLButtonElement>()
const modeHint: Record<ReviewQuizMode, string> = {
  'char-to-meaning': 'Выберите перевод',
  'meaning-to-char': 'Выберите китайский знак',
  'char-to-pinyin': 'Выберите чтение и тон',
  'pinyin-to-char': 'Выберите знак по пиньиню',
}

const charDueIds = computed(() =>
  [...new Set([...inventory.dueMeaningReviewIds, ...inventory.overdueMeaningReviewIds])])
const wordDueIds = computed(() => inventory.dueWordReviewIds)

const dueQueue = computed<QueueEntry[]>(() => {
  const chars = charDueIds.value.map(id => ({ id, kind: 'char' as const }))
  const words = wordDueIds.value.map(id => ({ id, kind: 'word' as const }))

  if (filter.value === 'chars')
    return chars

  if (filter.value === 'words')
    return words

  const merged: QueueEntry[] = []
  let ci = 0
  let wi = 0

  while (ci < chars.length || wi < words.length) {
    for (let k = 0; k < 2 && ci < chars.length; k++)
      merged.push(chars[ci++]!)

    if (wi < words.length)
      merged.push(words[wi++]!)
  }

  return merged
})

const remaining = computed(() => isFreePractice.value ? freePracticeQueue.value.length : dueQueue.value.length)
const inkUsedCount = computed(() => Math.min(inventory.totalInkReviewsToday, MEANING_REVIEW_RULES.dailyCardLimit))
const hasInkRewardLeft = computed(() => inventory.totalInkReviewsToday < MEANING_REVIEW_RULES.dailyCardLimit)
const hasFreePracticeCandidates = computed(() =>
  filter.value === 'words'
    ? inventory.unlockedCompoundWords.length > 0
    : filter.value === 'chars'
      ? inventory.dailyStudyCharacters.length > 0
      : inventory.dailyStudyCharacters.length > 0 || inventory.unlockedCompoundWords.length > 0)

watch([() => inventory.day, dueQueue], ([day, queue]) => {
  if (isFreePractice.value) {
    if (question.value && question.value.day !== day)
      isFreePractice.value = false
    else
      return
  }

  const active = question.value

  if (!active || active.day !== day || (answer.value === undefined && !queue.some(e => e.id === active.reviewId && e.kind === active.itemKind)))
    nextQuestion()
}, { immediate: true })

watch(filter, () => {
  isFreePractice.value = false
  freePracticeQueue.value = []
  nextQuestion()
})

function hashId(day: number, id: string): number {
  let seed = day

  for (const codePoint of id)
    seed = Math.imul(seed, 31) + codePoint.charCodeAt(0)

  return seed >>> 0
}
function formatQuestionText(text: string, lang: 'zh' | 'ru' | 'zh-Latn-pinyin'): string {
  return lang === 'zh-Latn-pinyin' ? formatPinyin(text) : text
}
function buildTargetItem(entry: QueueEntry): ReviewQuizItem | null {
  if (entry.kind === 'word')
    return inventory.unlockedCompoundWords.find(word => word.id === entry.id) ?? null

  const baseChar = catalog.get(entry.id)

  return baseChar ? characterToQuizItem(baseChar) : null
}

function startFreePractice() {
  const day = inventory.day
  const charIds = filter.value === 'words'
    ? []
    : getFreePracticeReviewIds(
        inventory.dailyStudyCharacters,
        inventory.meaningReviewProgress,
        8,
        day + sessionStep.value,
      )
  const wordIds = filter.value === 'chars'
    ? []
    : getFreePracticeReviewIds(
        inventory.unlockedCompoundWords.map(w => w.id),
        inventory.wordReviewProgress,
        6,
        day + sessionStep.value,
      )

  const batch: QueueEntry[] = []
  let ci = 0
  let wi = 0

  while (ci < charIds.length || wi < wordIds.length) {
    if (ci < charIds.length)
      batch.push({ id: charIds[ci++]!, kind: 'char' })

    if (wi < wordIds.length)
      batch.push({ id: wordIds[wi++]!, kind: 'word' })
  }

  if (batch.length === 0)
    return

  freePracticeQueue.value = batch
  isFreePractice.value = true
  nextQuestion()
}

function nextQuestion() {
  const previous = question.value
  const day = inventory.day

  if (isFreePractice.value && previous?.isFreePractice && answer.value !== undefined)
    freePracticeQueue.value = freePracticeQueue.value.slice(1)

  const nextEntry = isFreePractice.value ? freePracticeQueue.value[0] : dueQueue.value[0]

  if (isFreePractice.value && !nextEntry)
    isFreePractice.value = false

  answer.value = undefined
  earned.value = 0

  const target = nextEntry ? buildTargetItem(nextEntry) : null

  if (nextEntry && target) {
    const unlockedItems = inventory.unlockedCharacters
      .map(id => catalog.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map(characterToQuizItem)
    const unlockedWords = getUnlockedCompoundLexemes(inventory.unlockedCharacters, lexicon)
    const learnedPool: ReviewQuizItem[] = [...unlockedItems, ...unlockedWords]
    const reviewIndex = sessionStep.value

    const quiz = buildReviewQuizQuestion({
      target,
      learnedPool,
      fallbackCatalog,
      reviewIndex,
      seed: hashId(day + reviewIndex, target.id),
      choiceCount: 4,
    })

    question.value = {
      day,
      reviewId: nextEntry.id,
      itemKind: nextEntry.kind,
      isFreePractice: isFreePractice.value,
      quiz,
    }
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

  const correct = choice === active.quiz.correctChoice
  sessionStep.value += 1

  if (active.isFreePractice) {
    answer.value = choice
    earned.value = 0

    return
  }

  const result = active.itemKind === 'word'
    ? inventory.answerWordReview(active.reviewId, active.day, correct)
    : inventory.answerExtraMeaningReview(active.reviewId, active.day, correct)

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
    <div class="flex shrink-0 flex-nowrap items-center justify-between gap-1.5 px-0.5 sm:gap-2 sm:px-1">
      <div class="inline-flex min-w-0 shrink items-center rounded-full border border-sky-200/20 bg-sky-950/50 p-0.5 text-[10px] sm:text-[11px]">
        <button
          type="button"
          class="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 font-medium transition-colors sm:px-2.5"
          :class="filter === 'all' ? 'bg-sky-400/25 text-sky-50' : 'text-sky-200/70 hover:text-sky-100'"
          @click="filter = 'all'"
        >
          <span>Все</span>
          <span class="font-mono text-[9px] opacity-75 tabular-nums sm:text-[10px]">{{ charDueIds.length + wordDueIds.length }}</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 font-medium transition-colors sm:px-2.5"
          :class="filter === 'chars' ? 'bg-sky-400/25 text-sky-50' : 'text-sky-200/70 hover:text-sky-100'"
          @click="filter = 'chars'"
        >
          <span>Знаки</span>
          <span class="font-mono text-[9px] opacity-75 tabular-nums sm:text-[10px]">{{ charDueIds.length }}</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 font-medium transition-colors sm:px-2.5"
          :class="filter === 'words' ? 'bg-sky-400/25 text-sky-50' : 'text-sky-200/70 hover:text-sky-100'"
          @click="filter = 'words'"
        >
          <span>Слова</span>
          <span class="font-mono text-[9px] opacity-75 tabular-nums sm:text-[10px]">{{ wordDueIds.length }}</span>
        </button>
      </div>
      <span
        class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-sky-200/20 bg-sky-950/45 px-2 py-1 text-[10px] text-sky-100 sm:px-2.5 sm:text-[11px]"
        :title="question?.isFreePractice
          ? 'Свободная тренировка'
          : hasInkRewardLeft
            ? `Тушь за смену: ${inkUsedCount}/${MEANING_REVIEW_RULES.dailyCardLimit}`
            : 'Память FSRS · без доп. туши'"
      >
        <template v-if="question?.isFreePractice">
          <span class="i-mdi-infinity text-xs text-emerald-300" aria-hidden="true" />
          <span class="sm:hidden">Тренировка</span>
          <span class="hidden sm:inline">Свободная тренировка</span>
        </template>
        <template v-else-if="hasInkRewardLeft">
          <span class="i-mdi-water text-xs text-cyan-300" aria-hidden="true" />
          <span class="hidden text-sky-200/80 sm:inline">Тушь:</span>
          <span class="font-mono tabular-nums">{{ inkUsedCount }}/{{ MEANING_REVIEW_RULES.dailyCardLimit }}</span>
        </template>
        <template v-else>
          <span class="i-mdi-brain text-xs text-sky-300" aria-hidden="true" />
          <span class="sm:hidden">FSRS</span>
          <span class="hidden sm:inline">FSRS · без туши</span>
        </template>
      </span>
    </div>
    <section class="review-panel pointer-events-auto min-h-0 min-w-0 overflow-y-auto rounded-2xl border border-sky-200/30 p-3 text-sky-50 shadow-xl backdrop-blur-md sm:p-5" aria-label="Повторение">
      <div v-if="question" :key="`${question.quiz.item.id}-${question.quiz.mode}`" class="review-card">
        <p class="mb-1 text-center text-xs text-sky-200/85">
          {{ modeHint[question.quiz.mode] }}
          <span v-if="question.quiz.item.isWord" class="ml-1 rounded bg-sky-400/18 px-1.5 py-0.5 text-[10px] text-sky-100">
            Слово
          </span>
        </p>
        <div class="mb-3 flex items-center justify-center gap-2">
          <h2
            ref="heading"
            tabindex="-1"
            class="m-0 text-center font-semibold"
            :class="question.quiz.promptLang === 'zh' ? 'text-3xl' : question.quiz.promptLang === 'zh-Latn-pinyin' ? 'font-mono text-2xl text-amber-200' : 'text-lg'"
            :lang="question.quiz.promptLang"
          >
            {{ formatQuestionText(question.quiz.prompt, question.quiz.promptLang) }}
          </h2>
          <KitSpeakBtn
            :class="{ invisible: question.quiz.promptLang !== 'zh-Latn-pinyin' && answer === undefined }"
            :text="question.quiz.item.char"
            size="xs"
          />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="(choice, index) in question.quiz.choices"
            :key="choice"
            type="button"
            :lang="question.quiz.choiceLang"
            :aria-disabled="answer !== undefined"
            class="review-choice min-h-10 break-words rounded-lg border px-2 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-sky-200"
            :style="{ '--choice-delay': `${index * 35}ms` }"
            :class="[
              question.quiz.choiceLang === 'zh' ? 'text-xl' : question.quiz.choiceLang === 'zh-Latn-pinyin' ? 'font-mono text-sm' : 'text-sm',
              answer !== undefined && choice === question.quiz.correctChoice
                ? 'review-hit border-cyan-300/80 bg-cyan-400/25 text-cyan-50'
                : answer === choice
                  ? 'review-miss border-rose-400/70 bg-rose-950/75'
                  : 'border-sky-200/20 bg-sky-950/35 hover:border-sky-300/65 hover:bg-sky-400/12',
            ]"
            @click="choose(choice)"
          >
            {{ formatQuestionText(choice, question.quiz.choiceLang) }}
          </button>
        </div>

        <div
          class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200/15 bg-black/25 px-3 py-2 text-xs text-sky-100"
          :class="{ invisible: answer === undefined }"
        >
          <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span lang="zh-Hans" class="text-base font-semibold text-amber-100">{{ question.quiz.item.char }}</span>
            <span lang="zh-Latn-pinyin" class="font-mono text-amber-300/90">{{ formatPinyin(question.quiz.item.pinyin) }}</span>
            <span class="text-stone-300">— {{ question.quiz.item.translation }}</span>
          </div>
          <KitSpeakBtn :text="question.quiz.item.char" size="xs" />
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
              <template v-else-if="answer !== question.quiz.correctChoice">
                Неверно<span class="sr-only">. Верный ответ — {{ formatQuestionText(question.quiz.correctChoice, question.quiz.choiceLang) }}</span>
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
              <template v-else-if="question?.isFreePractice">
                Верно · свободная практика
              </template>
              <template v-else-if="!hasInkRewardLeft">
                Верно · память FSRS закреплена
              </template>
              <template v-else>
                Верно · резервуар полон
              </template>
            </span>
            <span v-else-if="inventory.ink >= inventory.inkCapacity" class="text-sky-200">
              Флакон полон
            </span>
          </p>
          <button
            type="button"
            class="h-9 w-24 rounded-lg px-2 border border-sky-300/50 bg-sky-400/18 text-xs transition-colors enabled:hover:bg-sky-400/30 disabled:opacity-40 sm:text-sm"
            :class="{ invisible: answer === undefined }"
            :aria-label="saveFailed ? 'Сохранить тушь снова' : undefined"
            :disabled="answer === undefined || saving"
            @click="saveFailed ? trackSave(inventory.save()) : nextQuestion()"
          >
            {{ saveFailed ? 'Повторить' : remaining > 0 ? 'Далее' : 'Завершить' }}
          </button>
        </div>
      </div>
      <div v-else-if="hasFreePracticeCandidates" class="py-4 text-center">
        <h2 ref="heading" tabindex="-1" class="m-0 text-lg font-semibold">
          {{ filter === 'words' && wordDueIds.length === 0 ? 'Созревшие слова пройдены' : 'Очередь повторения пройдена' }}
        </h2>
        <p class="mb-0 mt-2 text-sm text-sky-200">
          Новые карточки FSRS появятся по реальному времени, но можно продолжить свободную тренировку.
        </p>
        <div class="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            class="rounded-lg border border-emerald-300/50 bg-emerald-400/18 px-4 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-400/28 focus-visible:outline-2 focus-visible:outline-emerald-200"
            @click="startFreePractice"
          >
            Свободная тренировка карточек
          </button>
          <button
            ref="continueButton"
            type="button"
            data-coach="writing-review-continue"
            class="rounded-lg border border-sky-300/60 bg-sky-400/20 px-4 py-2 text-sm font-semibold text-sky-50 hover:bg-sky-400/30 focus-visible:outline-2 focus-visible:outline-sky-200"
            @click="emit('continue')"
          >
            {{ continueLabel }}
          </button>
        </div>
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
