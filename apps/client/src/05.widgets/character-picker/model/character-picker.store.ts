import type { PickerFilters, PickerScope } from '../lib/character-picker'
import { useLocalStorage } from '@vueuse/core'

const batchSize = 72

function createPickerState() {
  const filters: PickerFilters = { query: '', kind: 'all', chapter: 'all' }

  return {
    filters,
    collapsedChapters: new Set<string>(),
    limit: batchSize,
    scrollTop: 0,
  }
}

export const useCharacterPickerStore = defineStore('character-picker', () => {
  const byChapter = useLocalStorage('dao-of-ink:character-picker-by-chapter', false)
  const panels = reactive<Record<PickerScope, ReturnType<typeof createPickerState>>>({
    writing: createPickerState(),
    amulet: createPickerState(),
    research: createPickerState(),
    shop: createPickerState(),
  })

  const writingFilter = ref<'all' | 'matching'>('all')

  function resetResults(scope: PickerScope) {
    panels[scope].limit = batchSize
    panels[scope].scrollTop = 0
  }

  function showNextBatch(scope: PickerScope) {
    panels[scope].limit += batchSize
  }

  return {
    byChapter,
    panels,
    resetResults,
    showNextBatch,
    writingFilter,
  }
})
