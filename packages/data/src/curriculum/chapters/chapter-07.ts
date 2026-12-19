import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const { trace, visit } = progressionActions

export const chapterSeven: ProgressionStepData[] = [
  step(
    7,
    1,
    'Осадки с 下',
    ['C-xi-23'],
    [requirement(trace('C-xi-23').id)],
  ),
  step(
    7,
    2,
    'Снег и холод',
    ['C-xu-2', 'C-lng-13'],
    [requirement(trace('C-xu-2').id), requirement(trace('C-lng-13').id)],
  ),
  step(
    7,
    3,
    'Жара и причина',
    ['C-r', 'C-yn-44', 'R-wi-3'],
    [requirement(trace('C-r').id), requirement(trace('C-yn-44').id), requirement(trace('R-wi-3').id)],
  ),
  step(
    7,
    4,
    'Связка 所以',
    ['C-su-13', 'R-y-7'],
    [requirement(trace('C-su-13').id), requirement(trace('R-y-7').id)],
  ),
  step(
    7,
    5,
    'Знак дождя',
    [],
    [requirement(visit('NPC-road-07-1').id)],
  ),
  step(
    7,
    6,
    '因为下雨所以我不去 · Из-за дождя я не пойду',
    [],
    [requirement(visit('NPC-road-07-2').id)],
    { formula: 'F-cause' },
  ),
  step(
    7,
    7,
    '因为下雪所以他不来 · Из-за снегопада он не придёт',
    [],
    [requirement(visit('NPC-road-07-3').id)],
  ),
]
