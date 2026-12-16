import type { CharacterStrokesData } from '@dao-of-ink/data'
import { shallowRef } from 'vue'

const profiles = shallowRef<readonly CharacterStrokesData[]>([])
let profilesPromise: Promise<void> | null = null

/** Лениво подгружает эталоны штрихов (тяжёлый JSON) отдельным чанком. */
export function loadStrokeProfiles(): Promise<void> {
  profilesPromise ??= import('@dao-of-ink/data/strokes').then(({ strokeData }) => {
    profiles.value = strokeData
  })

  return profilesPromise
}

export function useStrokeProfiles() {
  return { profiles, loadStrokeProfiles }
}
