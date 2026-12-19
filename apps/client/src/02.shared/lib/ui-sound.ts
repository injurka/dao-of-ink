import { preferences } from './game-preferences'

type UiSound = 'select' | 'place' | 'remove' | 'wood' | 'seal' | 'ink-drop' | 'ink-grind' | 'ink-dip' | 'ink-brush' | 'ink-wipe'

const soundPresets: Record<UiSound, { from: number, to: number, duration: number, volume: number, wave?: OscillatorType }> = {
  'select': { from: 720, to: 960, duration: 0.1, volume: 0.035 },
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

let audioContext: AudioContext | undefined
let frictionBuffer: AudioBuffer | undefined

export function playUiSound(sound: UiSound) {
  if (typeof window === 'undefined' || !window.AudioContext || !preferences.value.sound)
    return

  audioContext ??= new window.AudioContext()

  if (audioContext.state === 'suspended')
    void audioContext.resume().catch(() => {})

  const preset = soundPresets[sound]
  const startAt = audioContext.currentTime
  const gain = audioContext.createGain()

  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(preset.volume, startAt + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + preset.duration)

  gain.connect(audioContext.destination)

  if (sound === 'ink-grind' || sound === 'ink-brush' || sound === 'ink-wipe') {
    playFriction(audioContext, gain, preset)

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

function playFriction(context: AudioContext, gain: GainNode, preset: typeof soundPresets[UiSound]) {
  if (!frictionBuffer) {
    frictionBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const samples = frictionBuffer.getChannelData(0)

    for (let i = 0; i < samples.length; i++)
      samples[i] = Math.random() * 2 - 1
  }

  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const start = context.currentTime
  source.buffer = frictionBuffer
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(preset.from, start)
  filter.frequency.exponentialRampToValueAtTime(preset.to, start + preset.duration)
  source.connect(filter).connect(gain)
  source.start(start, Math.random() * 0.6, preset.duration + 0.01)
}
