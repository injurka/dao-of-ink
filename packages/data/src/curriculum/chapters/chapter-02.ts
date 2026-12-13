import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const { trace, recall, amulet } = progressionActions

/** Глава 2. «Вещи переправы» — 9 смен, 9 знаков. */
export const chapterTwo: ProgressionStepData[] = [
  step(
    2,
    1,
    'Метка у берега',
    ['R-men'],
    [requirement(trace('R-men').id)],
    { sections: ['free-synthesis'] },
  ),
  step(
    2,
    2,
    'Книга',
    ['R-shu'],
    [requirement(trace('R-shu').id)],
  ),
  step(
    2,
    3,
    'Я',
    ['R-wo'],
    [requirement(trace('R-wo').id)],
  ),
  step(
    2,
    4,
    'Принадлежность',
    ['C-de'],
    [requirement(trace('C-de').id)],
    { formula: 'F-possession' },
  ),
  step(
    2,
    5,
    'Моя книга',
    [],
    [
      requirement(amulet('我的书').id),
      requirement(recall('C-ming').id, recall('C-hao').id),
    ],
  ),
  step(
    2,
    6,
    'Купить рыбу',
    ['R-mai', 'R-yu-fish'],
    [
      requirement(trace('R-mai').id),
      requirement(trace('R-yu-fish').id),
    ],
  ),
  step(
    2,
    7,
    'Он и она',
    ['R-ta', 'C-t-11'],
    [
      requirement(trace('R-ta').id),
      requirement(trace('C-t-11').id),
    ],
  ),
  step(
    2,
    8,
    'Отрицание',
    ['R-bu'],
    [requirement(trace('R-bu').id)],
  ),
  step(
    2,
    9,
    'Твоя вода',
    [],
    [requirement(amulet('你的水').id)],
  ),
]
