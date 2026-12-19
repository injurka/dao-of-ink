import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const { trace, visit } = progressionActions

export const chapterNine: ProgressionStepData[] = [
  step(
    9,
    1,
    'Письмо 信',
    ['C-xn-15'],
    [requirement(trace('C-xn-15').id)],
  ),
  step(
    9,
    2,
    'Знак для письма',
    [],
    [requirement(visit('NPC-road-09-1').id)],
  ),
  step(
    9,
    3,
    'Условие 如果',
    ['C-r-2', 'C-gu-20'],
    [requirement(trace('C-r-2').id), requirement(trace('C-gu-20').id)],
  ),
  step(
    9,
    4,
    'Следствие с 就',
    ['C-ji-38'],
    [requirement(trace('C-ji-38').id)],
  ),
  step(
    9,
    5,
    '如果下雨我就不去 · Если пойдёт дождь, я не пойду',
    [],
    [requirement(visit('NPC-road-09-2').id)],
    { formula: 'F-conditional' },
  ),
  step(
    9,
    6,
    '如果下雪她就不走 · Если пойдёт снег, она не уйдёт',
    [],
    [requirement(visit('NPC-road-09-3').id)],
  ),
]
