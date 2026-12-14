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
  step(
    5,
    6,
    'Связка 是 · Быть',
    ['C-sh-33'],
    [requirement(trace('C-sh-33').id)],
  ),
  step(
    5,
    7,
    'Указание 这 · Это',
    ['C-zh-44'],
    [requirement(trace('C-zh-44').id)],
  ),
  step(
    5,
    8,
    'Учитель 老师',
    ['C-lo-4', 'C-sh-39'],
    [requirement(trace('C-lo-4').id), requirement(trace('C-sh-39').id)],
  ),
  step(
    5,
    9,
    'Это книга · 这是书',
    [],
    [requirement(visit('NPC-road-05-4').id)],
    { formula: 'F-copula' },
  ),
  step(
    5,
    10,
    'Обладание 有 · Иметь',
    ['C-yu-25'],
    [requirement(trace('C-yu-25').id)],
  ),
  step(
    5,
    11,
    'Друзья 朋友',
    ['C-png-4', 'C-yu-21'],
    [requirement(trace('C-png-4').id), requirement(trace('C-yu-21').id)],
  ),
  step(
    5,
    12,
    'У меня есть друзья · 我有朋友',
    [],
    [requirement(visit('NPC-road-05-5').id)],
    { formula: 'F-have' },
  ),
]
