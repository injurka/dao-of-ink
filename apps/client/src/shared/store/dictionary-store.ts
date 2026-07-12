import type { Character, SRSItem } from '~/shared/types'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useDictionaryStore = defineStore('dictionary', () => {
  // State
  const characters = ref<Character[]>([])
  const srsProgress = ref<Record<string, SRSItem>>({})

  // Actions
  function loadDictionary(chars: Character[]) {
    characters.value = chars
  }

  function updateSRSProgress(charId: string, levelChange: number, nextReviewDate: string) {
    if (!srsProgress.value[charId]) {
      srsProgress.value[charId] = {
        charId,
        level: Math.max(1, Math.min(5, 1 + levelChange)),
        nextReview: nextReviewDate,
      }
    }
    else {
      srsProgress.value[charId].level = Math.max(1, Math.min(5, srsProgress.value[charId].level + levelChange))
      srsProgress.value[charId].nextReview = nextReviewDate
    }
  }

  return {
    characters,
    srsProgress,
    loadDictionary,
    updateSRSProgress,
  }
})
