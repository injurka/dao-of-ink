import { expect, it } from 'bun:test'
import { createStudyHistory, recordStudyAnswer } from './study-history'

it('separates handwriting, meaning and word mistakes and only counts graded answers', () => {
  const miss = { id: 'R-shui', day: 6, correct: false }
  const first = recordStudyAnswer(createStudyHistory(), { ...miss, kind: 'writing' })
  const second = recordStudyAnswer(first, { ...miss, kind: 'char' })
  const third = recordStudyAnswer(second, { ...miss, kind: 'char', day: 7 })
  expect(third.mistakes[0]).toEqual({ kind: 'char', id: miss.id, day: 7, misses: 2 })
  const practice = recordStudyAnswer(third, { ...miss, kind: 'char', correct: true, practice: true })
  expect(practice).toEqual({ ...first, attempts: 3 })
  const word = recordStudyAnswer(practice, { ...miss, kind: 'word', id: 'word', correct: true })
  expect(word.correct).toBe(1)
  expect(word.attempts).toBe(4)
  expect(third.mistakes).toHaveLength(2)
})
