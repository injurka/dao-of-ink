import type { SceneScore, SoundScene, Texture } from './scenes'
import { scores } from './scenes'
import { grainBuffer, noiseBuffer } from './textures'
import { accent, pluck } from './voices'

export interface Mix {
  scene: SoundScene
  actions: number
  ambience: number
  music: number
  speaking: boolean
}

function channel(output: AudioNode, volume = 0) {
  const gain = output.context.createGain()
  gain.gain.value = volume
  gain.connect(output)

  return gain
}

function fade(node: GainNode, level: number, time = 0.035) {
  const now = node.context.currentTime
  node.gain.cancelScheduledValues(now)
  node.gain.setTargetAtTime(level, now, time)
}

function startLayer(output: GainNode, start: (bus: GainNode, sources: AudioScheduledSourceNode[]) => () => void) {
  const bus = channel(output)
  const sources: AudioScheduledSourceNode[] = []
  const cancel = start(bus, sources)
  fade(bus, 1, 0.45)

  return () => {
    cancel()
    fade(bus, 0, 0.26)

    for (const source of sources)
      source.stop(bus.context.currentTime + 1.6)
  }
}

function schedule(first: number, next: () => number) {
  let timer = window.setTimeout(tick, first)

  function tick() {
    timer = window.setTimeout(tick, next())
  }

  return () => window.clearTimeout(timer)
}

function playMusic(out: GainNode, score: SceneScore) {
  // A single, distant reflection, with no feedback path.
  const room = out.context.createDelay()
  room.delayTime.value = 0.32
  room.connect(channel(out, 0.18))
  const strings = channel(out, 1)
  strings.connect(room)
  let index = 0

  return schedule(950, () => {
    const at = out.context.currentTime + 0.035
    const notes = score.melody
    const count = 2 + Math.floor(Math.random() * 3)
    let delay = 0

    for (let i = 0; i < count; i++) {
      pluck(
        strings,
        at + delay,
        notes[index],
        i === 0 ? 0.16 : 0.09 + Math.random() * 0.05,
      )
      index = (index + 1) % notes.length
      delay += Math.random() < 0.35 ? 0.44 : 0.86
    }

    return delay * 1000 + 4200 + Math.random() * 7200
  })
}

export function createPlayer(ctx: AudioContext) {
  const actions = channel(ctx.destination)
  const background = channel(ctx.destination, 1)
  const ambience = channel(background)
  const music = channel(background)
  const noise = noiseBuffer(ctx)
  const textures = new Map<Texture, AudioBuffer>()
  let scene: SoundScene | undefined
  let stopAmbience: (() => void) | undefined
  let stopMusic: (() => void) | undefined

  function soundBed(out: GainNode, sources: AudioScheduledSourceNode[], score: SceneScore) {
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 72
    hp.connect(out)

    function loop(
      buffer: AudioBuffer,
      pan: number,
      speed: number,
      volume: number,
      cutoff: number,
      breeze = false,
    ) {
      const source = ctx.createBufferSource()
      const filter = ctx.createBiquadFilter()
      const panner = ctx.createStereoPanner()
      filter.type = 'lowpass'
      filter.frequency.value = cutoff
      filter.Q.value = -2
      source.buffer = buffer
      source.loop = true
      source.playbackRate.value = speed
      panner.pan.value = pan
      source.connect(filter).connect(panner).connect(channel(hp, volume))

      if (breeze) {
        const wind = ctx.createOscillator()
        wind.frequency.value = pan < 0 ? 0.079 : 0.117
        const depth = ctx.createGain()
        depth.gain.value = cutoff * 0.52
        wind.connect(depth).connect(filter.frequency)
        wind.start()
        sources.push(wind)
      }

      source.start(0, Math.random() * buffer.duration)
      sources.push(source)
    }

    for (const side of [-1, 1]) {
      const speed = side < 0 ? 0.86 : 1.06
      loop(
        noise,
        side * 0.66,
        speed,
        score.warmth,
        score.wind,
        true,
      )
      const kind = score.texture

      if (!kind)
        continue

      if (kind === 'rain') {
        loop(
          noise,
          side * 0.8,
          speed * 0.9,
          0.065,
          5200,
        )
      }

      if (kind === 'brook') {
        loop(
          noise,
          side * 0.7,
          speed * 0.75,
          0.065,
          2200,
          true,
        )
      }

      const buffer = textures.get(kind) ?? grainBuffer(ctx, kind)
      textures.set(kind, buffer)
      const volume = kind === 'coals' ? (score.accent === 'bronze' ? 0.82 : 0.53) : 0.39
      loop(
        buffer,
        side * 0.55,
        speed,
        volume,
        kind === 'coals' ? 5100 : 6800,
      )
    }

    return schedule(2400 + Math.random() * 2300, () => {
      accent(out, score.accent)

      return score.accent === 'drop' ? 3200 + Math.random() * 5200 : 9000 + Math.random() * 15000
    })
  }

  function update(mix: Mix) {
    const score = scores[mix.scene]
    const changed = scene !== mix.scene
    scene = mix.scene
    fade(actions, mix.actions / 100)
    fade(ambience, mix.ambience / 100)
    fade(music, mix.music / 100)
    fade(background, mix.speaking ? 0.16 : 1, mix.speaking ? 0.035 : 0.35)

    if (changed || !mix.ambience) {
      stopAmbience?.()
      stopAmbience = undefined
    }

    if (changed || !mix.music) {
      stopMusic?.()
      stopMusic = undefined
    }

    if (mix.ambience && !stopAmbience)
      stopAmbience = startLayer(ambience, (bus, sources) => soundBed(bus, sources, score))

    if (mix.music && !stopMusic)
      stopMusic = startLayer(music, bus => playMusic(bus, score))
  }

  let lastPreview = -1

  function previewMusic() {
    if (!scene || ctx.currentTime - lastPreview < 0.18)
      return

    lastPreview = ctx.currentTime
    pluck(
      music,
      lastPreview + 0.04,
      scores[scene].melody[0],
      0.15,
    )
  }

  function destroy() {
    stopAmbience?.()
    stopMusic?.()
    void ctx.close().catch(() => {})
  }

  return {
    ctx,
    actions,
    noise,
    update,
    previewMusic,
    destroy,
  }
}
