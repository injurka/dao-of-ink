/**
 * Русская форма для счётчика знаков: 1 знак, 2 знака, 5 знаков.
 * Нужна там, где до архива скрыт знаменатель и остаётся только число.
 */
export function signsLabel(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100

  if (mod10 === 1 && mod100 !== 11)
    return `${count} знак`

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14))
    return `${count} знака`

  return `${count} знаков`
}
