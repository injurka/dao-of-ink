<script setup lang="ts">
import type { ReviewQuizItem, ReviewQuizMode, ReviewQuizQuestion } from '@dao-of-ink/domain'
import { allCharacters } from '@dao-of-ink/data'
import {
  buildReviewQuizQuestion,
  characterToQuizItem,
  getFreePracticeReviewIds,
  MEANING_REVIEW_RULES,
} from '@dao-of-ink/domain'
import { useResizeObserver } from '@vueuse/core'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

type ReviewFilter = 'all' | 'chars' | 'words' | 'mistakes'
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
const emit = defineEmits<{ continue: [], practice: [id: string] }>()

const inventory = useInventoryStore()
const ui = useUiStore()
const { isShort } = useViewportLayout()
const promptRow = useTemplateRef<HTMLElement>('promptRow')
const heading = useTemplateRef<HTMLElement>('heading')
const continueButton = useTemplateRef<HTMLButtonElement>('continueButton')

const catalog = new Map(allCharacters.map(character => [character.id, character]))
const fallbackCatalog = allCharacters.map(characterToQuizItem)
const filter = ref<ReviewFilter>('all')
const freePracticeQueue = ref<QueueEntry[]>([])
const isFreePractice = ref(false)
const batchSize = MEANING_REVIEW_RULES.dailyCardLimit
const batchCount = ref(0)
const batchCorrect = ref(0)
const batchInk = ref(0)
const batchDone = ref(false)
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
const attempted = ref(new Set<string>())
const showTotals = ref(false)

