import { describe, expect, it } from 'bun:test'
import { scores, soundScene } from './scenes'

describe('soundScene', () => {
  it('keeps the rain at closing time and replaces daytime birds with crickets', () => {
    const morning = scores[soundScene('shop', undefined, false)]
    const dusk = scores[soundScene('shop', undefined, true)]
    expect(morning.accent).toBe('swallow')
    expect(dusk.accent).toBe('cricket')
    expect(scores[soundScene('shop', 'rain', false)]).toMatchObject({ texture: 'rain', accent: 'drop' })
    expect(scores[soundScene('shop', 'rain', true)]).toMatchObject({ texture: 'rain', accent: 'cricket' })
  })

  it('keeps the winter pavilion quiet even at dusk', () => {
    expect(soundScene('shop', 'snow', false)).toBe('snow')
    expect(soundScene('shop', 'snow', true)).toBe('snow')
  })

  it('does not carry shop weather or time into other screens', () => {
    for (const screen of ['writing', 'amulet', 'book', 'scroll'] as const) {
      expect(soundScene(screen, 'rain', true)).toBe(screen)
      expect(soundScene(screen, 'snow', false)).toBe(screen)
    }
  })
})
