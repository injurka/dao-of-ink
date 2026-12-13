import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const { trace, scroll, amulet } = progressionActions

/** Глава 3. «Колокол тумана» — 10 смен, 12 знаков, свиток с повторяющимся ключом. */
export const chapterThree: ProgressionStepData[] = [
  step(
    3,
    1,
    'Холм',
    ['R-shan'],
    [requirement(trace('R-shan').id)],
  ),
  step(
    3,
    2,
    'Высокий',
    ['C-hn-4', 'C-go-5'],
    [
      requirement(trace('C-hn-4').id),
      requirement(trace('C-go-5').id),
    ],
  ),
  step(
    3,
    3,
    'Большой',
    ['R-da'],
    [requirement(trace('R-da').id)],
  ),
  step(
    3,
    4,
    'Ветер',
    ['R-feng'],
    [requirement(trace('R-feng').id)],
    { formula: 'F-degree' },
  ),
  step(
    3,
    5,
    'Гора высокая',
    [],
    [requirement(amulet('山很高').id)],
  ),
  step(
    3,
    6,
    'Погода',
    ['R-yu', 'R-tian'],
    [
      requirement(trace('R-yu').id),
      requirement(trace('R-tian').id),
    ],
  ),
  step(
    3,
    7,
    'Направление',
    ['R-lai', 'R-qu'],
    [
      requirement(trace('R-lai').id),
      requirement(trace('R-qu').id),
    ],
  ),
  step(
    3,
    8,
    'Идти',
    ['C-zu-6', 'R-ren'],
    [
      requirement(trace('C-zu-6').id),
      requirement(trace('R-ren').id),
    ],
  ),
  step(
    3,
    9,
    'Свиток Следования',
    ['C-cong'],
    [
      requirement(scroll('scroll-cong').id),
      requirement(trace('C-cong').id),
    ],
    { scroll: 'scroll-cong' },
  ),
  step(
    3,
    10,
    'Сильный ветер',
    [],
    [requirement(amulet('风很大').id)],
  ),
]
