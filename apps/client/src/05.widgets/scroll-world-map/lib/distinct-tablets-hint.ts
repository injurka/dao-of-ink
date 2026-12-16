import { signsLabel } from '~/02.shared/lib/signs-label'

/**
 * Подсказка к счётчику «Разных знаков в цепочке»: сколько разных табличек
 * игроку ещё нужно выложить в связанную сеть свитка.
 *
 * Порог `minDistinctTablets` считает только таблички, выложенные на пустые
 * гексы: якоря-ключи уже стоят на поле и в счёт не входят. Поэтому подсказка
 * говорит, сколько знаков осталось выложить, а не сколько всего должно быть
 * на доске.
 */
export function distinctTabletsHint(placed: number, required: number): string | null {
  const remaining = required - placed

  if (remaining <= 0)
    return null

  const verb = remaining % 10 === 1 && remaining % 100 !== 11 ? 'нужен' : 'нужно'

  return `${verb} ещё ${signsLabel(remaining)}`
}
