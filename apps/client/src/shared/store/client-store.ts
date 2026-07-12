import type { NPC } from '~/shared/types'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useClientStore = defineStore('client', () => {
  // State
  const npcQueue = ref<NPC[]>([])
  const activeNPC = ref<NPC | null>(null)

  // Actions
  function queueNPC(npc: NPC) {
    npcQueue.value.push(npc)
  }

  function nextNPC() {
    activeNPC.value = npcQueue.value.shift() ?? null
  }

  return {
    npcQueue,
    activeNPC,
    queueNPC,
    nextNPC,
  }
})
