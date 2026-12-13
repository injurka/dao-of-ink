import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const { trace, amulet } = progressionActions

/** Глава 4. «Замысел школы» — 10 смен, 11 знаков и факультативный 火. */
export const chapterFour: ProgressionStepData[] = [
  step(
    4,
    1,
    'Учёба',
    ['R-xue'],
    [requirement(trace('R-xue').id)],
  ),
  step(
    4,
    2,
    'Хотеть',
    ['C-yo-5'],
    [requirement(trace('C-yo-5').id)],
  ),
  step(
    4,
    3,
    'Смотреть',
    ['R-kan'],
    [requirement(trace('R-kan').id)],
  ),
  step(
    4,
    4,
    'Замысел',
    [],
    [requirement(amulet('我要买书').id)],
    { formula: 'F-modal' },
  ),
  step(
    4,
    5,
    'Сейчас нет',
    ['R-jin-now', 'R-mei'],
    [
      requirement(trace('R-jin-now').id),
      requirement(trace('R-mei').id),
    ],
  ),
  step(
    4,
    6,
    'Дом и конь',
    ['R-jia', 'R-ma'],
    [
      requirement(trace('R-jia').id),
      requirement(trace('R-ma').id),
    ],
  ),
  step(
    4,
    7,
    'Рис и есть',
    ['R-mi', 'R-chi'],
    [
      requirement(trace('R-mi').id),
      requirement(trace('R-chi').id),
    ],
  ),
  step(
    4,
    8,
    'Еда и сердце',
    ['C-fn-7', 'R-xin'],
    [
      requirement(trace('C-fn-7').id),
      requirement(trace('R-xin').id),
    ],
  ),
  step(
    4,
    9,
    'Очаг',
    ['R-huo'],
    [requirement(trace('R-huo').id)],
    undefined,
    true,
  ),
  step(
    4,
    10,
    'Хочу почитать',
    [],
    [requirement(amulet('我要看书').id)],
  ),
]
