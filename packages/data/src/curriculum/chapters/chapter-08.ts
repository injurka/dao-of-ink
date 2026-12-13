import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const { trace, visit } = progressionActions

export const chapterEight: ProgressionStepData[] = [
  step(
    8,
    1,
    'Дорога 路',
    ['C-l-45'],
    [requirement(trace('C-l-45').id)],
  ),
  step(
    8,
    2,
    'Знак для дороги',
    [],
    [requirement(visit('NPC-road-08-1').id)],
  ),
  step(
    8,
    3,
    'Начало уступки 虽然',
    ['C-su-11', 'C-rn-6'],
    [requirement(trace('C-su-11').id), requirement(trace('C-rn-6').id)],
  ),
  step(
    8,
    4,
    'Продолжение с 但 и 还',
    ['C-dn-12', 'C-hi-8'],
    [requirement(trace('C-dn-12').id), requirement(trace('C-hi-8').id)],
  ),
  step(
    8,
    5,
    '虽然下雨但我还去 · Хотя идёт дождь, я всё равно пойду',
    [],
    [requirement(visit('NPC-road-08-2').id)],
    { formula: 'F-concession' },
  ),
  step(
    8,
    6,
    '虽然下雪但我还去 · Хотя идёт снег, я всё равно пойду',
    [],
    [requirement(visit('NPC-road-08-3').id)],
  ),
]
