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
import { useResizeObserver } from '@vueuse/core'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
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

interface Props {
  continueLabel: string
}

defineProps<Props>()
const emit = defineEmits<{ continue: [] }>()

const inventory = useInventoryStore()
const { isShort } = useViewportLayout()
const promptRow = useTemplateRef<HTMLElement>('promptRow')
const heading = useTemplateRef<HTMLElement>('heading')
const continueButton = useTemplateRef<HTMLButtonElement>('continueButton')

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
watch([question, answer], fitPrompt, { flush: 'post' })

function fitPrompt() {
  const prompt = heading.value
  const availableHeight = promptRow.value?.getBoundingClientRect().height

  if (!prompt || !availableHeight)
    return

  prompt.style.removeProperty('font-size')

  if (prompt.getBoundingClientRect().height <= availableHeight)
    return

  const fontSize = Number.parseFloat(getComputedStyle(prompt).fontSize)

  for (let size = Math.ceil(fontSize) - 1; size > 0; size--) {
    prompt.style.fontSize = `${size}px`

    if (prompt.getBoundingClientRect().height <= availableHeight)
      break
  }
}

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

useResizeObserver(promptRow, fitPrompt)
</script>

<template>
  <div class="mx-auto flex max-h-full min-h-0 min-w-0 w-full max-w-[34rem] flex-1 flex-col gap-2">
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
    <section
      aria-label="Повторение"
      class="pointer-events-auto min-h-0 min-w-0 overflow-y-auto overscroll-contain [font-family:system-ui,sans-serif]"
    >
      <div v-if="question">
        <div
          class="review-question rounded-2xl border border-[#8ccbeb]/30 px-3 text-[#eef8ff] sm:px-5"
          :class="isShort ? 'py-2' : 'py-3.5 sm:py-4'"
        >
          <div class="text-center" :class="isShort ? 'mb-2' : 'mb-3 sm:mb-4'">
            <p class="m-0 text-sm font-medium leading-snug text-[#b3d2e3]">
              {{ modeHint[question.quiz.mode] }}
            </p>
            <div ref="promptRow" class="mt-1.5 flex h-[3.75rem] items-center justify-center gap-1.5 sm:h-[4.6875rem]">
              <h2
                ref="heading"
                tabindex="-1"
                class="m-0 min-w-0 max-w-full text-balance font-semibold [overflow-wrap:anywhere]"
                :class="question.quiz.promptLang === 'zh'
                  ? 'text-5xl font-mono leading-none sm:text-6xl'
                  : question.quiz.promptLang === 'zh-Latn-pinyin' ? 'text-3xl font-mono leading-tight' : 'text-2xl leading-tight'"
                :lang="question.quiz.promptLang"
              >
                {{ formatQuestionText(question.quiz.prompt, question.quiz.promptLang) }}
              </h2>
              <KitSpeakBtn
                v-if="question.quiz.promptLang === 'zh-Latn-pinyin' && answer === undefined"
                :text="question.quiz.item.char"
                class="!border-sky-200/30 !bg-sky-950/60 !text-sky-100 !shadow-none"
                size="md"
              />
            </div>
          </div>

          <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.25rem),1fr))] gap-1.5 sm:grid-cols-2 sm:gap-2">
            <button
              v-for="choice in question.quiz.choices"
              :key="choice"
              type="button"
              :lang="question.quiz.choiceLang"
              :aria-disabled="answer !== undefined"
              :tabindex="answer === undefined ? undefined : -1"
              class="grid min-h-11 grid-cols-[1fr_auto] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200 motion-reduce:transition-none sm:px-3"
              :class="[
                question.quiz.choiceLang === 'zh' ? 'text-xl font-mono' : question.quiz.choiceLang === 'zh-Latn-pinyin' ? 'font-mono text-base' : 'text-base',
                answer !== undefined && choice === question.quiz.correctChoice
                  ? 'border-[#71c6d6]/65 bg-[#164452] text-[#d3f5f8]'
                  : answer === choice
                    ? 'border-[#ca8a9e]/55 bg-[#392b40] text-[#f4d0dc]'
                    : answer !== undefined
                      ? 'border-sky-200/12 bg-[#102536] text-[#9bb7c8]'
                      : 'border-sky-200/20 bg-[#112a3c] hover:border-sky-200/60 hover:bg-[#19394e]',
              ]"
              @click="choose(choice)"
            >
              <span class="min-w-0 [overflow-wrap:anywhere]">{{ formatQuestionText(choice, question.quiz.choiceLang) }}</span>
              <span
                aria-hidden="true"
                class="w-4 text-base"
                :class="answer !== undefined && choice === question.quiz.correctChoice ? 'i-mdi-check' : answer === choice ? 'i-mdi-close' : ''"
              />
            </button>
          </div>
        </div>

        <div class="mt-2">
          <div
            class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 gap-y-1.5 rounded-xl border p-2.5 text-[#e7f2fa] sm:items-center sm:px-3"
            :class="answer === undefined ? 'border-transparent' : 'border-sky-200/23 bg-[#102536]'"
          >
            <div class="min-w-0">
              <p role="status" class="m-0 flex min-h-5 flex-wrap items-baseline gap-x-2 text-sm leading-snug">
                <template v-if="answer !== undefined">
                  <strong :class="answer === question.quiz.correctChoice ? 'text-[#a5e5ea]' : 'text-[#efb8ca]'">
                    {{ answer === question.quiz.correctChoice ? 'Верно' : 'Неверно' }}
                  </strong>
                  <span v-if="answer !== question.quiz.correctChoice" class="sr-only">
                    Верный ответ — {{ formatQuestionText(question.quiz.correctChoice, question.quiz.choiceLang) }}.
                  </span>
                  <span v-if="saveFailed" class="text-xs text-[#efb8ca]">Ошибка сохранения</span>
                  <span v-else-if="earned" class="text-xs text-[#aee4ef]">+{{ earned }} туши</span>
                  <span v-else-if="answer === question.quiz.correctChoice && !question.isFreePractice && inventory.ink >= inventory.inkCapacity" class="text-xs text-[#c6dce9]">Флакон полон</span>
                </template>
                <span v-else-if="inventory.ink >= inventory.inkCapacity" class="rounded-md bg-sky-950/90 px-2 py-0.5 text-xs text-sky-100">Флакон полон</span>
              </p>
              <div class="mt-1 flex min-h-6 min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug" :class="{ invisible: answer === undefined }">
                <span v-if="question.quiz.promptLang !== 'zh'" lang="zh-Hans" class="font-mono text-base">{{ question.quiz.item.char }}</span>
                <span lang="zh-Latn-pinyin" class="font-mono text-sm text-[#aee4ef]">{{ formatPinyin(question.quiz.item.pinyin) }}</span>
                <span class="text-sm text-[#c6dce9] [overflow-wrap:anywhere]">{{ question.quiz.item.translation }}</span>
                <KitSpeakBtn
                  :text="question.quiz.item.char"
                  class="!border-sky-200/30 !bg-sky-950/60 !text-sky-100 !shadow-none !transition-colors"
                  size="xs"
                />
              </div>
            </div>
            <button
              type="button"
              class="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-[#a8d7e9] px-2.5 py-1.5 text-sm font-semibold text-[#102536] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200 enabled:hover:bg-[#cbecf8] disabled:opacity-55 motion-reduce:transition-none sm:px-3"
              :class="{ invisible: answer === undefined }"
              :aria-label="saveFailed ? 'Сохранить тушь снова' : undefined"
              :disabled="answer === undefined || saving"
              @click="saveFailed ? trackSave(inventory.save()) : nextQuestion()"
            >
              {{ saveFailed ? 'Повторить' : remaining > 0 ? 'Далее' : 'Завершить' }}
              <span v-if="!saveFailed" class="i-mdi-arrow-right hidden text-sm sm:inline-block" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      <div v-else class="review-question rounded-2xl border border-[#8ccbeb]/30 p-4 text-center text-[#eef8ff] sm:p-5">
        <template v-if="hasFreePracticeCandidates">
          <h2 ref="heading" tabindex="-1" class="m-0 text-lg font-semibold">
            {{ filter === 'words' ? 'Все доступные слова повторены' : 'Очередь повторения пройдена' }}
          </h2>
          <div class="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              class="min-h-11 rounded-lg bg-[#a8d7e9] px-3 py-1.5 text-sm font-semibold text-[#102536] hover:bg-[#cbecf8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200"
              @click="startFreePractice"
            >
              Свободная тренировка
            </button>
            <button
              ref="continueButton"
              type="button"
              data-coach="writing-review-continue"
              class="min-h-11 rounded-lg border border-sky-200/25 bg-[#112a3c] px-3 py-1.5 text-sm font-medium hover:border-sky-200/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200"
              @click="emit('continue')"
            >
              {{ continueLabel }}
            </button>
          </div>
        </template>
        <p v-else class="m-0 text-sm">
          {{ filter === 'words'
            ? 'Изучите первые составные слова, чтобы начать повторение.'
            : 'Изучите первый знак, чтобы начать повторение.' }}
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.review-question {
  position: relative;
  isolation: isolate;
  overflow: clip;
  background:
    radial-gradient(ellipse at 50% 0%, #1b4660, transparent 70%), linear-gradient(155deg, #10293bed, #111e30f7 76%);
  box-shadow:
    inset 0 1px 0 #c6edff16,
    0 8px 22px #080f1c26;
}

.review-question::before {
  position: absolute;
  z-index: -1;
  inset: -43% -30% auto;
  height: 120%;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 48% 58%, #5dbbe05e, transparent 52%),
    linear-gradient(114deg, transparent 37%, #abedff31 49%, transparent 61%);
  mask-image: radial-gradient(ellipse at 50% 48%, black 25%, transparent 70%);
  content: '';
  animation: review-shimmer 9s ease-in-out infinite alternate;
}

@keyframes review-shimmer {
  from {
    transform: translateX(-18%) rotate(-7deg);
    opacity: 0.6;
  }

  to {
    transform: translateX(18%) rotate(5deg);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .review-question::before {
    animation: none;
  }
}
</style>
