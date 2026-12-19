import type { SceneScore } from './scenes'

export function tone(
  bus: AudioNode,
  at: number,
  from: number,
  to: number,
  level: number,
  duration: number,
  attack = 0.006,
) {
  const ctx = bus.context
  const voice = ctx.createOscillator()
  const envelope = ctx.createGain()
  voice.frequency.setValueAtTime(from, at)
  voice.frequency.exponentialRampToValueAtTime(to, at + Math.min(duration, 0.26))
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(level, at + attack)
  envelope.gain.exponentialRampToValueAtTime(0.00001, at + duration)
  voice.connect(envelope).connect(bus)
  voice.start(at)
  voice.stop(at + duration)
}

function pan(bus: AudioNode, position: number) {
  const panner = bus.context.createStereoPanner()
  panner.pan.value = position
  panner.connect(bus)

  return panner
}

// A short attack, slight pitch release and faster damping of the upper partials.
export function pluck(
  bus: AudioNode,
  at: number,
  midi: number,
  strength: number,
) {
  const hz = 440 * 2 ** ((midi - 69) / 12)
  const out = pan(bus, Math.random() * 0.56 - 0.28)

  for (const [ratio, level, decay] of [[1, 1, 4.8], [2.002, 0.48, 2.8], [3.01, 0.28, 1.7], [5.04, 0.12, 0.56]]) {
    const frequency = hz * ratio
    tone(
      out,
      at,
      frequency * 1.008,
      frequency,
      level * strength,
      decay,
      0.009,
    )
  }
}

export function accent(bus: AudioNode, kind: SceneScore['accent']) {
  const out = pan(bus, Math.random() * 1.4 - 0.7)
  const at = bus.context.currentTime + 0.025
  const pitch = 0.86 + Math.random() * 0.28

  switch (kind) {
    case 'drop':
      tone(
        out,
        at,
        510 * pitch,
        1520 * pitch,
        0.048,
        0.16,
      )
      tone(
        out,
        at + 0.18,
        730 * pitch,
        1830 * pitch,
        0.019,
        0.13,
      )
      break
    case 'bamboo':
      tone(
        out,
        at,
        530 * pitch,
        460 * pitch,
        0.039,
        0.17,
      )
      tone(
        out,
        at + 0.13,
        416 * pitch,
        383 * pitch,
        0.024,
        0.2,
      )
      break
    case 'swallow':
      tone(
        out,
        at,
        2160 * pitch,
        3590 * pitch,
        0.015,
        0.19,
        0.063,
      )
      tone(
        out,
        at + 0.19,
        3320 * pitch,
        1810 * pitch,
        0.017,
        0.28,
        0.05,
      )
      break
    case 'cricket':
      for (let group = 0; group < 3; group++) {
        for (let i = 0; i < 4; i++) {
          tone(
            out,
            at + group * 0.61 + i * 0.053,
            3620 * pitch,
            3850 * pitch,
            0.009,
            0.053,
            0.014,
          )
        }
      }

      break
    case 'bronze':
    case 'temple': {
      const hz = kind === 'temple' ? 146.83 : 587.33

      for (const [ratio, level] of [[1, 0.05], [1.006, 0.023], [2.71, 0.009], [4.1, 0.003]]) {
        tone(
          out,
          at,
          hz * ratio,
          hz * ratio,
          level,
          8 / ratio,
          0.045,
        )
      }
    }
  }
}
