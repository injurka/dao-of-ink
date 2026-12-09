export const MAX_INKSTONE_DROPS = 6
export const MIN_INK_TEST_DISTANCE = 32

export interface InkPreparation {
  drops: number
  ground: number
  steady: number
  testDistance: number
}

export function inkGrindingTarget(drops: number) {
  return 1240 + Math.max(0, 3 - drops) * 220
}

export function measureInkGrinding(distance: number, elapsedMs: number) {
  if (distance <= 0 || elapsedMs <= 0)
    return { ground: 0, steady: 0 }

  const duration = Math.min(elapsedMs, 50)
  const speed = distance * 1000 / duration
  const steady = Math.min(1, 330 / speed)
  const ground = Math.min(distance, duration * 0.33) * (0.65 + steady * 0.35)

  return { ground, steady: ground * steady }
}

export function assessPreparedInk(preparation: InkPreparation) {
  const { drops, ground, steady, testDistance } = preparation

  if (
    !Number.isInteger(drops) || drops < 1 || drops > MAX_INKSTONE_DROPS
    || !Number.isFinite(ground) || ground < inkGrindingTarget(drops)
    || !Number.isFinite(steady) || steady < 0 || steady > ground
    || !Number.isFinite(testDistance) || testDistance < MIN_INK_TEST_DISTANCE
  ) {
    return null
  }

  const density = drops > 4 ? 'light' : drops <= 2 ? 'thick' : 'balanced'
  const quality = drops <= 4 && steady / ground >= 0.82
    ? 'high'
    : steady / ground >= 0.55 ? 'good' : 'rough'

  return {
    density,
    quality,
    amount: quality === 'high' ? 42 : quality === 'good' ? 35 : 28,
  } as const
}
