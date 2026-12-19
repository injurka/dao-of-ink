import { tone } from './soundscape/voices'

type UiSound = 'page' | 'select' | 'place' | 'remove' | 'wood' | 'seal' | 'ink-drop' | 'ink-grind' | 'ink-dip' | 'ink-brush' | 'ink-wipe'

const soundPresets: Record<UiSound, { from: number, to: number, duration: number, volume: number, wave?: OscillatorType }> = {
  'page': { from: 1250, to: 3600, duration: 0.26, volume: 0.075 },
  'select': {
    from: 790,
    to: 455,
    duration: 0.072,
    volume: 0.046,
    wave: 'triangle',
  },
  'place': { from: 490, to: 740, duration: 0.16, volume: 0.045 },
  'remove': { from: 460, to: 280, duration: 0.13, volume: 0.035 },
  'wood': {
    from: 370,
    to: 155,
    duration: 0.065,
    volume: 0.065,
    wave: 'triangle',
  },
  'ink-drop': {
    from: 610,
    to: 270,
    duration: 0.11,
    volume: 0.055,
  },
  'ink-grind': {
    from: 470,
    to: 240,
    duration: 0.16,
    volume: 0.065,
  },
  'ink-dip': {
    from: 240,
    to: 390,
    duration: 0.09,
    volume: 0.035,
  },
  'ink-brush': {
    from: 1100,
    to: 600,
    duration: 0.18,
    volume: 0.036,
  },
  'ink-wipe': {
    from: 490,
    to: 210,
    duration: 0.27,
    volume: 0.048,
  },
  'seal': {
    from: 155,
    to: 48,
    duration: 0.23,
    volume: 0.15,
    wave: 'triangle',
  },
}

interface UiOutput {
  ctx: AudioContext
  actions: GainNode
  noise: AudioBuffer
}

let output: UiOutput | null = null

export function setUiOutput(value: UiOutput | null) {
  output = value
}

export function playUiSound(sound: UiSound | 'coins') {
  if (!output)
    return

  const { ctx: audioContext, actions, noise } = output

  if (sound === 'coins') {
    for (const [delay, hz] of [[0, 1130], [0.07, 1480], [0.154, 1270]]) {
      tone(
        actions,
        audioContext.currentTime + delay,
        hz,
        hz,
        0.035,
        0.38,
        0.002,
      )
      tone(
        actions,
        audioContext.currentTime + delay,
        hz * 2.45,
        hz * 2.45,
        0.013,
        0.21,
        0.002,
      )
    }

    return
  }

  const preset = soundPresets[sound]
  const startAt = audioContext.currentTime
  const gain = audioContext.createGain()

  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(preset.volume, startAt + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + preset.duration)

  gain.connect(actions)

  if (sound === 'page' || sound === 'ink-grind' || sound === 'ink-brush' || sound === 'ink-wipe') {
    playFriction(
      audioContext,
      gain,
      noise,
      preset,
    )

    return
  }

  const oscillator = audioContext.createOscillator()
  oscillator.type = preset.wave ?? 'sine'
  oscillator.frequency.setValueAtTime(preset.from, startAt)
  oscillator.frequency.exponentialRampToValueAtTime(preset.to, startAt + preset.duration)
  oscillator.connect(gain)
  oscillator.start(startAt)
  oscillator.stop(startAt + preset.duration + 0.01)
}

function playFriction(
  context: AudioContext,
  gain: GainNode,
  frictionBuffer: AudioBuffer,
  preset: typeof soundPresets[UiSound],
) {
  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const start = context.currentTime
  source.buffer = frictionBuffer
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(preset.from, start)
  filter.frequency.exponentialRampToValueAtTime(preset.to, start + preset.duration)
  source.connect(filter).connect(gain)
  source.start(start, Math.random() * (frictionBuffer.duration - preset.duration), preset.duration + 0.01)
}
