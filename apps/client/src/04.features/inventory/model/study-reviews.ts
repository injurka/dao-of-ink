import type { CharacterData } from '@dao-of-ink/data'
import type { Ref } from 'vue'
import type { useGameSlot } from './game-slot'
import { lexicon } from '@dao-of-ink/data'
import { countMeaningReviewsToday, getDailyMeaningReviewIds, getDueWordReviewIds, getMeaningReviewInk, getOverdueMeaningReviewIds, getUnlockedCompoundLexemes, MEANING_REVIEW_RULES, recordStudyAnswer, reviewMeaningCard } from '@dao-of-ink/domain'
import { scheduleFsrsRecall } from '@dao-of-ink/infrastructure'
import { computed } from 'vue'

interface ReviewContext {
  isLoaded: Ref<boolean>
  srsClockMs: Ref<number>
  save: () => Promise<void>
  catalog: ReadonlyMap<string, CharacterData>
}

export function useStudyReviews(slot: ReturnType<typeof useGameSlot>, context: ReviewContext) {
  const { isLoaded, srsClockMs, save, catalog } = context
  const {
    day,
    ink,
    inkCapacity,
    seenHints,
    unlockedCharacters,
    dailyStudyCharacterIds,
    meaningReviewDays,
    meaningReviewProgress,
    wordReviewDays,
    wordReviewProgress,
    studyHistory,
  } = slot

  const dailyStudyCharacters = computed(() => {
    const known = new Set(unlockedCharacters.value)

    return dailyStudyCharacterIds.value.filter(id => known.has(id))
  })
  const translatedIds = computed(() => dailyStudyCharacters.value.filter(id => catalog.get(id)?.translation.trim()))
  const unlockedCompoundWords = computed(() => getUnlockedCompoundLexemes(unlockedCharacters.value, lexicon))
  const meaningReviewsToday = computed(() => countMeaningReviewsToday(meaningReviewDays.value, day.value))
  const totalInkReviewsToday = computed(() =>
    meaningReviewsToday.value + countMeaningReviewsToday(wordReviewDays.value, day.value))
  const dueMeaningReviewIds = computed(() => getDailyMeaningReviewIds(
    translatedIds.value,
    meaningReviewDays.value,
    meaningReviewProgress.value,
    day.value,
    srsClockMs.value,
  ))
  const overdueMeaningReviewIds = computed(() => getOverdueMeaningReviewIds(
    translatedIds.value,
    meaningReviewDays.value,
    meaningReviewProgress.value,
    day.value,
    srsClockMs.value,
  ))
  const dueWordReviewIds = computed(() => getDueWordReviewIds(
    unlockedCompoundWords.value.map(word => word.id),
    wordReviewDays.value,
    wordReviewProgress.value,
    day.value,
    srsClockMs.value,
  ))

  const inkReviewsLeft = computed(() => Math.max(0, MEANING_REVIEW_RULES.dailyCardLimit - totalInkReviewsToday.value))
  const pendingMeaningIds = computed(() => {
    const daily = inkReviewsLeft.value > 0 ? dueMeaningReviewIds.value.slice(0, inkReviewsLeft.value) : []

    return [...new Set([...daily, ...overdueMeaningReviewIds.value])]
  })

  function answerCard(
    kind: 'char' | 'word',
    id: string,
    reviewDay: number,
    correct: boolean,
  ) {
    const days = kind === 'char' ? meaningReviewDays : wordReviewDays
    const cards = kind === 'char' ? meaningReviewProgress : wordReviewProgress

    const pending = kind === 'char' ? pendingMeaningIds : dueWordReviewIds

    if (!isLoaded.value || reviewDay !== day.value || days.value[id] === reviewDay || !pending.value.includes(id))
      return null

    const inkEarned = inkReviewsLeft.value > 0 ? getMeaningReviewInk(correct, ink.value, inkCapacity.value) : 0
    const nowMs = Date.now()
    srsClockMs.value = nowMs
    const progress = reviewMeaningCard(
      cards.value[id],
      correct,
      reviewDay,
      scheduleFsrsRecall,
      nowMs,
    )

    days.value = { ...days.value, [id]: reviewDay }
    cards.value = { ...cards.value, [id]: progress }
    studyHistory.value = recordStudyAnswer(studyHistory.value, { kind, id, day: reviewDay, correct })
    ink.value += inkEarned

    if (!seenHints.value.includes('writing-review'))
      seenHints.value = [...seenHints.value, 'writing-review']

    return { inkEarned, saved: save() }
  }

  async function recordPractice(kind: 'char' | 'word', id: string, correct: boolean) {
    const next = recordStudyAnswer(studyHistory.value, {
      kind,
      id,
      day: day.value,
      correct,
      practice: true,
    })

    if (studyHistory.value === next)
      return

    studyHistory.value = next
    await save()
  }

  const reviewBatchCount = computed(() => Math.min(MEANING_REVIEW_RULES.dailyCardLimit, pendingMeaningIds.value.length + dueWordReviewIds.value.length))

  return {
    dailyStudyCharacters,
    totalInkReviewsToday,
    inkReviewsLeft,
    unlockedCompoundWords,
    pendingMeaningIds,
    dueWordReviewIds,
    wordReviewProgress,
    meaningReviewProgress,
    answerCard,
    recordPractice,
    reviewBatchCount,
  }
}
