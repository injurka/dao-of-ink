import { progressionPlan } from '@dao-of-ink/data'
import { expect, it } from 'bun:test'
import { passTrials, recordPassAnswer } from './pass-exam'
import { completedChapterProgression, createProgressionState } from './progression-service'

it('accepts each answer only once in the last scene of chapter nine', () => {
  const start = createProgressionState()
  expect(recordPassAnswer(start, 0, passTrials[0].answer)).toBe(start)
  let state = completedChapterProgression(9, progressionPlan.filter(s => s.id !== 'ch9-step06'))

  for (const [index, trial] of passTrials.entries()) {
    expect(recordPassAnswer(state, index, '?')).toBe(state)
    state = recordPassAnswer(state, index, trial.answer)
    expect(state.passAnswers).toBe(index + 1)
    expect(recordPassAnswer(state, index, trial.answer)).toBe(state)
  }
})