const charDueIds = computed(() => inventory.pendingMeaningIds)
const mistakes = computed(() => inventory.studyHistory.mistakes)
const missedWriting = computed(() => mistakes.value.flatMap((item) => {
  const character = item.kind === 'writing' && catalog.get(item.id)

  return character && inventory.unlockedCharacters.includes(item.id) ? [character] : []
}))
const missedCards = computed(() => {
  const cards: QueueEntry[] = []

  for (const { id, kind } of mistakes.value) {
    if (kind !== 'writing' && buildTargetItem({ id, kind }))
      cards.push({ id, kind })
  }

  return cards.sort((a, b) => (attempted.value.has(a.id) ? 1 : 0) - (attempted.value.has(b.id) ? 1 : 0))
})
const learnedPool = computed(() => {
  const chars = inventory.unlockedCharacters
    .map(id => catalog.get(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map(characterToQuizItem)

  return [...chars, ...inventory.unlockedCompoundWords]
})
const wordDueIds = computed(() => inventory.dueWordReviewIds)
const filters = computed(() => [
  { key: 'all', label: 'Все', count: 0 },
  { key: 'chars', label: 'Знаки', count: 0 },
  { key: 'words', label: 'Слова', count: 0 },
  { key: 'mistakes', label: 'Ошибки', count: mistakes.value.length },
] as const)
const dueQueue = computed<QueueEntry[]>(() => {
  if (filter.value === 'mistakes')
    return []

  const chars = charDueIds.value.slice(0, batchSize).map(id => ({ id, kind: 'char' as const }))
  const words = wordDueIds.value.slice(0, batchSize).map(id => ({ id, kind: 'word' as const }))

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
const remaining = computed(() => isFreePractice.value ? Math.max(0, freePracticeQueue.value.length - Number(answer.value !== undefined)) : dueQueue.value.length)
const lastInBatch = computed(() => batchCount.value >= batchSize || remaining.value === 0)
const batchTotal = computed(() => Math.min(batchSize, batchCount.value + remaining.value))
const inkUsedCount = computed(() => Math.min(inventory.totalInkReviewsToday, MEANING_REVIEW_RULES.dailyCardLimit))
const hasInkRewardLeft = computed(() => inventory.inkReviewsLeft > 0)
const hasFreePracticeCandidates = computed(() =>
  filter.value === 'words'
    ? inventory.unlockedCompoundWords.length > 0
    : filter.value === 'chars'
      ? inventory.dailyStudyCharacters.length > 0
      : inventory.dailyStudyCharacters.length > 0 || inventory.unlockedCompoundWords.length > 0)

watch([filter, () => inventory.day], () => {
  attempted.value.clear()
  showTotals.value = false
  resetBatch()
}, { immediate: true })
watch(dueQueue, (queue) => {
  if (isFreePractice.value || batchDone.value || answer.value !== undefined)
    return

  const active = question.value

  if (!active || !queue.some(e => e.id === active.reviewId && e.kind === active.itemKind))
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
function resetBatch(practice: QueueEntry[] = []) {
  batchCount.value = 0
  batchCorrect.value = 0
  batchInk.value = 0
  batchDone.value = false
  isFreePractice.value = practice.length > 0
  freePracticeQueue.value = practice.slice(0, batchSize)
  answer.value = undefined
  nextQuestion()
}
function advance() {
  if (!lastInBatch.value) {
    nextQuestion()

    return
  }

  question.value = undefined
  batchDone.value = true
  void nextTick(() => continueButton.value?.focus())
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

  resetBatch(batch)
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
    const reviewIndex = sessionStep.value

    const quiz = buildReviewQuizQuestion({
      target,
      learnedPool: learnedPool.value,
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

  if (active.isFreePractice) {
    attempted.value.add(active.reviewId)
    void trackSave(inventory.recordPractice(active.itemKind, active.reviewId, correct))
  }
  else {
    const result = inventory.answerCard(
      active.itemKind,
      active.reviewId,
      active.day,
      correct,
    )

    if (!result) {
      nextQuestion()

      return
    }

    earned.value = result.inkEarned
    void trackSave(result.saved)
  }

  sessionStep.value += 1
  batchCount.value += 1
  batchCorrect.value += Number(correct)
  batchInk.value += earned.value
  answer.value = choice
}

useResizeObserver(promptRow, fitPrompt)
</script>

<template>
  <div class="mx-auto flex max-h-full min-h-0 min-w-0 w-full max-w-[34rem] flex-1 flex-col gap-2">
    <div class="review-tabs flex shrink-0 flex-wrap items-center justify-between gap-1.5 px-0.5 sm:gap-2 sm:px-1">
      <div class="inline-flex min-w-0 shrink items-center rounded-full border border-sky-200/20 bg-sky-950/50 p-0.5 text-[10px] sm:text-[11px]">
        <button
          v-for="tab in filters"
          :key="tab.key"
          type="button"
          class="review-filter inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-full px-1.5 font-medium transition-colors sm:px-2.5"
          :class="filter === tab.key ? 'bg-sky-400/25 text-sky-50' : 'text-sky-200/80 hover:text-sky-100'"
          :aria-pressed="filter === tab.key"
          :disabled="saving"
          @click="filter = tab.key"
        >
          {{ tab.label }}
          <span v-if="tab.count" class="font-mono text-[9px] opacity-80 tabular-nums sm:text-[10px]">{{ tab.count }}</span>
        </button>
      </div>
      <button
        v-if="filter !== 'mistakes'"
        type="button"
        :aria-expanded="showTotals"
        aria-label="Объём повторения и награды"
        class="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-sky-200/20 bg-sky-950/45 px-2 py-1 text-[10px] text-sky-100 sm:px-2.5 sm:text-[11px]"
        :title="question?.isFreePractice
          ? 'Свободная тренировка'
          : hasInkRewardLeft
            ? `Тушь за смену: ${inkUsedCount}/${MEANING_REVIEW_RULES.dailyCardLimit}`
            : 'Следующие карточки без награды'"
        @click="showTotals = !showTotals"
      >
        <template v-if="question?.isFreePractice">
          <span class="i-mdi-infinity text-xs text-emerald-300" aria-hidden="true" />
          <span class="sm:hidden">Без туши</span>
          <span class="hidden sm:inline">Свободная тренировка</span>
        </template>
        <template v-else-if="hasInkRewardLeft">
          <span class="i-mdi-water text-xs text-cyan-300" aria-hidden="true" />
          <span class="hidden text-sky-200/80 sm:inline">За тушь</span>
          <span class="font-mono tabular-nums">{{ inkUsedCount }}/{{ MEANING_REVIEW_RULES.dailyCardLimit }}</span>
        </template>
        <template v-else>
          <span class="i-mdi-brain text-xs text-sky-300" aria-hidden="true" />
          <span class="sm:hidden">Без туши</span>
          <span class="hidden sm:inline">Без награды</span>
        </template>
        <span aria-hidden="true" :class="showTotals ? 'i-mdi-chevron-up' : 'i-mdi-chevron-down'" />
      </button>
    </div>
    <section
      aria-label="Повторение"
      class="pointer-events-auto min-h-0 min-w-0 overflow-y-auto overscroll-contain [font-family:system-ui,sans-serif]"
    >
      <div v-if="showTotals" class="mb-2 rounded-lg border border-sky-200/20 bg-sky-950/90 p-2 text-xs text-sky-50">
        <p class="m-0 font-semibold">
          Доступно {{ charDueIds.length + wordDueIds.length }} · Знаки {{ charDueIds.length }} · Слова {{ wordDueIds.length }}
        </p>
        <p class="mb-0 mt-1">
          За первые {{ batchSize }} карточек дня можно получить до {{ batchSize * MEANING_REVIEW_RULES.inkPerCorrectAnswer }} туши. Повторять ошибки и тренироваться можно без ограничений.
        </p>
      </div>
      <div v-if="batchDone" class="review-question rounded-2xl border border-sky-200/30 p-4 text-center text-sm text-sky-50">
        <h2 tabindex="-1" class="m-0 text-lg text-sky-100">
          Серия завершена
        </h2>
        <p role="status" class="my-2">
          Верно {{ batchCorrect }} из {{ batchCount }} · +{{ batchInk }} туши
        </p>
        <p v-if="!hasInkRewardLeft && !isFreePractice" class="text-xs text-sky-200">
          Тушь дают за верные ответы на первые пять карточек дня. Дальше можно заниматься без награды.
        </p>
        <div class="mt-3 flex flex-wrap justify-center gap-2">
          <button
            ref="continueButton"
            type="button"
            class="min-h-10 rounded-lg bg-sky-200 px-3 font-semibold text-sky-950 hover:bg-sky-100"
            @click="ui.setScreen('shop')"
          >
            В лавку
          </button>
          <button
            v-if="filter !== 'mistakes'"
            type="button"
            class="min-h-10 rounded-lg border border-sky-200/40 px-3 hover:bg-sky-900"
            @click="dueQueue.length ? resetBatch() : startFreePractice()"
          >
            {{ dueQueue.length ? 'Продолжить' : 'Свободная тренировка' }}
          </button>
          <button
            v-if="mistakes.length || filter === 'mistakes'"
            type="button"
            class="min-h-10 rounded-lg border border-rose-200/40 px-3 hover:bg-sky-900"
            @click="filter === 'mistakes' ? resetBatch() : filter = 'mistakes'"
          >
            Разобрать ошибки
          </button>
        </div>
      </div>
      <div v-else-if="question">
        <div
          class="review-question rounded-2xl border border-[#8ccbeb]/30 px-3 text-[#eef8ff] sm:px-5"
          :class="isShort ? 'py-2' : 'py-3.5 sm:py-4'"
        >
          <div class="text-center" :class="isShort ? 'mb-2' : 'mb-3 sm:mb-4'">
            <p class="m-0 text-sm font-medium leading-snug text-[#b3d2e3]">
              {{ modeHint[question.quiz.mode] }} · {{ batchCount + Number(answer === undefined) }} из {{ batchTotal }}
            </p>
            <div ref="promptRow" class="review-prompt mt-1.5 flex h-[4.6875rem] items-center justify-center gap-1.5">
              <h2
                ref="heading"
                tabindex="-1"
                class="m-0 min-w-0 max-w-full text-balance font-semibold [overflow-wrap:anywhere]"
                :class="question.quiz.promptLang === 'zh'
                  ? 'text-5xl font-mono leading-none sm:text-6xl'
                  : question.quiz.promptLang === 'zh-Latn-pinyin' ? 'text-3xl font-mono leading-tight' : 'text-2xl leading-[1.15]'"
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

        <div class="review-result mt-2">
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
              @click="saveFailed ? trackSave(inventory.save()) : advance()"
            >
              {{ saveFailed ? 'Повторить' : lastInBatch ? 'Итоги' : 'Далее' }}
              <span v-if="!saveFailed" class="i-mdi-arrow-right hidden text-sm sm:inline-block" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      <div v-else-if="filter === 'mistakes'" class="review-question rounded-2xl border border-sky-200/30 p-4 text-center text-sky-50">
        <h2 class="m-0 text-base">
          Работа над ошибками
        </h2>
        <p class="mb-3 mt-1 text-xs text-sky-200">
          {{ missedCards.length || missedWriting.length ? 'Верный ответ уберёт ошибку из списка. Тренировка без наград и затрат туши.' : 'Ошибок для разбора пока нет.' }}
        </p>
        <button
          v-if="missedCards.length"
          type="button"
          class="min-h-10 rounded-lg bg-sky-200 px-3 text-sm font-medium text-sky-950 hover:bg-sky-100"
          @click="resetBatch(missedCards)"
        >
          Повторить карточки · {{ Math.min(batchSize, missedCards.length) }}
        </button>
        <div v-if="missedWriting.length" class="mt-3 flex flex-wrap justify-center gap-2">
          <button
            v-for="character in missedWriting.slice(0, batchSize)"
            :key="character.id"
            type="button"
            class="min-h-10 rounded-lg border border-sky-200/40 px-2 text-sm hover:bg-sky-900"
            @click="emit('practice', character.id)"
          >
            Прописать <span lang="zh" class="text-lg text-amber-200">{{ character.char }}</span>
          </button>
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
@media (max-width: 430px) {
  .review-filter {
    padding-inline: 0.32rem;
  }
}
@media (max-height: 540px) {
  .review-prompt {
    height: 2.8rem;
    margin-top: 0;
  }
  .review-result {
    margin-top: 0.25rem;
  }
  .review-result > div {
    padding-block: 0.2rem;
  }
}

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
