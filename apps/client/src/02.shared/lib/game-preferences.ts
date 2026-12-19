import { useStorage } from '@vueuse/core'

// Preferences belong to this device and are independent of the save slot.
export const preferences = useStorage(
  'dao-of-ink:preferences',
  {
    sound: true,
    ambience: true,
    music: true,
    actions: true,
    ambienceVolume: 55,
    musicVolume: 35,
    actionVolume: 80,
    effects: true,
    atmosphere: true,
    speechVolume: 100,
  },
  undefined,
  { mergeDefaults: true },
)
