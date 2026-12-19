import { useStorage } from '@vueuse/core'

// Preferences belong to this device and are independent of the save slot.
export const preferences = useStorage(
  'dao-of-ink:preferences',
  {
    sound: true,
    effects: true,
    speechVolume: 100,
  },
  undefined,
  { mergeDefaults: true },
)
