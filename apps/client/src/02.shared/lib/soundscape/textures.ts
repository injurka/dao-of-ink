import type { Texture } from './scenes'

// Only short, mono source material is cached. Left and right run at different
// speeds and positions, so individual droplets and sparks drift apart.
const sampleRate = 24000

export function noiseBuffer(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, sampleRate * 4, sampleRate)
  const data = buffer.getChannelData(0)

  for (let i = 0; i < data.length; i++)
    data[i] = Math.random() * 2 - 1

  return buffer
}

export function grainBuffer(ctx: BaseAudioContext, kind: Texture) {
  const buffer = ctx.createBuffer(1, sampleRate * 9, sampleRate)
  const data = buffer.getChannelData(0)
  const count = { coals: 46, rain: 870, brook: 420 }[kind]

  for (let i = 0; i < count; i++) {
    const start = Math.floor(Math.random() * data.length)
    const size = Math.random() ** 3
    const frequency = kind === 'rain' ? 1000 + Math.random() * 4400 : 210 + Math.random() * 820
    const duration = kind === 'coals' ? 0.006 + size * 0.044 : 0.014 + size * 0.064
    const length = Math.floor(sampleRate * duration)
    const volume = 0.06 + size * 0.24
    let phase = 0

    for (let j = 0; j < length; j++) {
      const t = j / length
      const hiss = Math.random() * 2 - 1
      phase += 2 * Math.PI * frequency / sampleRate * (1 + t * 0.74)
      const wave = kind === 'coals' ? hiss : kind === 'rain' ? 0.72 * hiss + 0.28 * Math.sin(phase) : Math.sin(phase)
      const envelope = Math.min(1, j / (kind === 'coals' ? 3 : 32)) * Math.exp(-5 * t)
      data[(start + j) % data.length] += wave * volume * envelope
    }
  }

  return buffer
}
