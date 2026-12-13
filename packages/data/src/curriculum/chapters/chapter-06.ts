import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const { trace, visit } = progressionActions

export const chapterSix: ProgressionStepData[] = [
  step(
    6,
    1,
    'Сравнение с 比',
    ['R-b'],
    [requirement(trace('R-b').id)],
  ),
  step(
    6,
    2,
    'Мост 桥',
    ['C-qio-4'],
    [requirement(trace('C-qio-4').id)],
  ),
  step(
    6,
    3,
    'Знак для моста',
    [],
    [requirement(visit('NPC-road-06-1').id)],
  ),
  step(
    6,
    4,
    '他比我高 · Он выше меня',
    [],
    [requirement(visit('NPC-road-06-2').id)],
    { formula: 'F-comparison' },
  ),
  step(
    6,
    5,
    '我比你高 · Я выше тебя',
    [],
    [requirement(visit('NPC-road-06-3').id)],
  ),
]
