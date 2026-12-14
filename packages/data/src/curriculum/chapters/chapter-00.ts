import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const {
  trace,
  sell,
  lesson,
  guide,
  visit,
  scroll,
  amulet,
} = progressionActions

export const chapterZero: ProgressionStepData[] = [
  step(
    0,
    1,
    'Открытие лавки',
    ['R-shui', 'R-ri'],
    [requirement(trace('R-shui').id), requirement(sell('R-shui').id), requirement(lesson('R-ri').id)],
    { sections: ['calligraphy', 'counter'] },
  ),
  step(
    0,
    2,
    'Первый рассвет',
    [],
    [requirement(guide('book-water').id)],
    { sections: ['known-shelf'] },
  ),
  step(
    0,
    3,
    'Солнце для рассады',
    [],
    [requirement(visit('NPC-farmer-day2-sun').id)],
  ),
  step(
    0,
    4,
    'Луна за две таблички',
    ['R-yue'],
    [requirement(lesson('R-yue').id), requirement(trace('R-yue').id)],
  ),
  step(
    0,
    5,
    'Свиток Света',
    ['C-ming'],
    [requirement(scroll('scroll-ming').id)],
    { scroll: 'scroll-ming', scrollSource: 'merchant', sections: ['scrolls'] },
  ),
  step(
    0,
    6,
    'Ты',
    ['R-ni'],
    [requirement(trace('R-ni').id)],
  ),
  step(
    0,
    7,
    'Покупать',
    ['R-mai'],
    [requirement(trace('R-mai').id, guide('amulet-already-learned').id)],
  ),
  step(
    0,
    8,
    'Простая фраза',
    [],
    [requirement(amulet('你买水').id, guide('amulet-already-learned').id)],
    { sections: ['amulets'] },
  ),
]
