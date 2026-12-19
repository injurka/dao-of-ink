export type StudyKind = 'writing' | 'char' | 'word'

export interface StudyMistake {
  kind: StudyKind
  id: string
  misses: number
  day: number
}

export interface StudyHistory {
  attempts: number
  correct: number
  mistakes: StudyMistake[]
}

export function createStudyHistory(): StudyHistory {
  return { attempts: 0, correct: 0, mistakes: [] }
}

/** Практика исправляет ошибку, не меняя статистику проверок и расписание повторений. */
export function recordStudyAnswer(history: StudyHistory, answer: {
  kind: StudyKind
  id: string
  day: number
  correct: boolean
  practice?: boolean
}): StudyHistory {
  const {
    kind,
    id,
    day,
    correct,
    practice,
  } = answer
  const index = history.mistakes.findIndex(item => item.kind === kind && item.id === id)

  if (practice && correct && index < 0)
    return history

  const mistakes = index < 0 ? history.mistakes : history.mistakes.filter((_, i) => i !== index)
  const missed = { kind, id, day, misses: (history.mistakes[index]?.misses ?? 0) + 1 }

  return {
    attempts: history.attempts + Number(!practice),
    correct: history.correct + Number(correct && !practice),
    mistakes: correct ? mistakes : [missed, ...mistakes],
  }
}
