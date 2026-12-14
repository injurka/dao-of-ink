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
  step(
    6,
    6,
    'Счёт 一 · 两',
    ['R-y-15', 'C-ling-11'],
    [requirement(trace('R-y-15').id), requirement(trace('C-ling-11').id)],
  ),
  step(
    6,
    7,
    'Счётные слова 个 · 本 · 杯',
    ['C-g-24', 'R-bn', 'C-bi-18'],
    [requirement(trace('C-g-24').id), requirement(trace('R-bn').id), requirement(trace('C-bi-18').id)],
  ),
  step(
    6,
    8,
    'Две чашки чая · 两杯茶',
    [],
    [requirement(visit('NPC-road-06-4').id)],
    { formula: 'F-measure' },
  ),
  step(
    6,
    9,
    'Завершённость 了',
    ['C-le'],
    [requirement(trace('C-le').id)],
  ),
  step(
    6,
    10,
    'Он выпил чаю · 他喝了茶',
    [],
    [requirement(visit('NPC-road-06-5').id)],
    { formula: 'F-completed' },
  ),
  step(
    6,
    11,
    'Вопрос 什么 · Что?',
    ['C-shn-4', 'C-me'],
    [requirement(trace('C-shn-4').id), requirement(trace('C-me').id)],
  ),
  step(
    6,
    12,
    'Что он пьёт? · 他喝什么',
    [],
    [requirement(visit('NPC-road-06-6').id)],
    { formula: 'F-wh-question' },
  ),
]
