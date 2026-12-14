import type { ProgressionStepData } from '../progression-model'
import { progressionActions, repeated, requirement, step } from '../progression-model'

const { trace, recall, scroll, amulet } = progressionActions

/** Глава 1. «Чай под дождём». Пропись 你 уже зачтена в главе 0. */
export const chapterOne: ProgressionStepData[] = [
  step(
    1,
    1,
    'Вспомнить воду',
    [],
    [requirement(recall('R-shui').id)],
    { sections: ['known-shelf'] },
  ),
  step(
    1,
    2,
    'Написать 明',
    [],
    [requirement(trace('C-ming').id)],
  ),
  step(
    1,
    3,
    'Женщина',
    ['R-nv'],
    [requirement(trace('R-nv').id), requirement(recall('C-ming').id)],
  ),
  step(
    1,
    4,
    'Ребёнок',
    ['R-zi'],
    [requirement(trace('R-zi').id)],
  ),
  step(
    1,
    5,
    'Свиток Добра',
    ['C-hao'],
    [
      requirement(scroll('scroll-hao').id),
      requirement(trace('C-hao').id),
    ],
    { scroll: 'scroll-hao' },
  ),
  step(
    1,
    6,
    'Повторение после перерыва',
    [],
    [
      repeated(2, recall('R-shui').id),
      repeated(2, recall('C-ming').id, recall('C-hao').id),
    ],
  ),
  step(
    1,
    7,
    'Ты',
    [],
    [requirement(trace('R-ni').id)],
  ),
  step(
    1,
    8,
    'Пить',
    ['R-he'],
    [requirement(trace('R-he').id)],
  ),
  step(
    1,
    9,
    'Чай',
    ['R-cha'],
    [requirement(trace('R-cha').id)],
  ),
  step(
    1,
    10,
    'Вопросительная частица',
    ['C-ma'],
    [
      requirement(trace('C-ma').id),
      requirement(amulet('你买水吗').id),
    ],
    { formula: 'F-question', sections: ['amulets'] },
  ),
  step(
    1,
    11,
    'Второй амулет',
    [],
    [requirement(amulet('你喝茶吗').id)],
  ),
]
