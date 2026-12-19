import { allCharacters } from '@dao-of-ink/data'
import { expect, it } from 'bun:test'
import { ref } from 'vue'
import { gameStatePresets } from '~/04.features/dev-tools/model/game-state-presets'
import { useGameSlot } from './game-slot'
import { useStudyReviews } from './study-reviews'

it('shares five ink rewards across signs and words, without rewarding repeats or practice', async () => {
  const slot = useGameSlot()
  slot.restoreState(gameStatePresets.find(item => item.id === 'after-tutorial')!.snapshot)
  slot.ink.value = 0
  let saves = 0
  const reviews = useStudyReviews(slot, {
    isLoaded: ref(true),
    catalog: new Map(allCharacters.map(item => [item.id, item])),
    srsClockMs: ref(Date.now()),
    save: async () => {
      saves += 1
    },
  })
  const day = slot.day.value
  expect(reviews.reviewBatchCount.value).toBe(5)
  const word = reviews.dueWordReviewIds.value[0]!
  expect(reviews.answerCard(
    'word',
    word,
    day,
    true,
  )?.inkEarned).toBe(3)
  expect(reviews.answerCard(
    'word',
    word,
    day,
    true,
  )).toBeNull()
  const sign = reviews.pendingMeaningIds.value[0]!
  expect(reviews.answerCard(
    'char',
    sign,
    day - 1,
    true,
  )).toBeNull()
  expect(reviews.answerCard(
    'char',
    sign,
    day,
    false,
  )?.inkEarned).toBe(0)
  expect(reviews.answerCard(
    'char',
    sign,
    day,
    true,
  )).toBeNull()
  const progress = slot.meaningReviewProgress.value[sign]
  expect(slot.studyHistory.value.mistakes).toHaveLength(1)
  await reviews.recordPractice('char', sign, true)
  expect(slot.studyHistory.value.mistakes).toHaveLength(0)
  expect(slot.meaningReviewProgress.value[sign]).toBe(progress)
  expect(slot.studyHistory.value.attempts).toBe(2)
  expect(slot.ink.value).toBe(3)

  for (const reward of [3, 3, 3, 0]) {
    expect(reviews.answerCard(
      'char',
      reviews.pendingMeaningIds.value[0]!,
      day,
      true,
    )?.inkEarned).toBe(reward)
  }

  expect(slot.ink.value).toBe(12)
  expect(saves).toBe(7)
})
