import type { Ref } from 'vue'
import type { SoundScene } from '../lib/soundscape/scenes'
import { createInjectionState, useDocumentVisibility, useEventListener } from '@vueuse/core'
import { speechActive } from '../lib/chinese-speech'
import { preferences } from '../lib/game-preferences'
import { createPlayer } from '../lib/soundscape/player'
import { scores } from '../lib/soundscape/scenes'
import { setUiOutput } from '../lib/ui-sound'

export const [provideSoundscape, useSoundscape] = createInjectionState((scene: Ref<SoundScene>) => {
  const visibility = useDocumentVisibility()
  let player: ReturnType<typeof createPlayer> | undefined
  let unlocked = false

  const mix = computed(() => {
    const settings = preferences.value

    return {
      scene: scene.value,
      actions: settings.actions ? settings.actionVolume : 0,
      ambience: settings.ambience ? settings.ambienceVolume : 0,
      music: settings.music ? settings.musicVolume : 0,
      speaking: speechActive.value,
    }
  })

  function stop() {
    setUiOutput(null)
    player?.destroy()
    player = undefined
  }

  function sync() {
    if (!unlocked || !window.AudioContext)
      return

    const { actions, music, ambience } = mix.value

    if (!preferences.value.sound || visibility.value !== 'visible' || !(actions || music || ambience)) {
      stop()

      return
    }

    if (!player) {
      try {
        player = createPlayer(new AudioContext())
      }
      catch {
        // Embedded browsers can deny audio even after a user gesture.
        return
      }
    }

    if (player.ctx.state === 'suspended')
      void player.ctx.resume().catch(() => {})

    setUiOutput(actions ? player : null)
    player.update(mix.value)
  }

  function unlock() {
    if (unlocked && player?.ctx.state === 'running')
      return

    unlocked = true
    sync()
  }

  useEventListener(
    window,
    ['pointerdown', 'keydown', 'click'],
    unlock,
    { capture: true },
  )
  useEventListener(window, 'pagehide', stop)
  useEventListener(window, 'pageshow', sync)
  watch([mix, () => preferences.value.sound, visibility], sync)
  onScopeDispose(stop)

  return {
    label: computed(() => scores[scene.value].label),
    previewMusic: () => player?.previewMusic(),
  }
})
