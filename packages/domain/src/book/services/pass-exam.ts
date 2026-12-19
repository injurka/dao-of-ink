import type { ProgressionState } from './progression-service'
import { currentProgressionStep } from './progression-service'

export const finalGuest = 'NPC-road-09-3'
export const passTrials = [
  { prompt: 'Ли заваривает чай. Спроси гостя, пьёт ли он чай.', answer: '你喝茶吗', options: ['你买水吗', '你喝茶吗', '你喝水吗'], hint: '喝 — пить, 茶 — чай, 吗 превращает фразу в вопрос.' },
  { prompt: 'Переведи ответ писца на вопрос «Чью книгу оставить у переправы?» — 我的书.', answer: 'Мою книгу', options: ['Мою книгу', 'Твою книгу', 'Его книгу'], hint: '我 — я. 的 связывает владельца и вещь.' },
  { prompt: 'Собери из двух ключей знак света для путевого фонаря.', answer: '日月', options: ['女子', '人人', '日月'], hint: 'Солнце рядом с луной образует 明.' },
  { prompt: 'Лодочник уже отменил рейс из-за дождя. Выбери объяснение причины.', answer: '因为下雨，所以我不去。', options: ['如果下雨，我就不去。', '因为下雨，所以我不去。', '虽然下雨，但我还去。'], hint: '因为 объясняет причину. 所以 вводит следствие.' },
  { prompt: 'Что написать о помощнице Мэй, которая идёт вопреки холоду?', answer: '虽然冷，但她还去。', options: ['虽然冷，但她还去。', '因为冷，所以她不来。', '如果冷，她就不去。'], hint: '虽然 … 但 … — хотя … но …' },
]

export function recordPassAnswer(state: ProgressionState, index: number, choice: string): ProgressionState {
  const trial = passTrials[index]

  if (!trial || index !== (state.passAnswers ?? 0) || choice !== trial.answer || currentProgressionStep(state)?.id !== 'ch9-step06')
    return state

  return { ...state, passAnswers: index + 1 }
}
