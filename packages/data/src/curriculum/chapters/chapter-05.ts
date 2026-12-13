import type { ProgressionStepData } from '../progression-model'
import { progressionActions, requirement, step } from '../progression-model'

const { trace, visit } = progressionActions

export const chapterFive: ProgressionStepData[] = [
  step(
    5,
    1,
    'Действие с 在',
    ['C-zi'],
    [requirement(trace('C-zi').id)],
  ),
  step(
    5,
    2,
    'Фонарь 灯',
    ['C-dng-21'],
    [requirement(trace('C-dng-21').id)],
  ),
  step(
    5,
    3,
    'Фонарь для переправы',
    [],
    [requirement(visit('NPC-road-05-1').id)],
  ),
  step(
    5,
    4,
    '他在看书 · Он сейчас читает книгу',
    [],
    [requirement(visit('NPC-road-05-2').id)],
    { formula: 'F-progressive' },
  ),
  step(
    5,
    5,
    '我在喝茶 · Я сейчас пью чай',
    [],
    [requirement(visit('NPC-road-05-3').id)],
  ),
]
