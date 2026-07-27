import { createInventoryRepository } from '@dao-of-ink/infrastructure'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useInventoryStore = defineStore('inventory', () => {
  const repo = createInventoryRepository()

  const ink = ref(0)
  const coins = ref(0)
  const unlockedCharacters = ref<string[]>([])
  const isLoaded = ref(false)

  async function load() {
    const state = await repo.loadState()
    ink.value = state.ink
    coins.value = state.coins
    unlockedCharacters.value = state.unlockedCharacters
    isLoaded.value = true
  }

  async function save() {
    await repo.saveState({
      ink: ink.value,
      coins: coins.value,
      unlockedCharacters: unlockedCharacters.value,
    })
  }

  async function addCharacter(id: string) {
    if (!unlockedCharacters.value.includes(id)) {
      unlockedCharacters.value.push(id)
      await save()
    }
  }

  return {
    ink,
    coins,
    unlockedCharacters,
    isLoaded,
    load,
    save,
    addCharacter,
  }
})
